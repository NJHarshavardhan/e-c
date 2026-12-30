import { createServiceClient } from "@/lib/supabase/server";

export async function writeAuditLog(entry: {
  organizationId?: string | null;
  actorId?: string | null;
  impersonatorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}) {
  const client = createServiceClient();
  const { error } = await client.from("audit_logs").insert({
    organization_id: entry.organizationId ?? null,
    actor_id: entry.actorId ?? null,
    impersonator_id: entry.impersonatorId ?? null,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    before_data: entry.before ?? null,
    after_data: entry.after ?? null,
    ip_address: entry.ip ?? null,
    user_agent: entry.userAgent ?? null,
    request_id: entry.requestId ?? null,
  });
  if (error) console.error("[audit]", error.message);
}
