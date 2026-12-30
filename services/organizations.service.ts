import { createServiceClient } from "@/lib/supabase/server";
import {
  listOrganizations,
  findOrganizationById,
  findOrganizationBySlug,
  insertOrganization,
  updateOrganization,
  insertMembership,
  findSystemRoleId,
} from "@/repositories/queries/organizations.queries";
import { AppError } from "@/lib/errors/app-error";
import { requirePermission, type AuthContext } from "@/lib/auth/permissions";
import { z } from "zod";

export const createOrgSchema = z.object({
  name: z.string().min(2).max(120),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric with hyphens"),
  planId: z.string().uuid().optional().nullable(),
  ownerUserId: z.string().uuid().optional().nullable(),
});

export const updateOrgSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  planId: z.string().uuid().nullable().optional(),
  status: z.enum(["pending", "active", "suspended", "deleted"]).optional(),
  suspendedReason: z.string().max(500).optional(),
});

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export async function listOrgs(
  ctx: AuthContext,
  opts: { status?: string; cursor?: string; limit?: number } = {}
) {
  await requirePermission(ctx, "organizations", "view");
  const client = createServiceClient();
  return listOrganizations(client, opts);
}

export async function getOrg(ctx: AuthContext, id: string) {
  await requirePermission(ctx, "organizations", "view");
  const client = createServiceClient();
  const org = await findOrganizationById(client, id);
  if (!org) throw new AppError("NOT_FOUND", "Organization not found");
  return org;
}

export async function createOrg(ctx: AuthContext, input: z.infer<typeof createOrgSchema>) {
  await requirePermission(ctx, "organizations", "create");
  const client = createServiceClient();
  const slug = input.slug || slugify(input.name);
  const existing = await findOrganizationBySlug(client, slug);
  if (existing) throw new AppError("CONFLICT", "Slug already in use");

  const org = await insertOrganization(client, {
    name: input.name,
    slug,
    status: "pending",
    plan_id: input.planId ?? null,
    owner_user_id: input.ownerUserId ?? null,
  });

  if (input.ownerUserId) {
    const roleId = await findSystemRoleId(client, "org_owner");
    if (roleId) {
      await insertMembership(client, {
        organization_id: org.id,
        user_id: input.ownerUserId,
        role_id: roleId,
        status: "active",
        invited_by: ctx.userId,
      });
    }
  }

  return org;
}

export async function approveOrg(ctx: AuthContext, id: string) {
  await requirePermission(ctx, "organizations", "update");
  const client = createServiceClient();
  const org = await findOrganizationById(client, id);
  if (!org) throw new AppError("NOT_FOUND", "Organization not found");
  if (org.status === "active") return org;

  return updateOrganization(client, id, {
    status: "active",
    approved_at: new Date().toISOString(),
    approved_by: ctx.userId,
    suspended_at: null,
    suspended_reason: null,
  });
}

export async function suspendOrg(ctx: AuthContext, id: string, reason?: string) {
  await requirePermission(ctx, "organizations", "update");
  const client = createServiceClient();
  const org = await findOrganizationById(client, id);
  if (!org) throw new AppError("NOT_FOUND", "Organization not found");

  return updateOrganization(client, id, {
    status: "suspended",
    suspended_at: new Date().toISOString(),
    suspended_reason: reason ?? "Suspended by admin",
  });
}

export async function updateOrg(
  ctx: AuthContext,
  id: string,
  input: z.infer<typeof updateOrgSchema>
) {
  await requirePermission(ctx, "organizations", "update");
  const client = createServiceClient();
  const org = await findOrganizationById(client, id);
  if (!org) throw new AppError("NOT_FOUND", "Organization not found");

  if (input.slug && input.slug !== org.slug) {
    const clash = await findOrganizationBySlug(client, input.slug);
    if (clash) throw new AppError("CONFLICT", "Slug already in use");
  }

  return updateOrganization(client, id, {
    name: input.name,
    slug: input.slug,
    plan_id: input.planId === undefined ? undefined : input.planId,
    status: input.status,
    suspended_reason: input.suspendedReason,
  });
}
