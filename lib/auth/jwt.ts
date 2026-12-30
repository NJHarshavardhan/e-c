import { SignJWT, jwtVerify, errors as JoseErrors } from "jose";
import { randomUUID } from "crypto";
import type { JwtPayload } from "@/types/auth";
import { AppError } from "@/lib/errors/app-error";

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be set and at least 32 characters");
  return new TextEncoder().encode(secret);
}
function getExpiresIn(): string { return process.env.JWT_EXPIRES_IN || "7d"; }

export async function signAccessToken(userId: string, email: string, opts?: { purpose?: string; expiresIn?: string }) {
  const jti = randomUUID();
  const secret = getSecret();
  const expiresIn = opts?.expiresIn || getExpiresIn();
  const token = await new SignJWT({ email, ...(opts?.purpose ? { purpose: opts.purpose } : {}) })
    .setProtectedHeader({ alg: "HS256" }).setSubject(userId).setJti(jti).setIssuedAt().setExpirationTime(expiresIn).sign(secret);
  return { token, jti, expiresIn };
}

export async function verifyAccessToken(token: string): Promise<JwtPayload & { purpose?: string }> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (!payload.sub || !payload.jti || typeof payload.email !== "string") {
      throw new AppError("UNAUTHENTICATED", "Invalid token payload");
    }
    return {
      sub: payload.sub, email: payload.email, jti: payload.jti as string,
      iat: payload.iat as number, exp: payload.exp as number,
      purpose: typeof payload.purpose === "string" ? payload.purpose : undefined,
    };
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (e instanceof JoseErrors.JWTExpired) throw new AppError("UNAUTHENTICATED", "Token expired");
    throw new AppError("UNAUTHENTICATED", "Invalid token");
  }
}

const COOKIE_NAME = "access_token";
export function getTokenFromRequest(request: Request): string | null {
  const cookie = request.headers.get("cookie");
  if (cookie) {
    const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);
  }
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  return null;
}
export function buildAuthCookie(token: string, maxAgeSeconds: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}
export function buildClearAuthCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
export { COOKIE_NAME };
