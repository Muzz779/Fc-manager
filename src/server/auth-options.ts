import type { BetterAuthOptions } from "better-auth";
import type { Pool } from "pg";

const seconds = { minute: 60, hour: 3600, day: 86_400 };

export const authOptions = (pool: Pool, origin: string, sendReset?: (to: string, url: string) => Promise<void>) =>
  ({
    appName: "Thresh",
    database: pool,
    baseURL: origin,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: seconds.hour,
      ...(sendReset && { sendResetPassword: ({ user, url }) => sendReset(user.email, url) }),
    },
    user: { deleteUser: { enabled: true } },
    session: { expiresIn: 30 * seconds.day, updateAge: seconds.day },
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
        "/delete-user": { window: 15 * seconds.minute, max: 10 },
      },
    },
    telemetry: { enabled: false },
  }) satisfies BetterAuthOptions;
