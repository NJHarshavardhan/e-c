import type { SupabaseClient } from "@supabase/supabase-js";

export type Plan = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_minor: number;
  currency: string;
  interval: string;
  modules: unknown;
  quotas: unknown;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type Client = SupabaseClient;

export async function listPlans(client: Client, activeOnly = false) {
  let q = client.from("plans").select("*").order("sort_order").order("price_minor");
  if (activeOnly) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Plan[];
}

export async function findPlanById(client: Client, id: string) {
  const { data, error } = await client.from("plans").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Plan | null;
}

export async function findPlanBySlug(client: Client, slug: string) {
  const { data, error } = await client.from("plans").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data as Plan | null;
}

export async function insertPlan(
  client: Client,
  payload: {
    name: string;
    slug: string;
    description?: string | null;
    price_minor: number;
    currency?: string;
    interval?: string;
    modules?: unknown;
    quotas?: unknown;
    is_active?: boolean;
    sort_order?: number;
  }
) {
  const { data, error } = await client.from("plans").insert(payload).select("*").single();
  if (error) throw error;
  return data as Plan;
}

export async function updatePlan(
  client: Client,
  id: string,
  payload: Partial<{
    name: string;
    slug: string;
    description: string | null;
    price_minor: number;
    currency: string;
    interval: string;
    modules: unknown;
    quotas: unknown;
    is_active: boolean;
    sort_order: number;
  }>
) {
  const { data, error } = await client
    .from("plans")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Plan;
}
