import { randomUUID } from "crypto";
import { fromError, success, getClientIp } from "@/lib/api/response";
import { requireSession } from "@/lib/auth/session";
import {
  startPlanPayment,
  startPlanPaymentSchema,
  markManualPlanPaid,
} from "@/services/payments.service";
import { z } from "zod";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const { auth } = await requireSession(request);
    const body = await request.json();
    if (body?.action === "mark_manual_paid") {
      const id = z.string().uuid().parse(body.paymentId);
      const payment = await markManualPlanPaid(auth, id);
      return success(payment, { message: "Marked paid" });
    }
    const parsed = startPlanPaymentSchema.safeParse(body);
    if (!parsed.success) return fromError(parsed.error, requestId);
    const result = await startPlanPayment(auth, parsed.data);
    return success(result, { status: 201, message: "Payment started" });
  } catch (e) {
    return fromError(e, requestId);
  }
}
