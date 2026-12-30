import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import { withOrgContext } from "@/lib/auth/org-context";
import {
  listOrgProducts,
  createOrgProduct,
  createProductSchema,
} from "@/services/catalog.service";

export async function GET(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const url = new URL(request.url);
    const orgId = url.searchParams.get("organizationId");
    const ctx = await withOrgContext(auth, orgId);
    const data = await listOrgProducts(ctx, {
      status: url.searchParams.get("status") ?? undefined,
      cursor: url.searchParams.get("cursor") ?? undefined,
      limit: url.searchParams.get("limit")
        ? Number(url.searchParams.get("limit"))
        : undefined,
    });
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
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await createOrgProduct(ctx, parsed.data);
    return success(result, { status: 201, message: "Product created" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
