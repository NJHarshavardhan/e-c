import type { SupabaseClient } from "@supabase/supabase-js";
import type { User, UserInsert, UserUpdate } from "@/types/database";
type Client = SupabaseClient;

export async function findUserByEmail(client: Client, email: string) {
  const { data, error } = await client.from("users").select("*").eq("email", email.toLowerCase()).maybeSingle();
  if (error) throw error;
  return data as User | null;
}
export async function findUserByUsername(client: Client, username: string) {
  const { data, error } = await client.from("users").select("*").ilike("username", username).maybeSingle();
  if (error) throw error;
  return data as User | null;
}
export async function findUserById(client: Client, id: string) {
  const { data, error } = await client.from("users").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as User | null;
}
export async function insertUser(client: Client, payload: UserInsert) {
  const { data, error } = await client.from("users").insert({ ...payload, email: payload.email.toLowerCase() }).select("*").single();
  if (error) throw error;
  return data as User;
}
export async function updateUser(client: Client, id: string, payload: UserUpdate) {
  const { data, error } = await client.from("users").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id).select("*").single();
  if (error) throw error;
  return data as User;
}
export async function markUserVerified(client: Client, id: string) {
  return updateUser(client, id, { is_verified: true });
}
