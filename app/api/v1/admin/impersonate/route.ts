import { randomUUID } from "crypto";
import { fromError, success, getClientIp } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import {
  startImpersonation,
  endImpersonation,
  startImpersonationSchema,
} from "@/services/impersonation.service";
import { buildAuthCookie, buildClearAuthCookie } from "@/lib/auth/jwt";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const body = await request.json();
    if (body?.action === "end") {
      const result = await endImpersonation(auth);
      const headers = new Headers();
      headers.set("Set-Cookie", buildClearAuthCookie());
      return success(result, { headers });
    }
    const parsed = startImpersonationSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await startImpersonation(auth, parsed.data, getClientIp(request));
    const headers = new Headers();
    headers.set("Set-Cookie", buildAuthCookie(result.accessToken, 3600));
    headers.set("x-request-id", requestId);
    return success(
      {
        target: result.target,
        reason: result.reason,
        expiresAt: result.expiresAt,
        impersonatorId: result.impersonatorId,
      },
      { headers, message: "Impersonation started" }
    );
  } catch (e) {
    return fromError(e, requestId);
  }
}
