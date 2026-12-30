import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { listAllPlans, createPlan, createPlanSchema } from "@/services/plans.service";

export async function GET(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const url = new URL(request.url);
    const activeOnly = url.searchParams.get("active") === "1";
    const data = await listAllPlans(auth, activeOnly);
    return success(data);
  } catch (e) {
    return fromError(e, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const body = await request.json();
    const parsed = createPlanSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const plan = await createPlan(auth, parsed.data);
    return success(plan, { status: 201, message: "Plan created" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
