import type {
  PaymentProvider,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookResult,
  PaymentStatus,
} from "./types";
import { AppError } from "@/lib/errors/app-error";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * Razorpay — UPI + cards for India. Uses Orders API.
 */
export class RazorpayPaymentProvider implements PaymentProvider {
  readonly name = "razorpay" as const;
  private keyId: string;
  private keySecret: string;
  private webhookSecret: string | undefined;

  constructor(keyId?: string, keySecret?: string, webhookSecret?: string) {
    this.keyId = keyId || process.env.RAZORPAY_KEY_ID || "";
    this.keySecret = keySecret || process.env.RAZORPAY_KEY_SECRET || "";
    this.webhookSecret = webhookSecret || process.env.RAZORPAY_WEBHOOK_SECRET;
  }

  private authHeader() {
    return "Basic " + Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
  }

  private async rzp(path: string, init?: RequestInit) {
    if (!this.keyId || !this.keySecret) {
      throw new AppError("PROVIDER_ERROR", "Razorpay is not configured");
    }
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      ...init,
      headers: {
        Authorization: this.authHeader(),
        "Content-Type": "application/json",
        ...(init?.headers as Record<string, string>),
      },
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new AppError("PROVIDER_ERROR", json?.error?.description || "Razorpay request failed");
    }
    return json;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const order = await this.rzp("/orders", {
      method: "POST",
      body: JSON.stringify({
        amount: input.amountMinor,
        currency: input.currency,
        receipt: input.idempotencyKey.slice(0, 40),
        notes: {
          kind: input.kind,
          organization_id: input.organizationId || "",
          order_id: input.orderId || "",
          invoice_id: input.invoiceId || "",
        },
      }),
    });
    return {
      provider: "razorpay",
      providerPaymentId: order.id,
      status: "pending",
      clientSecret: order.id, // frontend uses order_id + key_id
      // UPI: Checkout handles intent; QR available via payment link in future
      raw: order,
    };
  }

  async verifyWebhook(headers: Headers, body: string): Promise<WebhookResult> {
    if (!this.webhookSecret) {
      throw new AppError("PROVIDER_ERROR", "RAZORPAY_WEBHOOK_SECRET not set");
    }
    const sig = headers.get("x-razorpay-signature") || "";
    const expected = createHmac("sha256", this.webhookSecret).update(body).digest("hex");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new AppError("PROVIDER_ERROR", "Invalid Razorpay webhook signature");
    }
    const event = JSON.parse(body) as {
      event: string;
      payload: { payment?: { entity: { id: string; order_id: string; status: string; amount: number; currency: string } } };
    };
    const payment = event.payload.payment?.entity;
    if (!payment) throw new AppError("PROVIDER_ERROR", "Unexpected webhook payload");
    return {
      providerEventId: `${event.event}_${payment.id}`,
      providerPaymentId: payment.order_id || payment.id,
      status: mapRzpStatus(payment.status),
      amountMinor: payment.amount,
      currency: payment.currency,
      raw: event,
    };
  }

  async fetchStatus(providerPaymentId: string) {
    const order = await this.rzp(`/orders/${providerPaymentId}`, { method: "GET" });
    return {
      status: mapRzpStatus(order.status),
      amountMinor: order.amount as number,
    };
  }

  async refund(providerPaymentId: string, amountMinor?: number) {
    // providerPaymentId here is payment id for refunds; document in callers
    const body: Record<string, unknown> = {};
    if (amountMinor != null) body.amount = amountMinor;
    const refund = await this.rzp(`/payments/${providerPaymentId}/refund`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return { providerRefundId: refund.id as string, status: refund.status as string };
  }
}

function mapRzpStatus(s: string): PaymentStatus {
  switch (s) {
    case "paid":
    case "captured":
      return "paid";
    case "created":
    case "attempted":
      return "pending";
    case "failed":
      return "failed";
    default:
      return "pending";
  }
}
