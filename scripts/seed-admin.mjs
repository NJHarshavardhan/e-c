import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = resolve(process.cwd(), f);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (!m) continue;
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
      if (!process.env[m[1]]) process.env[m[1]] = val;
    }
  }
}
loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const username = process.env.ADMIN_USERNAME || "admin";
const email = (process.env.ADMIN_EMAIL || "").toLowerCase();
const password = process.env.ADMIN_INITIAL_PASSWORD || "";
const nodeEnv = process.env.NODE_ENV || "development";

if (!url || !key) { console.error("Missing Supabase URL or service role key"); process.exit(1); }
if (!email) { console.error("ADMIN_EMAIL is required"); process.exit(1); }
if (!password || password.length < 8) { console.error("ADMIN_INITIAL_PASSWORD must be at least 8 characters"); process.exit(1); }
if (nodeEnv === "production" && (password === "123456789" || password.length < 12)) {
  console.error("Refusing weak ADMIN_INITIAL_PASSWORD in production"); process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

async function main() {
  const { data: existing } = await supabase.from("users").select("id, email, username")
    .or(`email.eq.${email},username.eq.${username}`).maybeSingle();
  if (existing) {
    console.log(`Admin already exists (id=${existing.id}). Password not changed.`);
    await supabase.from("users").update({
      role: "super_admin", status: "active", is_verified: true, username, updated_at: new Date().toISOString(),
    }).eq("id", existing.id);
    return;
  }
  const password_hash = await bcrypt.hash(password, 12);
  const { data, error } = await supabase.from("users").insert({
    email, username, password_hash, full_name: "Platform Admin",
    is_verified: true, role: "super_admin", status: "active", must_change_password: true,
  }).select("id").single();
  if (error) { console.error("Seed failed:", error.message); process.exit(1); }
  console.log(`Admin created id=${data.id} username=${username} (must change password on first login)`);
}
main().catch((e) => { console.error(e); process.exit(1); });
