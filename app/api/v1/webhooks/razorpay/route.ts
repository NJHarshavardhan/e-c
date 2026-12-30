import { randomUUID } from "crypto";
import { fromError, success } from "@/lib/api/response";
import { handleProviderWebhook } from "@/services/payments.service";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const body = await request.text();
    const result = await handleProviderWebhook("razorpay", request.headers, body);
    return success(result);
  } catch (e) {
    return fromError(e, requestId);
  }
}
