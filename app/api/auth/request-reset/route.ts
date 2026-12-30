import { requestResetSchema } from "@/types/auth";
import { requestPasswordReset } from "@/services/auth.service";
import { success, fromError, getClientIp } from "@/lib/api/response";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.json();
    const parsed = requestResetSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await requestPasswordReset(parsed.data.email, getClientIp(request));
    return success(result);
  } catch (e) { return fromError(e, requestId); }
}
