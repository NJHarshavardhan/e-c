import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { getPlan, updatePlanById, updatePlanSchema } from "@/services/plans.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const { id } = await ctx.params;
    return success(await getPlan(auth, id));
  } catch (e) {
    return fromError(e, requestId);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = updatePlanSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    return success(await updatePlanById(auth, id, parsed.data), { message: "Plan updated" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
