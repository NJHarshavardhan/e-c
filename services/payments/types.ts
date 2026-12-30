export type PaymentStatus =
  | "pending"
  | "processing"
  | "paid"
  | "failed"
  | "expired"
  | "refund_pending"
  | "partially_refunded"
  | "refunded";

export type CreatePaymentInput = {
  amountMinor: number;
  currency: string;
  idempotencyKey: string;
  description?: string;
  metadata?: Record<string, string>;
  customerEmail?: string;
  returnUrl?: string;
  /** Platform plan payment vs org product payment */
  kind: "plan" | "order";
  organizationId?: string | null;
  invoiceId?: string | null;
  orderId?: string | null;
};

export type CreatePaymentResult = {
  provider: "stripe" | "razorpay" | "manual";
  providerPaymentId: string;
  status: PaymentStatus;
  /** Client secret / order id for frontend */
  clientSecret?: string;
  checkoutUrl?: string;
  /** UPI intent / QR payload when available */
  upi?: { qrData?: string; intentUrl?: string };
  raw?: unknown;
};

export type WebhookResult = {
  providerEventId: string;
  providerPaymentId: string;
  status: PaymentStatus;
  amountMinor?: number;
  currency?: string;
  raw: unknown;
};

export interface PaymentProvider {
  readonly name: "stripe" | "razorpay" | "manual";
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  verifyWebhook(headers: Headers, body: string): Promise<WebhookResult>;
  fetchStatus(providerPaymentId: string): Promise<{ status: PaymentStatus; amountMinor?: number }>;
  refund(providerPaymentId: string, amountMinor?: number): Promise<{ providerRefundId: string; status: string }>;
}
