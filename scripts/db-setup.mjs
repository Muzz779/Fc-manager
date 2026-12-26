// Creates or updates the tables. Safe to run again.
import { readFileSync } from "node:fs";
import { getMigrations } from "better-auth/db/migration";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.error("Set DATABASE_URL first. See docs/deploy.md.");
  process.exit(1);
}
const { authOptions } = await import("../src/server/auth-options.ts");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
try {
  const plan = await getMigrations({ ...authOptions(pool, "http://localhost:3000"), secret: "only-used-to-plan-the-tables-0000" });
  await plan.runMigrations();
  await pool.query(readFileSync(new URL("../src/server/schema.sql", import.meta.url), "utf8"));
  console.log("Database is ready.");
} finally {
  await pool.end();
}
