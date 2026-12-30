import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { withOrgContext } from "@/lib/auth/org-context";
import { addAttribute, createAttributeSchema } from "@/services/catalog.service";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const body = await request.json();
    const orgId = body?.organizationId as string | undefined;
    const session = await withOrgContext(auth, orgId);
    const { id } = await ctx.params;
    const parsed = createAttributeSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const attr = await addAttribute(session, id, parsed.data);
    return success(attr, { status: 201, message: "Attribute added" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
