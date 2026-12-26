import { connection } from "next/server";
import { aiState } from "@/server/ai";
import { currentUser, home } from "@/server/auth";
import { cloudOn, emailOn } from "@/server/env";
import { give } from "@/server/http";

/** What this site can do, and who is asking. */
export async function GET(req: Request) {
  // Without this the answer would be worked out once, at build time, and served to everybody.
  await connection();
  let user = null;
  let down = false;
  try {
    const found = await currentUser(req);
    user = found && { id: found.id, email: found.email };
  } catch (e) {
    console.error("could not read the session:", (e as Error).message);
    down = true;
  }
  return give({ cloud: cloudOn(), reset: emailOn(), down, ai: aiState(Boolean(user)), user, home: cloudOn() ? home() : null });
}
