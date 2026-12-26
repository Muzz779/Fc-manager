import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";
import { cloudOn } from "./env";

const memory = new Map<string, { starts: number; used: number }>();

/** Counts one use. False when the bucket is already full for this window. */
export async function allow(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  const starts = Math.floor(Date.now() / 1000 / windowSeconds) * windowSeconds;
  if (cloudOn()) {
    const { rows } = await db().query<{ used: number }>(
      `insert into usage_count (bucket, starts, used) values ($1, to_timestamp($2), 1)
       on conflict (bucket, starts) do update set used = usage_count.used + 1 returning used`,
      [bucket, starts],
    );
    if (Math.random() < 0.01) void db().query("delete from usage_count where starts < now() - interval '2 days'").catch(() => {});
    return rows[0].used <= max;
  }
  if (memory.size > 5000) for (const [k, v] of memory) if (v.starts < Date.now() / 1000 - 2 * 86400) memory.delete(k);
  const now = memory.get(bucket);
  const used = now?.starts === starts ? now.used + 1 : 1;
  memory.set(bucket, { starts, used });
  return used <= max;
}

/** A visitor without an account, as a daily one-way code. The address itself is never stored. */
export function visitor(req: Request): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  return createHash("sha256").update(`${ip}|${new Date().toISOString().slice(0, 10)}|${process.env.BETTER_AUTH_SECRET ?? "guest"}`).digest("hex").slice(0, 24);
}
