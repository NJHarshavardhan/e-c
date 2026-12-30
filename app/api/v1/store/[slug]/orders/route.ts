import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { checkout, checkoutSchema } from "@/services/storefront.service";

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { slug } = await ctx.params;
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await checkout(slug, parsed.data);
    return success(result, { status: 201, message: "Order placed — awaiting payment" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
