import { createServiceClient } from "@/lib/supabase/server";
import { findUserByEmail, findUserById, findUserByUsername, insertUser, markUserVerified, updateUser } from "@/repositories/queries/users.queries";
import { insertOtp, findValidOtp, markOtpUsed, invalidateOtps, incrementOtpAttempts } from "@/repositories/queries/otps.queries";
import { insertSession, findSessionByJti, revokeSession, revokeAllUserSessions } from "@/repositories/queries/sessions.queries";
import { checkAndIncrementRateLimit } from "@/repositories/queries/rate-limits.queries";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateOtpCode, hashOtp, verifyOtpHash, getOtpExpiry, sendOtp } from "@/lib/auth/otp";
import { signAccessToken, verifyAccessToken } from "@/lib/auth/jwt";
import { toPublicUser } from "@/lib/utils/user";
import { AppError } from "@/lib/errors/app-error";
import type { SignupInput, LoginInput, VerifyOtpInput } from "@/types/auth";

const OTP_MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const LOGIN_RATE = { limit: 10, window: 60 };
const OTP_RATE = { limit: 5, window: 300 };

async function rateLimitOrThrow(key: string, limit: number, windowSeconds: number) {
  const client = createServiceClient();
  const result = await checkAndIncrementRateLimit(client, key, limit, windowSeconds);
  if (!result.allowed) throw new AppError("RATE_LIMITED", "Too many requests. Please try again later.");
}

export async function signup(input: SignupInput, ip?: string) {
  if (ip) await rateLimitOrThrow(`auth:signup:ip:${ip}`, 5, 3600);
  const client = createServiceClient();
  const email = input.email.toLowerCase();
  const existing = await findUserByEmail(client, email);
  if (existing?.is_verified) throw new AppError("EMAIL_EXISTS", "Email already registered");
  let user = existing;
  if (!user) {
    const passwordHash = await hashPassword(input.password);
    user = await insertUser(client, {
      email, password_hash: passwordHash, full_name: input.fullName ?? null,
      phone: input.phone ?? null, is_verified: false, status: "active", role: "customer",
    });
  }
  await createAndSendOtp(email, "signup", user.id, ip);
  return { user: toPublicUser(user), message: "OTP sent to your email. Please verify to complete signup." };
}

export async function login(input: LoginInput & { usernameOrEmail?: string }, ip?: string) {
  if (ip) await rateLimitOrThrow(`auth:login:ip:${ip}`, LOGIN_RATE.limit, LOGIN_RATE.window);
  const client = createServiceClient();
  const identifier = (input.usernameOrEmail || input.email || "").toLowerCase();
  if (!identifier) throw new AppError("VALIDATION_ERROR", "Email or username is required");
  let user = (await findUserByEmail(client, identifier)) || (await findUserByUsername(client, identifier));
  if (!user || !user.password_hash) throw new AppError("INVALID_CREDENTIALS", "Invalid email or password");
  if (user.status === "suspended" || user.status === "deleted") throw new AppError("ACCOUNT_SUSPENDED", "Account is not active");
  const ok = await verifyPassword(input.password, user.password_hash);
  if (!ok) throw new AppError("INVALID_CREDENTIALS", "Invalid email or password");
  if (!user.is_verified) {
    await createAndSendOtp(user.email, "login", user.id, ip);
    return { requiresOtp: true as const, message: "OTP sent to your email to complete login.", email: user.email };
  }
  const tokens = await issueSession(user.id, user.email, ip);
  return { requiresOtp: false as const, user: toPublicUser(user), ...tokens, mustChangePassword: user.must_change_password };
}

export async function requestPasswordReset(email: string, ip?: string) {
  if (ip) await rateLimitOrThrow(`auth:reset:ip:${ip}`, 5, 3600);
  const client = createServiceClient();
  const normalized = email.toLowerCase();
  const user = await findUserByEmail(client, normalized);
  if (user && user.status === "active") await createAndSendOtp(normalized, "reset", user.id, ip);
  return { message: "If an account exists for that email, a reset code has been sent." };
}

export async function verifyOtp(input: VerifyOtpInput, ip?: string) {
  if (ip) await rateLimitOrThrow(`auth:verify:ip:${ip}`, 20, 300);
  const client = createServiceClient();
  const email = input.email.toLowerCase();
  const purpose = input.purpose;
  const otp = await findValidOtp(client, email, purpose);
  if (!otp) throw new AppError("OTP_INVALID", "Invalid or expired code");
  if (otp.attempts >= (otp.max_attempts ?? OTP_MAX_ATTEMPTS)) {
    throw new AppError("OTP_MAX_ATTEMPTS", "Too many attempts. Request a new code.");
  }
  const match = await verifyOtpHash(input.code, otp.code_hash);
  if (!match) { await incrementOtpAttempts(client, otp.id); throw new AppError("OTP_INVALID", "Invalid or expired code"); }
  await markOtpUsed(client, otp.id);
  await invalidateOtps(client, email, purpose);
  const user = await findUserByEmail(client, email);
  if (!user) throw new AppError("NOT_FOUND", "User not found");

  if (purpose === "signup") {
    await markUserVerified(client, user.id);
    const tokens = await issueSession(user.id, user.email, ip);
    return { user: toPublicUser({ ...user, is_verified: true }), ...tokens, flow: "signup" as const };
  }
  if (purpose === "login") {
    if (!user.is_verified) await markUserVerified(client, user.id);
    const tokens = await issueSession(user.id, user.email, ip);
    return { user: toPublicUser(user), ...tokens, flow: "login" as const };
  }
  if (purpose === "reset") {
    const { token, jti } = await signAccessToken(user.id, user.email, { purpose: "password_reset", expiresIn: "15m" });
    await insertSession(client, { user_id: user.id, token_jti: jti, expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString() });
    return { flow: "reset" as const, resetToken: token, message: "Code verified. Set a new password." };
  }
  throw new AppError("VALIDATION_ERROR", "Invalid purpose");
}

