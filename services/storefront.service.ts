import { createServiceClient } from "@/lib/supabase/server";
import { findOrganizationBySlug } from "@/repositories/queries/organizations.queries";
import { AppError } from "@/lib/errors/app-error";
import { randomUUID } from "crypto";
import { z } from "zod";

async function requireActiveStore(slug: string) {
  const client = createServiceClient();
  const org = await findOrganizationBySlug(client, slug);
  if (!org || org.status !== "active") {
    throw new AppError("NOT_FOUND", "Store not found");
  }
  return { client, org };
}

export async function listStoreProducts(slug: string, opts: { cursor?: string; limit?: number } = {}) {
  const { client, org } = await requireActiveStore(slug);
  const limit = Math.min(opts.limit ?? 24, 100);
  let q = client
    .from("products")
    .select("id, name, slug, description, base_price_minor, currency, attributes, product_type_id")
    .eq("organization_id", org.id)
    .eq("status", "active")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(limit + 1);
  if (opts.cursor) q = q.lt("created_at", opts.cursor);
  const { data, error } = await q;
  if (error) throw error;
  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    store: { id: org.id, name: org.name, slug: org.slug },
    items,
    nextCursor: hasMore ? (items[items.length - 1] as { created_at?: string }).created_at : null,
  };
}

export async function getStoreProduct(slug: string, productSlug: string) {
  const { client, org } = await requireActiveStore(slug);
  const { data: product, error } = await client
    .from("products")
    .select("*")
    .eq("organization_id", org.id)
    .eq("slug", productSlug)
    .eq("status", "active")
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!product) throw new AppError("NOT_FOUND", "Product not found");

  const { data: variants } = await client
    .from("product_variants")
    .select("id, sku, name, attributes, price_minor, compare_at_price_minor, stock_quantity, is_active")
    .eq("organization_id", org.id)
    .eq("product_id", (product as { id: string }).id)
    .eq("is_active", true)
    .is("deleted_at", null);

  return { store: { id: org.id, name: org.name, slug: org.slug }, product, variants: variants ?? [] };
}

export const cartAddSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().positive().max(99),
  sessionToken: z.string().min(8).max(128).optional(),
});

export async function getOrCreateCart(slug: string, sessionToken?: string, customerId?: string) {
  const { client, org } = await requireActiveStore(slug);
  const token = sessionToken || randomUUID();

  if (customerId) {
    const { data: existing } = await client
      .from("carts")
      .select("*")
      .eq("organization_id", org.id)
      .eq("customer_id", customerId)
      .maybeSingle();
    if (existing) return { cart: existing, sessionToken: token, org };
  }

  if (sessionToken) {
    const { data: existing } = await client
      .from("carts")
      .select("*")
      .eq("organization_id", org.id)
      .eq("session_token", sessionToken)
      .maybeSingle();
    if (existing) return { cart: existing, sessionToken, org };
  }

  const { data: cart, error } = await client
    .from("carts")
    .insert({
      organization_id: org.id,
      session_token: token,
      customer_id: customerId ?? null,
      currency: "INR",
    })
    .select("*")
    .single();
  if (error) throw error;
  return { cart, sessionToken: token, org };
}

