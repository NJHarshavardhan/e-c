import { createServiceClient } from "@/lib/supabase/server";
import {
  listProductTypes,
  findProductType,
  insertProductType,
  listAttributeDefinitions,
  insertAttributeDefinition,
  listProducts,
  findProduct,
  insertProduct,
  insertVariant,
  listVariants,
  softDeleteProduct,
} from "@/repositories/queries/catalog.queries";
import { AppError } from "@/lib/errors/app-error";
import { requirePermission, requireTenantId, type AuthContext } from "@/lib/auth/permissions";
import { z } from "zod";

export const createProductTypeSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  description: z.string().max(500).optional(),
});

export const createAttributeSchema = z.object({
  key: z.string().min(1).max(40).regex(/^[a-z][a-z0-9_]*$/),
  label: z.string().min(1).max(80),
  attrType: z.enum(["text", "number", "boolean", "date", "select", "multiselect", "color", "file"]),
  unit: z.string().max(20).optional(),
  required: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  filterable: z.boolean().optional(),
  usedForVariants: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export const createProductSchema = z.object({
  productTypeId: z.string().uuid(),
  name: z.string().min(1).max(200),
  slug: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(["draft", "active", "archived"]).optional(),
  attributes: z.record(z.unknown()).optional(),
  basePriceMinor: z.number().int().nonnegative().optional().nullable(),
  currency: z.string().length(3).optional(),
  trackInventory: z.boolean().optional(),
  isDigital: z.boolean().optional(),
  variant: z
    .object({
      sku: z.string().min(1).max(64),
      name: z.string().max(120).optional(),
      priceMinor: z.number().int().nonnegative(),
      stockQuantity: z.number().int().nonnegative().optional(),
      attributes: z.record(z.unknown()).optional(),
    })
    .optional(),
});

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export async function listTypes(ctx: AuthContext) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "view");
  const client = createServiceClient();
  return listProductTypes(client, orgId);
}

export async function createType(ctx: AuthContext, input: z.infer<typeof createProductTypeSchema>) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "create");
  const client = createServiceClient();
  const slug = input.slug || slugify(input.name);
  try {
    return await insertProductType(client, {
      organization_id: orgId,
      name: input.name,
      slug,
      description: input.description ?? null,
    });
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err.code === "23505") throw new AppError("CONFLICT", "Product type slug already exists");
    throw e;
  }
}

export async function getTypeWithAttributes(ctx: AuthContext, typeId: string) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "view");
  const client = createServiceClient();
  const type = await findProductType(client, orgId, typeId);
  if (!type) throw new AppError("NOT_FOUND", "Product type not found");
  const attributes = await listAttributeDefinitions(client, orgId, typeId);
  return { ...type, attributes };
}

export async function addAttribute(
  ctx: AuthContext,
  typeId: string,
  input: z.infer<typeof createAttributeSchema>
) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "update");
  const client = createServiceClient();
  const type = await findProductType(client, orgId, typeId);
  if (!type) throw new AppError("NOT_FOUND", "Product type not found");
  try {
    return await insertAttributeDefinition(client, {
      organization_id: orgId,
      product_type_id: typeId,
      key: input.key,
      label: input.label,
      attr_type: input.attrType,
      unit: input.unit ?? null,
      required: input.required ?? false,
      options: input.options ?? null,
      filterable: input.filterable ?? false,
      used_for_variants: input.usedForVariants ?? false,
      sort_order: input.sortOrder ?? 0,
    });
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err.code === "23505") throw new AppError("CONFLICT", "Attribute key already exists on this type");
    throw e;
  }
}

export async function listOrgProducts(
  ctx: AuthContext,
  opts: { status?: string; cursor?: string; limit?: number } = {}
) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "view");
  const client = createServiceClient();
  return listProducts(client, orgId, opts);
}

export async function createOrgProduct(
  ctx: AuthContext,
  input: z.infer<typeof createProductSchema>
) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "create");
  const client = createServiceClient();
  const type = await findProductType(client, orgId, input.productTypeId);
  if (!type) throw new AppError("NOT_FOUND", "Product type not found");

  const slug = input.slug || slugify(input.name);
  let product;
  try {
    product = await insertProduct(client, {
      organization_id: orgId,
      product_type_id: input.productTypeId,
      name: input.name,
      slug,
      description: input.description ?? null,
      status: input.status ?? "draft",
      attributes: input.attributes ?? {},
      base_price_minor: input.basePriceMinor ?? null,
      currency: input.currency ?? "INR",
      track_inventory: input.trackInventory ?? true,
      is_digital: input.isDigital ?? false,
    });
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (err.code === "23505") throw new AppError("CONFLICT", "Product slug already exists");
    throw e;
  }

  let variant = null;
  if (input.variant) {
    try {
      variant = await insertVariant(client, {
        organization_id: orgId,
        product_id: product.id,
        sku: input.variant.sku,
        name: input.variant.name ?? null,
        price_minor: input.variant.priceMinor,
        stock_quantity: input.variant.stockQuantity ?? 0,
        attributes: input.variant.attributes ?? {},
      });
    } catch (e: unknown) {
      const err = e as { code?: string };
      if (err.code === "23505") throw new AppError("CONFLICT", "SKU already exists");
      throw e;
    }
  }

  return { product, variant };
}

export async function getOrgProduct(ctx: AuthContext, productId: string) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "view");
  const client = createServiceClient();
  const product = await findProduct(client, orgId, productId);
  if (!product) throw new AppError("NOT_FOUND", "Product not found");
  const variants = await listVariants(client, orgId, productId);
  return { product, variants };
}

export async function deleteOrgProduct(ctx: AuthContext, productId: string) {
  const orgId = requireTenantId(ctx.organizationId);
  await requirePermission(ctx, "products", "delete");
  const client = createServiceClient();
  const product = await findProduct(client, orgId, productId);
  if (!product) throw new AppError("NOT_FOUND", "Product not found");
  return softDeleteProduct(client, orgId, productId);
}
