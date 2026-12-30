import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import {
  listOrgs,
  createOrg,
  createOrgSchema,
} from "@/services/organizations.service";

export async function GET(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const url = new URL(request.url);
    const status = url.searchParams.get("status") ?? undefined;
    const cursor = url.searchParams.get("cursor") ?? undefined;
    const limit = url.searchParams.get("limit")
      ? Number(url.searchParams.get("limit"))
      : undefined;
    const data = await listOrgs(auth, { status, cursor, limit });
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
    const parsed = createOrgSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const org = await createOrg(auth, parsed.data);
    return success(org, { status: 201, message: "Organization created" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