export async function addToCart(slug: string, input: z.infer<typeof cartAddSchema>) {
  const { client, org } = await requireActiveStore(slug);
  const { cart, sessionToken } = await getOrCreateCart(slug, input.sessionToken);

  const { data: variant, error: vErr } = await client
    .from("product_variants")
    .select("*")
    .eq("id", input.variantId)
    .eq("organization_id", org.id)
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();
  if (vErr) throw vErr;
  if (!variant) throw new AppError("NOT_FOUND", "Variant not found");

  const v = variant as { id: string; price_minor: number; stock_quantity: number };
  if (v.stock_quantity < input.quantity) {
    throw new AppError("INSUFFICIENT_STOCK", "Not enough stock");
  }

  const cartId = (cart as { id: string }).id;
  const { data: existingItem } = await client
    .from("cart_items")
    .select("*")
    .eq("cart_id", cartId)
    .eq("product_variant_id", v.id)
    .maybeSingle();

  if (existingItem) {
    const item = existingItem as { id: string; quantity: number };
    const { data, error } = await client
      .from("cart_items")
      .update({
        quantity: item.quantity + input.quantity,
        unit_price_minor: v.price_minor,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .select("*")
      .single();
    if (error) throw error;
    return { sessionToken, item: data, cartId };
  }

  const { data, error } = await client
    .from("cart_items")
    .insert({
      cart_id: cartId,
      organization_id: org.id,
      product_variant_id: v.id,
      quantity: input.quantity,
      unit_price_minor: v.price_minor,
    })
    .select("*")
    .single();
  if (error) throw error;
  return { sessionToken, item: data, cartId };
}

export async function getCart(slug: string, sessionToken: string) {
  const { client, org } = await requireActiveStore(slug);
  const { data: cart } = await client
    .from("carts")
    .select("*")
    .eq("organization_id", org.id)
    .eq("session_token", sessionToken)
    .maybeSingle();
  if (!cart) return { items: [], sessionToken, subtotalMinor: 0 };

  const { data: items, error } = await client
    .from("cart_items")
    .select("*, product_variants(id, sku, name, price_minor, stock_quantity)")
    .eq("cart_id", (cart as { id: string }).id);
  if (error) throw error;
  const list = items ?? [];
  const subtotalMinor = list.reduce(
    (sum: number, it: { quantity: number; unit_price_minor: number }) =>
      sum + it.quantity * it.unit_price_minor,
    0
  );
  return { cart, items: list, sessionToken, subtotalMinor, currency: (cart as { currency: string }).currency };
}

export const checkoutSchema = z.object({
  sessionToken: z.string().min(8),
  email: z.string().email(),
  fullName: z.string().min(1).max(120).optional(),
  shippingAddress: z
    .object({
      line1: z.string(),
      line2: z.string().optional(),
      city: z.string(),
      state: z.string().optional(),
      postalCode: z.string(),
      country: z.string().default("IN"),
    })
    .optional(),
  couponCode: z.string().optional(),
  idempotencyKey: z.string().min(8).max(64),
});

export async function checkout(slug: string, input: z.infer<typeof checkoutSchema>) {
  const { client, org } = await requireActiveStore(slug);
  const cartView = await getCart(slug, input.sessionToken);
  if (!cartView.items.length) throw new AppError("VALIDATION_ERROR", "Cart is empty");

  // Upsert customer for this store
  const email = input.email.toLowerCase();
  let customerId: string;
  const { data: existingCustomer } = await client
    .from("customers")
    .select("id")
    .eq("organization_id", org.id)
    .eq("email", email)
    .maybeSingle();
  if (existingCustomer) {
    customerId = (existingCustomer as { id: string }).id;
  } else {
    const { data: created, error } = await client
      .from("customers")
      .insert({
        organization_id: org.id,
        email,
        full_name: input.fullName ?? null,
      })
      .select("id")
      .single();
    if (error) throw error;
    customerId = (created as { id: string }).id;
  }

  const itemsJson = cartView.items.map(
    (it: { product_variant_id: string; quantity: number }) => ({
      variant_id: it.product_variant_id,
      quantity: it.quantity,
    })
  );

  const { data: orderId, error: fnErr } = await client.rpc("place_order", {
    p_organization_id: org.id,
    p_customer_id: customerId,
    p_idempotency_key: input.idempotencyKey,
    p_items: itemsJson,
    p_coupon_code: input.couponCode ?? null,
    p_shipping_address: input.shippingAddress ?? null,
    p_billing_address: input.shippingAddress ?? null,
    p_notes: null,
    p_currency: cartView.currency || "INR",
  });

  if (fnErr) {
    const msg = fnErr.message || "";
    if (msg.includes("INSUFFICIENT_STOCK")) throw new AppError("INSUFFICIENT_STOCK", "Not enough stock");
    if (msg.includes("VARIANT_NOT_FOUND")) throw new AppError("NOT_FOUND", "Product unavailable");
    throw new AppError("INTERNAL_ERROR", "Could not place order");
  }

  const { data: order } = await client
    .from("orders")
    .select("*")
    .eq("id", orderId as string)
    .single();

  // Clear cart items
  if (cartView.cart) {
    await client.from("cart_items").delete().eq("cart_id", (cartView.cart as { id: string }).id);
  }

  return { order, organizationId: org.id };
}
