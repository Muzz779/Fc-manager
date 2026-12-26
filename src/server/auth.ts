import "server-only";
import { betterAuth } from "better-auth";
import { siteUrl } from "@/lib/site";
import { authOptions } from "./auth-options";
import { db } from "./db";
import { sendReset } from "./email";
import { cloudOn, emailOn } from "./env";

const make = () => betterAuth(authOptions(db(), process.env.BETTER_AUTH_URL || siteUrl(), emailOn() ? sendReset : undefined));
let made: ReturnType<typeof make> | undefined;
export const auth = () => (made ??= make());

export async function currentUser(req: Request): Promise<{ id: string; email: string } | null> {
  if (!cloudOn()) return null;
  const s = await auth().api.getSession({ headers: req.headers });
  return s ? { id: s.user.id, email: s.user.email } : null;
}
