/**
 * Plan and order payment orchestration.
 * Server calculates amounts; only webhook/status marks paid.
 */
import { createServiceClient } from "@/lib/supabase/server";
import { getPlatformPaymentProvider, getProviderByName } from "@/services/payments";
import type { CreatePaymentResult } from "@/services/payments";
import { findPlanById } from "@/repositories/queries/plans.queries";
import { findOrganizationById, updateOrganization } from "@/repositories/queries/organizations.queries";
import { AppError } from "@/lib/errors/app-error";
import { requirePermission, type AuthContext } from "@/lib/auth/permissions";
import { writeAuditLog } from "@/lib/audit/log";
import { randomUUID } from "crypto";
import { z } from "zod";

export const startPlanPaymentSchema = z.object({
  organizationId: z.string().uuid(),
  planId: z.string().uuid(),
  provider: z.enum(["stripe", "razorpay", "manual"]).optional(),
});

export async function startPlanPayment(
  ctx: AuthContext,
  input: z.infer<typeof startPlanPaymentSchema>
) {
  await requirePermission(ctx, "organizations", "update");
  const client = createServiceClient();
  const plan = await findPlanById(client, input.planId);
  if (!plan || !plan.is_active) throw new AppError("NOT_FOUND", "Plan not found");
  const org = await findOrganizationById(client, input.organizationId);
  if (!org) throw new AppError("NOT_FOUND", "Organization not found");

  const idempotencyKey = `plan_${org.id}_${plan.id}_${randomUUID()}`;

  // Invoice
  const { data: invoice, error: invErr } = await client
    .from("invoices")
    .insert({
      organization_id: org.id,
      amount_minor: plan.price_minor,
      currency: plan.currency,
      status: "open",
      description: `Plan: ${plan.name}`,
      metadata: { plan_id: plan.id },
    })
    .select("*")
    .single();
  if (invErr) throw invErr;

  const provider = getProviderByName(input.provider || "manual");
  let created: CreatePaymentResult;
  try {
    created = await provider.createPayment({
      amountMinor: plan.price_minor,
      currency: plan.currency,
      idempotencyKey,
      description: `Plan ${plan.name} for ${org.name}`,
      kind: "plan",
      organizationId: org.id,
      invoiceId: (invoice as { id: string }).id,
    });
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError("PROVIDER_ERROR", "Failed to create payment");
  }

  const { data: payment, error: payErr } = await client
    .from("payments")
    .insert({
      organization_id: org.id,
      invoice_id: (invoice as { id: string }).id,
      provider: created.provider,
      provider_payment_id: created.providerPaymentId,
      amount_minor: plan.price_minor,
      currency: plan.currency,
      status: created.status,
      idempotency_key: idempotencyKey,
      metadata: { plan_id: plan.id, kind: "plan" },
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    })
    .select("*")
    .single();
  if (payErr) throw payErr;

  await writeAuditLog({
    organizationId: org.id,
    actorId: ctx.userId,
    impersonatorId: ctx.impersonatorId,
    action: "payment.start_plan",
    entityType: "payment",
    entityId: (payment as { id: string }).id,
    after: { provider: created.provider, amount: plan.price_minor },
  });

  // Manual: allow immediate mark-paid in same response for test mode
  return {
    payment,
    invoice,
    clientSecret: created.clientSecret,
    checkoutUrl: created.checkoutUrl,
    provider: created.provider,
  };
}

