import type {
  PaymentProvider,
  CreatePaymentInput,
  CreatePaymentResult,
  WebhookResult,
  PaymentStatus,
} from "./types";
import { randomUUID } from "crypto";

/**
 * Manual / test provider — admin marks paid. Used in development and for offline plan invoices.
 */
export class ManualPaymentProvider implements PaymentProvider {
  readonly name = "manual" as const;

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const id = `manual_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      provider: "manual",
      providerPaymentId: id,
      status: "pending",
      
    } as CreatePaymentResult;
  }

  async verifyWebhook(_headers: Headers, body: string): Promise<WebhookResult> {
    const payload = JSON.parse(body) as {
      eventId?: string;
      paymentId?: string;
      status?: PaymentStatus;
    };
    if (!payload.paymentId || !payload.eventId) {
      throw new Error("Invalid manual webhook payload");
    }
    return {
      providerEventId: payload.eventId,
      providerPaymentId: payload.paymentId,
      status: payload.status ?? "paid",
      raw: payload,
    };
  }

  async fetchStatus(_providerPaymentId: string) {
    return { status: "pending" as PaymentStatus };
  }

  async refund(providerPaymentId: string, _amountMinor?: number) {
    return { providerRefundId: `ref_${providerPaymentId}`, status: "succeeded" };
  }
}
