import { createServiceClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors/app-error";

export type AuthContext = {
  userId: string; email: string; jti: string; role: string;
  organizationId?: string | null; impersonatorId?: string | null;
};

export async function requirePermission(ctx: AuthContext, module: string, action: string): Promise<void> {
  if (ctx.role === "super_admin") return;
  const client = createServiceClient();
  let roleId: string | null = null;
  if (ctx.organizationId) {
    const { data: membership } = await client.from("memberships").select("role_id, status")
      .eq("organization_id", ctx.organizationId).eq("user_id", ctx.userId).eq("status", "active").maybeSingle();
    roleId = (membership as { role_id?: string } | null)?.role_id ?? null;
  }
  if (!roleId) {
    const { data: role } = await client.from("roles").select("id").eq("slug", ctx.role).is("organization_id", null).maybeSingle();
    roleId = (role as { id?: string } | null)?.id ?? null;
  }
  if (!roleId) throw new AppError("FORBIDDEN", "No role assigned");
  const { data: perm } = await client.from("permissions").select("id").eq("module", module).eq("action", action).maybeSingle();
  if (!perm) throw new AppError("FORBIDDEN", "Permission not defined");
  const { data: link } = await client.from("role_permissions").select("role_id")
    .eq("role_id", roleId).eq("permission_id", (perm as { id: string }).id).maybeSingle();
  if (!link) throw new AppError("FORBIDDEN", `Missing permission ${module}:${action}`);
}

export function requireTenantId(organizationId: string | null | undefined): string {
  if (!organizationId) throw new AppError("FORBIDDEN", "Organization context required");
  return organizationId;
}
