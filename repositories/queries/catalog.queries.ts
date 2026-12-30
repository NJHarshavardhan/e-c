import type { SupabaseClient } from "@supabase/supabase-js";

type Client = SupabaseClient;

export type ProductType = {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AttributeDefinition = {
  id: string;
  organization_id: string;
  product_type_id: string;
  key: string;
  label: string;
  attr_type: string;
  unit: string | null;
  required: boolean;
  validation: Record<string, unknown>;
  options: unknown;
  filterable: boolean;
  used_for_variants: boolean;
  sort_order: number;
};

export type Product = {
  id: string;
  organization_id: string;
  product_type_id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  attributes: Record<string, unknown>;
  base_price_minor: number | null;
  currency: string;
  track_inventory: boolean;
  is_digital: boolean;
  seo: Record<string, unknown>;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProductVariant = {
  id: string;
  organization_id: string;
  product_id: string;
  sku: string;
  name: string | null;
  attributes: Record<string, unknown>;
  price_minor: number;
  compare_at_price_minor: number | null;
  stock_quantity: number;
  low_stock_threshold: number;
  is_active: boolean;
  deleted_at: string | null;
};

export async function listProductTypes(client: Client, organizationId: string) {
  const { data, error } = await client
    .from("product_types")
    .select("*")
    .eq("organization_id", organizationId)
    .order("name");
  if (error) throw error;
  return (data ?? []) as ProductType[];
}

export async function findProductType(
  client: Client,
  organizationId: string,
  id: string
) {
  const { data, error } = await client
    .from("product_types")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as ProductType | null;
}

export async function insertProductType(
  client: Client,
  payload: {
    organization_id: string;
    name: string;
    slug: string;
    description?: string | null;
  }
) {
  const { data, error } = await client
    .from("product_types")
    .insert(payload)
    .select("*")
    .single();
  if (error) throw error;
  return data as ProductType;
}

export async function listAttributeDefinitions(
  client: Client,
  organizationId: string,
  productTypeId: string
) {
  const { data, error } = await client
    .from("attribute_definitions")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("product_type_id", productTypeId)
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as AttributeDefinition[];
}

export async function insertAttributeDefinition(
  client: Client,
  payload: {
    organization_id: string;
    product_type_id: string;
    key: string;
    label: string;
    attr_type: string;
    unit?: string | null;
    required?: boolean;
    validation?: Record<string, unknown>;
    options?: unknown;
    filterable?: boolean;
    used_for_variants?: boolean;
    sort_order?: number;
  }
) {
  const { data, error } = await client
    .from("attribute_definitions")
    .insert(payload)
    .select("*")
    .single();
  if (error) throw error;
  return data as AttributeDefinition;
}

export async function listProducts(
  client: Client,
  organizationId: string,
  opts: { status?: string; cursor?: string; limit?: number } = {}
) {
  const limit = Math.min(opts.limit ?? 20, 100);
  let q = client
    .from("products")
    .select("*")
    .eq("organization_id", organizationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (opts.status) q = q.eq("status", opts.status);
  if (opts.cursor) q = q.lt("created_at", opts.cursor);
  const { data, error } = await q;
  if (error) throw error;
  const rows = (data ?? []) as Product[];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1]?.created_at : null };
}

export async function findProduct(
  client: Client,
  organizationId: string,
  id: string
) {
  const { data, error } = await client
    .from("products")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data as Product | null;
}

export async function insertProduct(
  client: Client,
  payload: {
    organization_id: string;
    product_type_id: string;
    name: string;
    slug: string;
    description?: string | null;
    status?: string;
    attributes?: Record<string, unknown>;
    base_price_minor?: number | null;
    currency?: string;
    track_inventory?: boolean;
    is_digital?: boolean;
  }
) {
  const { data, error } = await client.from("products").insert(payload).select("*").single();
  if (error) throw error;
  return data as Product;
}

export async function insertVariant(
  client: Client,
  payload: {
    organization_id: string;
    product_id: string;
    sku: string;
    name?: string | null;
    attributes?: Record<string, unknown>;
    price_minor: number;
    stock_quantity?: number;
  }
) {
  const { data, error } = await client
    .from("product_variants")
    .insert({
      ...payload,
      stock_quantity: payload.stock_quantity ?? 0,
      is_active: true,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as ProductVariant;
}

export async function listVariants(
  client: Client,
  organizationId: string,
  productId: string
) {
  const { data, error } = await client
    .from("product_variants")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("product_id", productId)
    .is("deleted_at", null)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as ProductVariant[];
}

export async function softDeleteProduct(
  client: Client,
  organizationId: string,
  id: string
) {
  const { data, error } = await client
    .from("products")
    .update({ deleted_at: new Date().toISOString(), status: "archived" })
    .eq("organization_id", organizationId)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return data as Product;
}
