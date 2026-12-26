import "server-only";
import { currentUser } from "./auth";
import { aiOn, cloudOn, guestAi, guestAsked, setting } from "./env";
import { sameOrigin, say } from "./http";
import { allow, visitor } from "./limit";

export type AiState = "on" | "off" | "sign-in";
export const aiState = (signedIn: boolean): AiState =>
  !aiOn() ? "off" : signedIn ? "on" : cloudOn() && !guestAsked() ? "sign-in" : guestAi() ? "on" : "off";

export const MODEL = { write: process.env.AI_WRITE_MODEL || "anthropic/claude-sonnet-5.6", ask: process.env.AI_ASK_MODEL || "anthropic/claude-sonnet-5.6" };

const NEW_FOR = 3 * 86_400_000;

/** Everything that has to be true before a paid model call is made. Returns a refusal, or null to go ahead. */
export async function guardAi(req: Request): Promise<Response | null> {
  if (!sameOrigin(req)) return say(403, "That request came from another site.");
  const user = await currentUser(req);
  const state = aiState(Boolean(user));
  if (state === "off") return say(503, "The built-in writer is not switched on here. Copy the prompt into any AI chat instead.");
  if (state === "sign-in") return say(401, "Sign in to use the built-in writer.");
  const who = user ? `u:${user.id}` : `v:${visitor(req)}`;
  if (!(await allow(`ai-min:${who}`, 6, 60))) return say(429, "That is a lot in one minute. Wait a moment and try again.", { "retry-after": "60" });
  if (!(await allow(`ai-day:${who}`, setting("AI_DAILY_PER_PERSON", 60), 86_400))) return say(429, "You have reached today's limit. It resets at midnight UTC.");
  const total = setting("AI_DAILY_TOTAL", 1000);
  // Accounts are free to open. New ones share half of the day between them, so a script that opens
  // hundreds cannot use up what regulars rely on.
  const isNew = !user || Date.now() - user.since < NEW_FOR;
  if (isNew && !(await allow("ai-day:new", Math.ceil(total / 2), 86_400))) return say(429, "The writer has had its fill of new accounts today. Try tomorrow, or copy the prompt into any AI chat.");
  // A last stop on the bill, however many people or addresses are asking.
  if (!(await allow("ai-day:all", total, 86_400))) return say(429, "The writer is resting for today. Copy the prompt into any AI chat instead.");
  return null;
}
