import { me } from "@/services/auth.service";
import { success, fromError, unauthorized } from "@/lib/api/response";
import { getTokenFromRequest, verifyAccessToken } from "@/lib/auth/jwt";
import { findSessionByJti } from "@/repositories/queries/sessions.queries";
import { createServiceClient } from "@/lib/supabase/server";
import { randomUUID } from "crypto";

export async function GET(request: Request) {
  const requestId = randomUUID();
  try {
    const token = getTokenFromRequest(request);
    if (!token) return unauthorized();
    const payload = await verifyAccessToken(token);
    if (payload.purpose === "password_reset") return unauthorized();
    const client = createServiceClient();
    const session = await findSessionByJti(client, payload.jti);
    if (!session) return unauthorized("Session revoked");
    const user = await me(payload.sub);
    return success(user);
  } catch (e) { return fromError(e, requestId); }
}
