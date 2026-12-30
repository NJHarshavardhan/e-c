import { logout } from "@/services/auth.service";
import { success, fromError, unauthorized } from "@/lib/api/response";
import { getTokenFromRequest, verifyAccessToken, buildClearAuthCookie } from "@/lib/auth/jwt";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const token = getTokenFromRequest(request);
    if (!token) return unauthorized();
    const payload = await verifyAccessToken(token);
    await logout(payload.jti);
    const headers = new Headers();
    headers.set("Set-Cookie", buildClearAuthCookie());
    headers.set("x-request-id", requestId);
    return success({ message: "Logged out" }, { headers });
  } catch (e) { return fromError(e, requestId); }
}