export async function setPasswordAfterReset(resetToken: string, newPassword: string) {
  let payload;
  try { payload = await verifyAccessToken(resetToken); }
  catch { throw new AppError("UNAUTHENTICATED", "Invalid or expired reset token"); }
  if ((payload as { purpose?: string }).purpose !== "password_reset") throw new AppError("FORBIDDEN", "Invalid reset token");
  if (newPassword.length < 8) throw new AppError("VALIDATION_ERROR", "Password must be at least 8 characters");
  if (newPassword === "123456789") throw new AppError("VALIDATION_ERROR", "Choose a stronger password");
  const client = createServiceClient();
  const session = await findSessionByJti(client, payload.jti);
  if (!session) throw new AppError("UNAUTHENTICATED", "Reset session revoked or expired");
  const password_hash = await hashPassword(newPassword);
  await updateUser(client, payload.sub, { password_hash, must_change_password: false, is_verified: true });
  await revokeAllUserSessions(client, payload.sub);
  return { message: "Password updated. Please log in." };
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string, isImpersonating: boolean) {
  if (isImpersonating) throw new AppError("FORBIDDEN", "Cannot change password while impersonating");
  if (newPassword === "123456789" || newPassword.length < 8) throw new AppError("VALIDATION_ERROR", "Choose a stronger password");
  const client = createServiceClient();
  const user = await findUserById(client, userId);
  if (!user?.password_hash) throw new AppError("NOT_FOUND", "User not found");
  const ok = await verifyPassword(currentPassword, user.password_hash);
  if (!ok) throw new AppError("INVALID_CREDENTIALS", "Current password is incorrect");
  const password_hash = await hashPassword(newPassword);
  await updateUser(client, userId, { password_hash, must_change_password: false });
  await revokeAllUserSessions(client, userId);
  return { message: "Password changed. Please log in again." };
}

export async function resendOtp(email: string, purpose: "signup" | "login" | "reset", ip?: string) {
  const message = "If an account exists, a new code has been sent.";
  if (ip) await rateLimitOrThrow(`auth:resend:ip:${ip}`, 5, 300);
  const client = createServiceClient();
  const normalized = email.toLowerCase();
  const user = await findUserByEmail(client, normalized);
  if (!user) return { message };
  const { data: last } = await client.from("otps").select("created_at").eq("email", normalized).eq("purpose", purpose)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (last) {
    const age = Date.now() - new Date((last as { created_at: string }).created_at).getTime();
    if (age < RESEND_COOLDOWN_SECONDS * 1000) throw new AppError("RATE_LIMITED", "Please wait before requesting another code.");
  }
  if (purpose === "signup" && user.is_verified) return { message };
  if ((purpose === "login" || purpose === "reset") && user.status !== "active") return { message };
  await createAndSendOtp(normalized, purpose, user.id, ip);
  return { message };
}

export async function logout(jti: string) {
  const client = createServiceClient();
  await revokeSession(client, jti);
  return { message: "Logged out" };
}

export async function me(userId: string) {
  const client = createServiceClient();
  const user = await findUserById(client, userId);
  if (!user) throw new AppError("NOT_FOUND", "User not found");
  return toPublicUser(user);
}

async function createAndSendOtp(email: string, purpose: "signup" | "login" | "reset", userId: string, ip?: string) {
  if (ip) await rateLimitOrThrow(`auth:otp:ip:${ip}`, OTP_RATE.limit, OTP_RATE.window);
  await rateLimitOrThrow(`auth:otp:email:${email}`, OTP_RATE.limit, OTP_RATE.window);
  const client = createServiceClient();
  await invalidateOtps(client, email, purpose);
  const code = generateOtpCode();
  const code_hash = await hashOtp(code);
  await insertOtp(client, {
    email, user_id: userId, code_hash, purpose,
    expires_at: getOtpExpiry().toISOString(), attempts: 0, max_attempts: OTP_MAX_ATTEMPTS,
  });
  await sendOtp(email, code, purpose);
}

async function issueSession(userId: string, email: string, ip?: string) {
  const client = createServiceClient();
  const { token, jti, expiresIn } = await signAccessToken(userId, email);
  const expiresAt = new Date();
  const match = /^(\d+)([dhms])$/.exec(expiresIn || "7d");
  if (match) {
    const n = parseInt(match[1], 10); const unit = match[2];
    if (unit === "d") expiresAt.setDate(expiresAt.getDate() + n);
    else if (unit === "h") expiresAt.setHours(expiresAt.getHours() + n);
    else if (unit === "m") expiresAt.setMinutes(expiresAt.getMinutes() + n);
    else expiresAt.setSeconds(expiresAt.getSeconds() + n);
  } else expiresAt.setDate(expiresAt.getDate() + 7);
  await insertSession(client, { user_id: userId, token_jti: jti, expires_at: expiresAt.toISOString(), ip_address: ip ?? null });
  return { accessToken: token, jti, expiresAt: expiresAt.toISOString() };
}
