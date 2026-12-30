import { createServiceClient } from "@/lib/supabase/server";
import { findUserById } from "@/repositories/queries/users.queries";
import { insertSession, revokeSession } from "@/repositories/queries/sessions.queries";
import { signAccessToken } from "@/lib/auth/jwt";
import { AppError } from "@/lib/errors/app-error";
import { requirePermission, type AuthContext } from "@/lib/auth/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import { z } from "zod";

export const startImpersonationSchema = z.object({
  targetUserId: z.string().uuid(),
  reason: z.string().min(5).max(500),
});

/**
 * Short-lived impersonation session holding real actor + target.
 * Blocks password/email/payment changes while impersonating (checked in services).
 */
export async function startImpersonation(
  ctx: AuthContext,
  input: z.infer<typeof startImpersonationSchema>,
  ip?: string
) {
  if (ctx.impersonatorId) {
    throw new AppError("FORBIDDEN", "Already impersonating");
  }
  await requirePermission(ctx, "users", "view"); // platform admin only in practice
  if (ctx.role !== "super_admin") {
    throw new AppError("FORBIDDEN", "Only platform admin can impersonate");
  }

  const client = createServiceClient();
  const target = await findUserById(client, input.targetUserId);
  if (!target) throw new AppError("NOT_FOUND", "Target user not found");
  if (target.role === "super_admin") {
    throw new AppError("FORBIDDEN", "Cannot impersonate another super admin");
  }

  const { token, jti, expiresIn } = await signAccessToken(target.id, target.email, {
    expiresIn: "1h",
  });
  // Store real actor on session
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await insertSession(client, {
    user_id: target.id,
    token_jti: jti,
    expires_at: expiresAt,
    impersonator_id: ctx.userId,
    impersonation_reason: input.reason,
    ip_address: ip ?? null,
  });

  // Revoke the admin's current jti is optional — keep both
  await writeAuditLog({
    actorId: target.id,
    impersonatorId: ctx.userId,
    action: "impersonation.start",
    entityType: "user",
    entityId: target.id,
    after: { reason: input.reason },
    ip,
  });

  return {
    accessToken: token,
    jti,
    expiresAt,
    target: {
      id: target.id,
      email: target.email,
      role: target.role,
      fullName: target.full_name,
    },
    impersonatorId: ctx.userId,
    reason: input.reason,
  };
}

export async function endImpersonation(ctx: AuthContext) {
  if (!ctx.impersonatorId) {
    throw new AppError("FORBIDDEN", "Not impersonating");
  }
  const client = createServiceClient();
  await revokeSession(client, ctx.jti);
  await writeAuditLog({
    actorId: ctx.userId,
    impersonatorId: ctx.impersonatorId,
    action: "impersonation.end",
    entityType: "user",
    entityId: ctx.userId,
  });
  return { message: "Impersonation ended. Log in again as admin." };
}
