import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { withOrgContext } from "@/lib/auth/org-context";
import { getTypeWithAttributes } from "@/services/catalog.service";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const url = new URL(request.url);
    const orgId = url.searchParams.get("organizationId");
    const session = await withOrgContext(auth, orgId);
    const { id } = await ctx.params;
    const data = await getTypeWithAttributes(session, id);
    return success(data);
  } catch (e) {
    return fromError(e, requestId);
  }
}
