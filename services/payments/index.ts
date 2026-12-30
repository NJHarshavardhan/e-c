import type { PaymentProvider } from "./types";
import { ManualPaymentProvider } from "./manual.provider";
import { StripePaymentProvider } from "./stripe.provider";
import { RazorpayPaymentProvider } from "./razorpay.provider";

export type { PaymentProvider, CreatePaymentInput, CreatePaymentResult, WebhookResult } from "./types";

export function getPlatformPaymentProvider(
  preferred?: "stripe" | "razorpay" | "manual"
): PaymentProvider {
  const pref = preferred || (process.env.STRIPE_SECRET_KEY ? "stripe" : process.env.RAZORPAY_KEY_ID ? "razorpay" : "manual");
  if (pref === "stripe") return new StripePaymentProvider();
  if (pref === "razorpay") return new RazorpayPaymentProvider();
  return new ManualPaymentProvider();
}

export function getProviderByName(name: "stripe" | "razorpay" | "manual"): PaymentProvider {
  if (name === "stripe") return new StripePaymentProvider();
  if (name === "razorpay") return new RazorpayPaymentProvider();
  return new ManualPaymentProvider();
}
