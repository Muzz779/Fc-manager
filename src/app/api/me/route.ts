import { connection } from "next/server";
import { aiState } from "@/server/ai";
import { home, visitor } from "@/server/auth";
import { cloudOn, emailOn } from "@/server/env";
import { give } from "@/server/http";

/** What this site can do, and who is asking. */
export async function GET(req: Request) {
  // Without this the answer would be worked out once, at build time, and served to everybody.
  await connection();
  let user: { id: string; email: string } | null = null;
  let cookies: string[] = [];
  let down = false;
  try {
    ({ user, cookies } = await visitor(req));
  } catch (e) {
    console.error("could not read the session:", (e as Error).message);
    down = true;
  }
  const res = give({ cloud: cloudOn(), reset: emailOn(), down, ai: aiState(Boolean(user)), user, home: cloudOn() ? home() : null });
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
}
