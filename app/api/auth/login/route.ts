import { loginSchema } from "@/types/auth";
import { login } from "@/services/auth.service";
import { success, fromError, getClientIp } from "@/lib/api/response";
import { buildAuthCookie } from "@/lib/auth/jwt";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await login(parsed.data, getClientIp(request));
    if (result.requiresOtp) return success(result, { message: result.message });
    const headers = new Headers();
    headers.set("Set-Cookie", buildAuthCookie(result.accessToken!, 7 * 24 * 3600));
    headers.set("x-request-id", requestId);
    return success({ user: result.user, mustChangePassword: result.mustChangePassword, accessToken: result.accessToken }, { message: "Login successful", headers });
  } catch (e) { return fromError(e, requestId); }
}
