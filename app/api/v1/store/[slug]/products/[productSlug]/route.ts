import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { getStoreProduct } from "@/services/storefront.service";

type Ctx = { params: Promise<{ slug: string; productSlug: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { slug, productSlug } = await ctx.params;
    return success(await getStoreProduct(slug, productSlug));
  } catch (e) {
    return fromError(e, requestId);
  }
}
