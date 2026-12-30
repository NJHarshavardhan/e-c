/**
 * Simple migration runner.
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/run-migrations.mjs
 *
 * Or paste SQL from supabase/migrations/*.sql into Supabase SQL Editor.
 *
 * This script uses the REST Management API is not available for arbitrary SQL
 * without the database connection string. Preferred approaches:
 * 1. Supabase Dashboard → SQL Editor → paste migration
 * 2. supabase CLI: supabase db push
 * 3. Use DATABASE_URL with pg client
 */

import { readdir, readFile } from "fs/promises";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(__dirname, "..", "supabase", "migrations");

async function main() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.log(`
No DATABASE_URL set.

Recommended ways to apply migrations:

1) Supabase Dashboard
   - Open SQL Editor
   - Paste contents of supabase/migrations/001_init_auth.sql
   - Run

2) Supabase CLI
   supabase link --project-ref <ref>
   supabase db push

3) Set DATABASE_URL (Postgres connection string) and re-run:
   DATABASE_URL=postgresql://... node scripts/run-migrations.mjs
`);
    process.exit(0);
  }

  // Optional: use `pg` if installed
  let pg;
  try {
    pg = await import("pg");
  } catch {
    console.error("Install pg: npm i pg");
    process.exit(1);
  }

  const client = new pg.default.Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public._migrations (
        id TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const files = (await readdir(migrationsDir))
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const { rows } = await client.query(
        "SELECT 1 FROM public._migrations WHERE id = $1",
        [file]
      );
      if (rows.length) {
        console.log(`skip  ${file}`);
        continue;
      }
      const sql = await readFile(join(migrationsDir, file), "utf8");
      console.log(`apply ${file}`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO public._migrations (id) VALUES ($1)",
          [file]
        );
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
    }
    console.log("Migrations complete.");
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
