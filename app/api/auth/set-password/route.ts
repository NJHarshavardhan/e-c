import { setPasswordSchema } from "@/types/auth";
import { setPasswordAfterReset } from "@/services/auth.service";
import { success, fromError } from "@/lib/api/response";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.json();
    const parsed = setPasswordSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await setPasswordAfterReset(parsed.data.resetToken, parsed.data.newPassword);
    return success(result);
  } catch (e) { return fromError(e, requestId); }
}
