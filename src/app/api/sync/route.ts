import { currentUser } from "@/server/auth";
import { db } from "@/server/db";
import { give, safe, say } from "@/server/http";

/**
 * Everything on the account. Pass ?have=id:version,id:version to skip the bodies of copies
 * the device already holds.
 */
export const GET = safe(async (req: Request) => {
  const user = await currentUser(req);
  if (!user) return say(401, "Sign in again to sync.");
  const have = new Set((new URL(req.url).searchParams.get("have") ?? "").split(",").filter(Boolean).slice(0, 200));
  const { rows } = await db().query<{ id: string; version: number }>("select id, version from workspace where user_id = $1", [user.id]);
  const wanted = rows.filter((r) => !have.has(`${r.id}:${r.version}`)).map((r) => r.id);
  const bodies = wanted.length
    ? (await db().query<{ id: string; version: number; data: unknown }>("select id, version, data from workspace where user_id = $1 and id = any($2)", [user.id, wanted])).rows
    : [];
  return give({ list: rows, changed: bodies });
});
