import type { SupabaseClient } from "@supabase/supabase-js";
import type { Session } from "@/types/database";
type Client = SupabaseClient;

export async function insertSession(client: Client, payload: {
  user_id: string; token_jti: string; expires_at: string;
  impersonator_id?: string | null; impersonation_reason?: string | null;
  ip_address?: string | null; user_agent?: string | null;
}) {
  const { data, error } = await client.from("sessions").insert(payload).select("*").single();
  if (error) throw error;
  return data as Session;
}
export async function findSessionByJti(client: Client, jti: string) {
  const { data, error } = await client.from("sessions").select("*").eq("token_jti", jti).is("revoked_at", null).maybeSingle();
  if (error) throw error;
  return data as Session | null;
}
export async function revokeSession(client: Client, jti: string) {
  const { error } = await client.from("sessions").update({ revoked_at: new Date().toISOString() }).eq("token_jti", jti).is("revoked_at", null);
  if (error) throw error;
}
export async function revokeAllUserSessions(client: Client, userId: string) {
  const { error } = await client.from("sessions").update({ revoked_at: new Date().toISOString() }).eq("user_id", userId).is("revoked_at", null);
  if (error) throw error;
}
