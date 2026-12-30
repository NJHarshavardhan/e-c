import { randomUUID } from "crypto";
import { changePasswordSchema } from "@/types/auth";
import { changePassword } from "@/services/auth.service";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { buildClearAuthCookie } from "@/lib/auth/jwt";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await changePassword(
      auth.userId,
      parsed.data.currentPassword,
      parsed.data.newPassword,
      !!auth.impersonatorId
    );
    const headers = new Headers();
    headers.set("Set-Cookie", buildClearAuthCookie());
    headers.set("x-request-id", requestId);
    return success(result, { headers });
  } catch (e) {
    return fromError(e, requestId);
  }
}
