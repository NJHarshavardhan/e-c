import type { SupabaseClient } from "@supabase/supabase-js";
type Client = SupabaseClient;

export async function checkAndIncrementRateLimit(
  client: Client, key: string, limit: number, windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const now = new Date();
  const windowStart = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const resetAt = new Date(windowStart.getTime() + windowSeconds * 1000);
  const { data: existing } = await client.from("rate_limits").select("id, count")
    .eq("key", key).eq("window_start", windowStart.toISOString()).maybeSingle();
  if (existing) {
    const row = existing as { id: string; count: number };
    if (row.count >= limit) return { allowed: false, remaining: 0, resetAt };
    const { error } = await client.from("rate_limits").update({ count: row.count + 1, updated_at: now.toISOString() }).eq("id", row.id);
    if (error) throw error;
    return { allowed: true, remaining: Math.max(0, limit - row.count - 1), resetAt };
  }
  const { error } = await client.from("rate_limits").insert({ key, window_start: windowStart.toISOString(), count: 1 });
  if (error) {
    if ((error as { code?: string }).code === "23505") return checkAndIncrementRateLimit(client, key, limit, windowSeconds);
    throw error;
  }
  return { allowed: true, remaining: limit - 1, resetAt };
}
