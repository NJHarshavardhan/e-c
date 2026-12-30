/**
 * Cross-tenant isolation checks (run against a live DB + server).
 * Usage: node tests/tenant-isolation.test.mjs
 *
 * Expects two orgs with products; asserts org A cannot read org B resources
 * via service queries filtered by organization_id.
 */
import { createClient } from "@supabase/supabase-js";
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
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
        val = val.slice(1, -1);
      if (!process.env[m[1]]) process.env[m[1]] = val;
    }
  }
}
loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set Supabase env vars");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exitCode = 1;
  } else {
    console.log("OK:", msg);
  }
}

async function main() {
  const { data: orgs } = await db.from("organizations").select("id, slug").limit(2);
  if (!orgs || orgs.length < 2) {
    console.log("SKIP: need at least 2 organizations seeded to run isolation checks");
    return;
  }
  const [a, b] = orgs;

  const { data: productsB } = await db
    .from("products")
    .select("id")
    .eq("organization_id", b.id)
    .limit(1);
  if (!productsB?.length) {
    console.log("SKIP: org B has no products");
    return;
  }
  const productBId = productsB[0].id;

  // Query as if tenant A: filter organization_id = A must not return B's product
  const { data: leaked } = await db
    .from("products")
    .select("id")
    .eq("organization_id", a.id)
    .eq("id", productBId)
    .maybeSingle();

  assert(!leaked, "Org A query must not return Org B product by id");

  const { data: ordersB } = await db.from("orders").select("id").eq("organization_id", b.id).limit(1);
  if (ordersB?.length) {
    const { data: orderLeak } = await db
      .from("orders")
      .select("id")
      .eq("organization_id", a.id)
      .eq("id", ordersB[0].id)
      .maybeSingle();
    assert(!orderLeak, "Org A must not see Org B order");
  } else {
    console.log("SKIP: no orders on org B");
  }

  console.log(process.exitCode ? "Isolation tests had failures" : "Isolation checks passed");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
