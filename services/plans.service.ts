import { createServiceClient } from "@/lib/supabase/server";
import {
  listPlans,
  findPlanById,
  findPlanBySlug,
  insertPlan,
  updatePlan,
} from "@/repositories/queries/plans.queries";
import { AppError } from "@/lib/errors/app-error";
import { requirePermission, type AuthContext } from "@/lib/auth/permissions";
import { z } from "zod";

export const createPlanSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z.string().min(1).max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  description: z.string().max(500).optional(),
  priceMinor: z.number().int().nonnegative(),
  currency: z.string().length(3).default("INR"),
  interval: z.enum(["month", "year", "one_time"]).default("month"),
  modules: z.array(z.string()).default([]),
  quotas: z.record(z.number()).default({}),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export const updatePlanSchema = createPlanSchema.partial();

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

export async function listAllPlans(ctx: AuthContext, activeOnly = false) {
  await requirePermission(ctx, "plans", "view");
  return listPlans(createServiceClient(), activeOnly);
}

/** Public-ish list for org onboarding (active only) — still requires auth */
export async function listActivePlans(ctx: AuthContext) {
  return listPlans(createServiceClient(), true);
}

export async function getPlan(ctx: AuthContext, id: string) {
  await requirePermission(ctx, "plans", "view");
  const plan = await findPlanById(createServiceClient(), id);
  if (!plan) throw new AppError("NOT_FOUND", "Plan not found");
  return plan;
}

export async function createPlan(ctx: AuthContext, input: z.infer<typeof createPlanSchema>) {
  await requirePermission(ctx, "plans", "create");
  const client = createServiceClient();
  const slug = input.slug || slugify(input.name);
  const existing = await findPlanBySlug(client, slug);
  if (existing) throw new AppError("CONFLICT", "Plan slug already exists");
  return insertPlan(client, {
    name: input.name,
    slug,
    description: input.description ?? null,
    price_minor: input.priceMinor,
    currency: input.currency,
    interval: input.interval,
    modules: input.modules,
    quotas: input.quotas,
    is_active: input.isActive,
    sort_order: input.sortOrder,
  });
}

export async function updatePlanById(
  ctx: AuthContext,
  id: string,
  input: z.infer<typeof updatePlanSchema>
) {
  await requirePermission(ctx, "plans", "update");
  const client = createServiceClient();
  const plan = await findPlanById(client, id);
  if (!plan) throw new AppError("NOT_FOUND", "Plan not found");
  if (input.slug && input.slug !== plan.slug) {
    const clash = await findPlanBySlug(client, input.slug);
    if (clash) throw new AppError("CONFLICT", "Plan slug already exists");
  }
  return updatePlan(client, id, {
    name: input.name,
    slug: input.slug,
    description: input.description,
    price_minor: input.priceMinor,
    currency: input.currency,
    interval: input.interval,
    modules: input.modules,
    quotas: input.quotas,
    is_active: input.isActive,
    sort_order: input.sortOrder,
  });
}
