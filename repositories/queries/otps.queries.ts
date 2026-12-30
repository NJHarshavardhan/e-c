import type { SupabaseClient } from "@supabase/supabase-js";
import type { Otp, OtpInsert } from "@/types/database";
type Client = SupabaseClient;

export async function insertOtp(client: Client, payload: OtpInsert) {
  const { data, error } = await client.from("otps").insert(payload).select("*").single();
  if (error) throw error;
  return data as Otp;
}
export async function findValidOtp(client: Client, email: string, purpose: Otp["purpose"]) {
  const now = new Date().toISOString();
  const { data, error } = await client.from("otps").select("*").eq("email", email.toLowerCase()).eq("purpose", purpose)
    .is("used_at", null).gt("expires_at", now).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data as Otp | null;
}
export async function markOtpUsed(client: Client, id: string) {
  const { data, error } = await client.from("otps").update({ used_at: new Date().toISOString() }).eq("id", id).select("*").single();
  if (error) throw error;
  return data as Otp;
}
export async function incrementOtpAttempts(client: Client, id: string) {
  const { data: row } = await client.from("otps").select("attempts").eq("id", id).single();
  const next = ((row as { attempts?: number } | null)?.attempts ?? 0) + 1;
  const { error } = await client.from("otps").update({ attempts: next }).eq("id", id);
  if (error) throw error;
}
export async function invalidateOtps(client: Client, email: string, purpose: Otp["purpose"]) {
  const { error } = await client.from("otps").update({ used_at: new Date().toISOString() })
    .eq("email", email.toLowerCase()).eq("purpose", purpose).is("used_at", null);
  if (error) throw error;
}
