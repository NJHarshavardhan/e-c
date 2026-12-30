/**
 * Server-side session resolution from HttpOnly cookie (or Bearer).
 */
import { createServiceClient } from "@/lib/supabase/server";
import { getTokenFromRequest, verifyAccessToken } from "@/lib/auth/jwt";
import { findSessionByJti } from "@/repositories/queries/sessions.queries";
import { findUserById } from "@/repositories/queries/users.queries";
import type { AuthContext } from "@/lib/auth/permissions";
import { AppError } from "@/lib/errors/app-error";
import type { User } from "@/types/database";

export type SessionResult = {
  auth: AuthContext;
  user: User;
};

export async function getSession(request: Request): Promise<SessionResult | null> {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  try {
    const payload = await verifyAccessToken(token);
    if (payload.purpose === "password_reset") return null;
    const client = createServiceClient();
    const session = await findSessionByJti(client, payload.jti);
    if (!session) return null;
    const user = await findUserById(client, payload.sub);
    if (!user || user.status !== "active") return null;
    return {
      auth: {
        userId: user.id,
        email: user.email,
        jti: payload.jti,
        role: user.role,
        impersonatorId: session.impersonator_id,
      },
      user,
    };
  } catch {
    return null;
  }
}

export async function requireSession(request: Request): Promise<SessionResult> {
  const session = await getSession(request);
  if (!session) throw new AppError("UNAUTHENTICATED", "Authentication required");
  return session;
}

export async function requireRole(
  request: Request,
  roles: string[]
): Promise<SessionResult> {
  const session = await requireSession(request);
  if (!roles.includes(session.auth.role) && session.auth.role !== "super_admin") {
    throw new AppError("FORBIDDEN", "Insufficient role");
  }
  return session;
}
