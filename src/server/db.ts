import "server-only";
import { Pool } from "pg";

const keep = globalThis as unknown as { threshPool?: Pool };
/** One small pool per server instance. */
export function db(): Pool {
  if (!keep.threshPool) {
    keep.threshPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
    // A dropped idle connection must not take the server down with it.
    keep.threshPool.on("error", (e) => console.error("database connection lost:", e.message));
  }
  return keep.threshPool;
}
