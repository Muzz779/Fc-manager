import "server-only";

/** Accounts need a database and a signing secret. Without both, the app runs in the browser alone. */
export const cloudOn = () => Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
export const emailOn = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
/** On Vercel the gateway can sign in by itself, so AI_ENABLED=1 is enough there. */
export const aiOn = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.AI_ENABLED === "1" || process.env.AI_FAKE === "1");
/** A number from the settings. 0 counts as an answer. Empty or nonsense does not. */
export function setting(name: string, otherwise: number): number {
  const n = Number(process.env[name]?.trim() || NaN);
  return Number.isFinite(n) && n >= 0 ? n : otherwise;
}
export const guestAsked = () => process.env.ALLOW_GUEST_AI === "1";
/** An open AI endpoint is an open wallet, so visitors only get it in production when asked for by name. */
export const guestAi = () => process.env.NODE_ENV !== "production" || guestAsked();
