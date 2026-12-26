import "server-only";
import { betterAuth } from "better-auth";
import { siteUrl } from "@/lib/site";
import { authOptions } from "./auth-options";
import { db } from "./db";
import { sendReset } from "./email";
import { cloudOn, emailOn } from "./env";

/** The one address sign-in works at. */
export const home = () => (process.env.BETTER_AUTH_URL || siteUrl()).replace(/\/$/, "");
const make = () => betterAuth(authOptions(db(), home(), emailOn() ? sendReset : undefined));
let made: ReturnType<typeof make> | undefined;
export const auth = () => (made ??= make());

export async function currentUser(req: Request): Promise<{ id: string; email: string; since: number } | null> {
  if (!cloudOn()) return null;
  const s = await auth().api.getSession({ headers: req.headers });
  return s ? { id: s.user.id, email: s.user.email, since: new Date(s.user.createdAt).getTime() } : null;
}

/**
 * Who a sync request is for. The page says whose work it is sending. If someone else has signed in
 * from another tab since, the answer is nobody, so one person's work cannot land in another's account.
 */
export async function syncUser(req: Request) {
  const user = await currentUser(req);
  const meant = req.headers.get("x-account");
  return user && (!meant || meant === user.id) ? user : null;
}
