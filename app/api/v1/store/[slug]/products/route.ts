import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { listStoreProducts } from "@/services/storefront.service";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { slug } = await ctx.params;
    const url = new URL(request.url);
    const data = await listStoreProducts(slug, {
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : undefined,
    });
    return success(data);
  } catch (e) {
    return fromError(e, requestId);
  }
}
