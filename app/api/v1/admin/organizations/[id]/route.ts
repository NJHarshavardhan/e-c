import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import {
  getOrg,
  updateOrg,
  updateOrgSchema,
  approveOrg,
  suspendOrg,
} from "@/services/organizations.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const { id } = await ctx.params;
    const org = await getOrg(auth, id);
    return success(org);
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
    const action = body?.action as string | undefined;

    if (action === "approve") {
      const org = await approveOrg(auth, id);
      return success(org, { message: "Organization approved" });
    }
    if (action === "suspend") {
      const org = await suspendOrg(auth, id, body?.reason);
      return success(org, { message: "Organization suspended" });
    }

    const parsed = updateOrgSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const org = await updateOrg(auth, id, parsed.data);
    return success(org, { message: "Organization updated" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
