import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { cloudOn } from "@/server/env";
import { readJson, safe, say } from "@/server/http";
import { purge } from "@/server/purge";

const off = () => say(404, "Accounts are not set up here.");

export const GET = safe(async (req: Request) => (cloudOn() ? auth().handler(req) : off()));

/** The sign-in library reads whatever it is sent, so size and a few rules are checked first. */
export const POST = safe(async (req: Request) => {
  if (!cloudOn()) return off();
  purge(db());
  const { pathname } = new URL(req.url);
  // Signing out sends nothing at all.
  if (!req.body) return auth().handler(req);
  const body = await readJson(req, 10_000);
  if (!body.ok) return body.res;
  const data = (typeof body.data === "object" && body.data !== null ? body.data : {}) as Record<string, unknown>;
  // Being signed in is not enough to delete everything. Somebody may have left the computer open.
  if (pathname.endsWith("/delete-user") && !data.password) return say(400, "Enter your password to delete the account.");
  return auth().handler(new Request(req.url, { method: "POST", headers: req.headers, body: JSON.stringify(data) }));
});
