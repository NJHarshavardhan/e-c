/**
 * Resolve the active organization for an org-portal user from memberships.
 * Admin can pass ?organizationId= for support; never trust body alone.
 */
import { createServiceClient } from "@/lib/supabase/server";
import type { AuthContext } from "@/lib/auth/permissions";
import { AppError } from "@/lib/errors/app-error";

export async function withOrgContext(
  auth: AuthContext,
  preferredOrgId?: string | null
): Promise<AuthContext> {
  if (auth.role === "super_admin") {
    if (!preferredOrgId) {
      // Admin acting without org context — leave null (platform ops)
      return auth;
    }
    return { ...auth, organizationId: preferredOrgId };
  }

  const client = createServiceClient();
  let q = client
    .from("memberships")
    .select("organization_id, status, role_id")
    .eq("user_id", auth.userId)
    .eq("status", "active");

  if (preferredOrgId) {
    q = q.eq("organization_id", preferredOrgId);
  }

  const { data, error } = await q.limit(1).maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("FORBIDDEN", "No active organization membership");

  const row = data as { organization_id: string };
  return { ...auth, organizationId: row.organization_id };
}
