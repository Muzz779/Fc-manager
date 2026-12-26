import { z } from "zod";
import { workspaceSchema } from "@/lib/workspace";
import { syncUser } from "@/server/auth";
import { db } from "@/server/db";
import { give, readJson, safe, sameOrigin, say } from "@/server/http";
import { allow } from "@/server/limit";

/** Vercel turns away anything over 4.5 MB before it gets here. */
const MAX_BYTES = 4_200_000;
const MAX_WORKSPACES = 50;
const bodySchema = z.object({ baseVersion: z.number().int().min(0), data: workspaceSchema });

async function enter(req: Request) {
  if (!sameOrigin(req)) return { res: say(403, "That request came from another site.") };
  const user = await syncUser(req);
  if (!user) return { res: say(401, "Sign in again to sync.") };
  if (!(await allow(`sync:${user.id}`, 120, 60))) return { res: say(429, "Saving too often. It will catch up in a minute.") };
  return { user };
}

/**
 * Saves only if the account copy is the one the device started from. Otherwise returns what is there.
 * Versions come from one sequence, so a business deleted and made again never reuses a number that
 * another device still remembers.
 */
export const PUT = safe(async (req: Request, { params }: RouteContext<"/api/sync/[id]">) => {
  const { user, res } = await enter(req);
  if (!user) return res;
  const body = await readJson(req, MAX_BYTES, "This business has grown too big to save to an account. Download a backup, then delete bets you no longer need.");
  if (!body.ok) return body.res;
  const { id } = await params;
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success || parsed.data.data.id !== id) return say(400, "That business could not be read.");
  const { baseVersion, data } = parsed.data;

  if (baseVersion === 0) {
    const { rows } = await db().query<{ version: number }>(
      `insert into workspace (user_id, id, data, version) select $1, $2, $3, nextval('workspace_version_seq')
       where (select count(*) from workspace where user_id = $1) < $4
       on conflict (user_id, id) do nothing returning version`,
      [user.id, id, JSON.stringify(data), MAX_WORKSPACES],
    );
    if (rows[0]) return give(rows[0]);
  } else {
    const { rows } = await db().query<{ version: number }>(
      "update workspace set data = $3, version = nextval('workspace_version_seq'), updated_at = now() where user_id = $1 and id = $2 and version = $4 returning version",
      [user.id, id, JSON.stringify(data), baseVersion],
    );
    if (rows[0]) return give(rows[0]);
  }
  const { rows } = await db().query("select version, data from workspace where user_id = $1 and id = $2", [user.id, id]);
  if (rows[0]) return give(rows[0], 409);
  return baseVersion === 0 ? say(403, `An account holds up to ${MAX_WORKSPACES} businesses.`) : say(404, "It was deleted from the account.");
});

export const DELETE = safe(async (req: Request, { params }: RouteContext<"/api/sync/[id]">) => {
  const { user, res } = await enter(req);
  if (!user) return res;
  const { id } = await params;
  // 0 means this device never saw a saved copy, only its own upload on the way.
  const version = Number(new URL(req.url).searchParams.get("version") ?? 0);
  if (!Number.isSafeInteger(version) || version < 0) return say(400, "That version could not be read.");
  const { rowCount } = await db().query("delete from workspace where user_id = $1 and id = $2 and ($3::bigint = 0 or version = $3::bigint)", [user.id, id, version]);
  if (rowCount) return give({ ok: true });
  const { rows } = await db().query("select version, data from workspace where user_id = $1 and id = $2", [user.id, id]);
  if (rows[0]) return give(rows[0], 409);
  return give({ ok: true });
});
