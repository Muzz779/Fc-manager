import type { Pool } from "pg";

let last = 0;
/** Clears counters nobody needs any more. At most once an hour on each server, and never in the way of an answer. */
export function purge(pool: Pool): void {
  if (Date.now() - last < 3_600_000) return;
  last = Date.now();
  void Promise.all([
    pool.query("delete from usage_count where starts < now() - interval '2 days'"),
    // Kept by the sign-in library: network addresses, to slow down password guessing.
    pool.query('delete from "rateLimit" where "lastRequest" < $1', [Date.now() - 86_400_000]),
    pool.query('delete from "session" where "expiresAt" < now()'),
  ]).catch((e: Error) => console.error("purge failed:", e.message));
}
