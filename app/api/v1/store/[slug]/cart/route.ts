import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { addToCart, getCart, cartAddSchema } from "@/services/storefront.service";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { slug } = await ctx.params;
    const token = new URL(request.url).searchParams.get("sessionToken");
    if (!token) return fromError(new Error("sessionToken required"), requestId);
    return success(await getCart(slug, token));
  } catch (e) {
    return fromError(e, requestId);
  }
}

export async function POST(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { slug } = await ctx.params;
    const body = await request.json();
    const parsed = cartAddSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await addToCart(slug, parsed.data);
    return success(result, { status: 201, message: "Added to cart" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
