import { z } from "zod";
import { workspaceSchema } from "@/lib/workspace";
import { currentUser } from "@/server/auth";
import { db } from "@/server/db";
import { give, readJson, safe, sameOrigin, say } from "@/server/http";
import { allow } from "@/server/limit";

const MAX_BYTES = 2_000_000;
const MAX_WORKSPACES = 50;
const bodySchema = z.object({ baseVersion: z.number().int().min(0), data: workspaceSchema });

async function enter(req: Request) {
  if (!sameOrigin(req)) return { res: say(403, "That request came from another site.") };
  const user = await currentUser(req);
  if (!user) return { res: say(401, "Sign in again to sync.") };
  if (!(await allow(`sync:${user.id}`, 120, 60))) return { res: say(429, "Saving too often. It will catch up in a minute.") };
  return { user };
}

/** Saves only if the account copy is the one the device started from. Otherwise returns what is there. */
export const PUT = safe(async (req: Request, { params }: RouteContext<"/api/sync/[id]">) => {
  const { user, res } = await enter(req);
  if (!user) return res;
  const body = await readJson(req, MAX_BYTES);
  if (!body.ok) return body.res;
  const { id } = await params;
  const parsed = bodySchema.safeParse(body.data);
  if (!parsed.success || parsed.data.data.id !== id) return say(400, "That business could not be read.");
  const { baseVersion, data } = parsed.data;

  if (baseVersion === 0) {
    const { rows } = await db().query<{ version: number }>(
      `insert into workspace (user_id, id, data) select $1, $2, $3
       where (select count(*) from workspace where user_id = $1) < $4
       on conflict (user_id, id) do nothing returning version`,
      [user.id, id, JSON.stringify(data), MAX_WORKSPACES],
    );
    if (rows[0]) return give(rows[0]);
  } else {
    const { rows } = await db().query<{ version: number }>(
      "update workspace set data = $3, version = version + 1, updated_at = now() where user_id = $1 and id = $2 and version = $4 returning version",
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
  await db().query("delete from workspace where user_id = $1 and id = $2", [user.id, (await params).id]);
  return give({ ok: true });
});
