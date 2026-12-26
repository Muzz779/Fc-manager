import type { BetterAuthOptions } from "better-auth";
import type { Pool } from "pg";

const seconds = { minute: 60, hour: 3600, day: 86_400 };

/** Names of the counters kept for one account. See limit.ts. */
export const countersOf = (id: string) => [`sync:${id}`, `ai-min:u:${id}`, `ai-day:u:${id}`];

export const authOptions = (pool: Pool, origin: string, sendReset?: (to: string, url: string) => Promise<void>) =>
  ({
    appName: "Thresh",
    database: pool,
    baseURL: origin,
    // A preview on Vercel has its own address.
    trustedOrigins: [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].filter(Boolean).map((host) => `https://${host}`),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: seconds.hour,
      ...(sendReset && { sendResetPassword: ({ user, url }) => sendReset(user.email, url) }),
    },
    user: {
      deleteUser: {
        enabled: true,
        // Everything else goes with the account by itself. The counters are only linked by name.
        afterDelete: async ({ id }) => { await pool.query("delete from usage_count where bucket = any($1)", [countersOf(id)]); },
      },
    },
    // freshAge 0 lets people see their devices at any time. Deleting the account asks for the password instead: see the route.
    session: { expiresIn: 30 * seconds.day, updateAge: seconds.day, freshAge: 0 },
    rateLimit: {
      enabled: process.env.DISABLE_RATE_LIMIT_FOR_TESTS !== "1",
      storage: "database",
      window: seconds.minute,
      max: 60,
      customRules: {
        "/sign-in/email": { window: 15 * seconds.minute, max: 10 },
        "/sign-up/email": { window: seconds.hour, max: 10 },
        "/request-password-reset": { window: seconds.hour, max: 5 },
        "/reset-password": { window: 15 * seconds.minute, max: 10 },
        "/change-password": { window: 15 * seconds.minute, max: 10 },
        "/delete-user": { window: 15 * seconds.minute, max: 10 },
      },
    },
    telemetry: { enabled: false },
  }) satisfies BetterAuthOptions;
