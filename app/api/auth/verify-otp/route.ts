import { verifyOtpSchema } from "@/types/auth";
import { verifyOtp } from "@/services/auth.service";
import { success, fromError, getClientIp } from "@/lib/api/response";
import { buildAuthCookie } from "@/lib/auth/jwt";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await verifyOtp(parsed.data, getClientIp(request));
    const headers = new Headers();
    headers.set("x-request-id", requestId);
    if ("accessToken" in result && result.accessToken) {
      headers.set("Set-Cookie", buildAuthCookie(result.accessToken as string, 7 * 24 * 3600));
    }
    return success(result, { message: "Verified successfully", headers });
  } catch (e) { return fromError(e, requestId); }
}