export async function markManualPlanPaid(ctx: AuthContext, paymentId: string) {
  await requirePermission(ctx, "organizations", "update");
  const client = createServiceClient();
  const { data: payment, error } = await client
    .from("payments")
    .select("*")
    .eq("id", paymentId)
    .maybeSingle();
  if (error) throw error;
  if (!payment) throw new AppError("NOT_FOUND", "Payment not found");
  const p = payment as {
    id: string;
    provider: string;
    status: string;
    invoice_id: string | null;
    organization_id: string | null;
    metadata: { plan_id?: string };
  };
  if (p.provider !== "manual") {
    throw new AppError("FORBIDDEN", "Only manual payments can be marked paid by admin");
  }
  if (p.status === "paid") return payment;

  const { data: updated, error: uErr } = await client
    .from("payments")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", p.id)
    .select("*")
    .single();
  if (uErr) throw uErr;

  if (p.invoice_id) {
    await client
      .from("invoices")
      .update({ status: "paid", paid_at: new Date().toISOString() })
      .eq("id", p.invoice_id);
  }

  // Activate subscription + org plan
  if (p.organization_id && p.metadata?.plan_id) {
    await client.from("subscriptions").insert({
      organization_id: p.organization_id,
      plan_id: p.metadata.plan_id,
      status: "active",
      current_period_start: new Date().toISOString(),
      current_period_end: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
    });
    await updateOrganization(client, p.organization_id, {
      plan_id: p.metadata.plan_id,
      status: "active",
      approved_at: new Date().toISOString(),
      approved_by: ctx.userId,
    });
  }

  await writeAuditLog({
    organizationId: p.organization_id,
    actorId: ctx.userId,
    action: "payment.manual_paid",
    entityType: "payment",
    entityId: p.id,
  });

  return updated;
}

export async function handleProviderWebhook(
  providerName: "stripe" | "razorpay" | "manual",
  headers: Headers,
  body: string
) {
  const provider = getProviderByName(providerName);
  const result = await provider.verifyWebhook(headers, body);
  const client = createServiceClient();

  // Dedupe event
  const { error: evErr } = await client.from("payment_events").insert({
    provider: providerName,
    provider_event_id: result.providerEventId,
    event_type: result.status,
    payload: result.raw as object,
    processed_at: new Date().toISOString(),
  });
  if (evErr && (evErr as { code?: string }).code === "23505") {
    return { duplicate: true };
  }
  if (evErr) throw evErr;

  const { data: payment } = await client
    .from("payments")
    .select("*")
    .eq("provider", providerName)
    .eq("provider_payment_id", result.providerPaymentId)
    .maybeSingle();

  if (!payment) return { matched: false };

  const p = payment as {
    id: string;
    amount_minor: number;
    currency: string;
    status: string;
    invoice_id: string | null;
    organization_id: string | null;
    metadata: { plan_id?: string; kind?: string };
  };

  // Amount check when provided
  if (result.amountMinor != null && result.amountMinor !== p.amount_minor) {
    await writeAuditLog({
      organizationId: p.organization_id,
      action: "payment.amount_mismatch",
      entityType: "payment",
      entityId: p.id,
      after: { expected: p.amount_minor, got: result.amountMinor },
    });
    throw new AppError("PROVIDER_ERROR", "Payment amount mismatch");
  }

  if (result.status === "paid" && p.status !== "paid") {
    await client
      .from("payments")
      .update({ status: "paid", paid_at: new Date().toISOString() })
      .eq("id", p.id);
    if (p.invoice_id) {
      await client
        .from("invoices")
        .update({ status: "paid", paid_at: new Date().toISOString() })
        .eq("id", p.invoice_id);
    }
    if (p.metadata?.kind === "plan" && p.organization_id && p.metadata.plan_id) {
      await client.from("subscriptions").insert({
        organization_id: p.organization_id,
        plan_id: p.metadata.plan_id,
        status: "active",
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
      });
      await updateOrganization(client, p.organization_id, {
        plan_id: p.metadata.plan_id,
        status: "active",
      });
    }
  } else if (result.status === "failed") {
    await client
      .from("payments")
      .update({ status: "failed", failed_at: new Date().toISOString() })
      .eq("id", p.id);
  }

  await client
    .from("payment_events")
    .update({ payment_id: p.id })
    .eq("provider", providerName)
    .eq("provider_event_id", result.providerEventId);

  return { matched: true, paymentId: p.id, status: result.status };
}
