import { resendOtpSchema } from "@/types/auth";
import { resendOtp } from "@/services/auth.service";
import { success, fromError, getClientIp } from "@/lib/api/response";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.json();
    const parsed = resendOtpSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await resendOtp(parsed.data.email, parsed.data.purpose, getClientIp(request));
    return success(result);
  } catch (e) { return fromError(e, requestId); }
}
