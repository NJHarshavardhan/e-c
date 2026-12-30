import { signupSchema } from "@/types/auth";
import { signup } from "@/services/auth.service";
import { success, fromError, getClientIp } from "@/lib/api/response";
import { randomUUID } from "crypto";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await signup(parsed.data, getClientIp(request));
    return success(result, { message: result.message, status: 201 });
  } catch (e) { return fromError(e, requestId); }
}
