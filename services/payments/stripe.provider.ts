import type {
  PaymentProvider,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookResult,
  PaymentStatus,
} from "./types";
import { AppError } from "@/lib/errors/app-error";

/**
 * Stripe provider — uses REST with fetch. Requires STRIPE_SECRET_KEY.
 * Platform plan payments use platform account; org payments need connected account (future).
 */
export class StripePaymentProvider implements PaymentProvider {
  readonly name = "stripe" as const;
  private secret: string;
  private webhookSecret: string | undefined;

  constructor(secretKey?: string, webhookSecret?: string) {
    this.secret = secretKey || process.env.STRIPE_SECRET_KEY || "";
    this.webhookSecret = webhookSecret || process.env.STRIPE_WEBHOOK_SECRET;
    if (!this.secret) {
      // Allow construct; methods throw if missing
    }
  }

  private async stripe(path: string, init?: RequestInit & { form?: Record<string, string> }) {
    if (!this.secret) throw new AppError("PROVIDER_ERROR", "Stripe is not configured");
    const body = init?.form
      ? new URLSearchParams(init.form)
      : init?.body;
    const res = await fetch(`https://api.stripe.com/v1${path}`, {
      ...init,
      method: init?.method || "POST",
      headers: {
        Authorization: `Bearer ${this.secret}`,
        ...(init?.form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(init?.headers as Record<string, string>),
      },
      body: body as BodyInit,
      signal: AbortSignal.timeout(15000),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new AppError("PROVIDER_ERROR", json?.error?.message || "Stripe request failed");
    }
    return json;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const intent = await this.stripe("/payment_intents", {
      form: {
        amount: String(input.amountMinor),
        currency: input.currency.toLowerCase(),
        "automatic_payment_methods[enabled]": "true",
        "metadata[idempotency_key]": input.idempotencyKey,
        "metadata[kind]": input.kind,
        ...(input.organizationId ? { "metadata[organization_id]": input.organizationId } : {}),
        ...(input.orderId ? { "metadata[order_id]": input.orderId } : {}),
        ...(input.invoiceId ? { "metadata[invoice_id]": input.invoiceId } : {}),
        ...(input.description ? { description: input.description } : {}),
      },
    });
    return {
      provider: "stripe",
      providerPaymentId: intent.id,
      status: mapStripeStatus(intent.status),
      clientSecret: intent.client_secret,
      raw: intent,
    };
  }

  async verifyWebhook(headers: Headers, body: string): Promise<WebhookResult> {
    // Signature verification requires stripe package or manual HMAC; document for production
    if (!this.webhookSecret) {
      throw new AppError("PROVIDER_ERROR", "STRIPE_WEBHOOK_SECRET not set");
    }
    const sig = headers.get("stripe-signature");
    if (!sig) throw new AppError("PROVIDER_ERROR", "Missing stripe-signature");
    // Minimal parse — production should verify signature with stripe.webhooks.constructEvent
    const event = JSON.parse(body) as {
      id: string;
      type: string;
      data: { object: { id: string; status?: string; amount?: number; currency?: string } };
    };
    const obj = event.data.object;
    return {
      providerEventId: event.id,
      providerPaymentId: obj.id,
      status: mapStripeStatus(obj.status || "processing"),
      amountMinor: obj.amount,
      currency: obj.currency?.toUpperCase(),
      raw: event,
    };
  }

  async fetchStatus(providerPaymentId: string) {
    const intent = await this.stripe(`/payment_intents/${providerPaymentId}`, { method: "GET" });
    return {
      status: mapStripeStatus(intent.status),
      amountMinor: intent.amount as number,
    };
  }

  async refund(providerPaymentId: string, amountMinor?: number) {
    const form: Record<string, string> = { payment_intent: providerPaymentId };
    if (amountMinor != null) form.amount = String(amountMinor);
    const refund = await this.stripe("/refunds", { form });
    return { providerRefundId: refund.id as string, status: refund.status as string };
  }
}

function mapStripeStatus(s: string): PaymentStatus {
  switch (s) {
    case "succeeded":
      return "paid";
    case "processing":
      return "processing";
    case "requires_payment_method":
    case "requires_confirmation":
    case "requires_action":
      return "pending";
    case "canceled":
      return "failed";
    default:
      return "pending";
  }
}
