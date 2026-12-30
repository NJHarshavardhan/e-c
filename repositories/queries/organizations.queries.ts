import type { SupabaseClient } from "@supabase/supabase-js";

export type Organization = {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan_id: string | null;
  owner_user_id: string | null;
  logo_url: string | null;
  settings: Record<string, unknown>;
  approved_at: string | null;
  approved_by: string | null;
  suspended_at: string | null;
  suspended_reason: string | null;
  created_at: string;
  updated_at: string;
};

type Client = SupabaseClient;

export async function listOrganizations(
  client: Client,
  opts: { status?: string; cursor?: string; limit?: number } = {}
) {
  const limit = Math.min(opts.limit ?? 20, 100);
  let q = client
    .from("organizations")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (opts.status) q = q.eq("status", opts.status);
  if (opts.cursor) q = q.lt("created_at", opts.cursor);
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as Organization[];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? items[items.length - 1]?.created_at : null;
  return { items, nextCursor };
}

export async function findOrganizationById(client: Client, id: string) {
  const { data, error } = await client.from("organizations").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Organization | null;
}

export async function findOrganizationBySlug(client: Client, slug: string) {
  const { data, error } = await client.from("organizations").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data as Organization | null;
}

export async function insertOrganization(
  client: Client,
  payload: {
    name: string;
    slug: string;
    status?: string;
    plan_id?: string | null;
    owner_user_id?: string | null;
    settings?: Record<string, unknown>;
  }
) {
  const { data, error } = await client
    .from("organizations")
    .insert({
      name: payload.name,
      slug: payload.slug.toLowerCase(),
      status: payload.status ?? "pending",
      plan_id: payload.plan_id ?? null,
      owner_user_id: payload.owner_user_id ?? null,
      settings: payload.settings ?? {},
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as Organization;
}

export async function updateOrganization(
  client: Client,
  id: string,
  payload: Partial<{
    name: string;
    slug: string;
    status: string;
    plan_id: string | null;
    owner_user_id: string | null;
    logo_url: string | null;
    settings: Record<string, unknown>;
    approved_at: string | null;
    approved_by: string | null;
    suspended_at: string | null;
    suspended_reason: string | null;
  }>
) {
  const { data, error } = await client
    .from("organizations")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Organization;
}

export async function insertMembership(
  client: Client,
  payload: {
    organization_id: string;
    user_id: string;
    role_id: string;
    status?: string;
    invited_by?: string;
  }
) {
  const { data, error } = await client
    .from("memberships")
    .insert({
      organization_id: payload.organization_id,
      user_id: payload.user_id,
      role_id: payload.role_id,
      status: payload.status ?? "active",
      invited_by: payload.invited_by ?? null,
      accepted_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function findSystemRoleId(client: Client, slug: string) {
  const { data, error } = await client
    .from("roles")
    .select("id")
    .eq("slug", slug)
    .is("organization_id", null)
    .maybeSingle();
  if (error) throw error;
  return (data as { id: string } | null)?.id ?? null;
}
