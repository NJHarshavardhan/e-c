import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { withOrgContext } from "@/lib/auth/org-context";
import {
  listTypes,
  createType,
  createProductTypeSchema,
} from "@/services/catalog.service";

export async function GET(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const url = new URL(request.url);
    const orgId = url.searchParams.get("organizationId");
    const ctx = await withOrgContext(auth, orgId);
    const data = await listTypes(ctx);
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
    const orgId = body?.organizationId as string | undefined;
    const ctx = await withOrgContext(auth, orgId);
    const parsed = createProductTypeSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const type = await createType(ctx, parsed.data);
    return success(type, { status: 201, message: "Product type created" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
