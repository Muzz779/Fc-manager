"use client";
import type { createAuthClient } from "better-auth/client";
import { create } from "zustand";

export interface Me { cloud: boolean; reset: boolean; down: boolean; ai: "on" | "off" | "sign-in"; user: { id: string; email: string } | null; home: string | null }
interface MeState { me: Me | null; failed: boolean }
/** What this site can do and who is signed in. Null until the first answer. */
export const useMe = create<MeState>(() => ({ me: null, failed: false }));

let asking: Promise<Me | null> | null = null;
export function refreshMe(): Promise<Me | null> {
  return (asking ??= fetch("/api/me", { cache: "no-store" })
    .then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const me = (await r.json()) as Me;
      useMe.setState({ me, failed: false });
      return me;
    })
    .catch(() => { useMe.setState({ failed: true }); return null; })
    .finally(() => { asking = null; }));
}

let client: ReturnType<typeof createAuthClient> | undefined;
/** Fetched the first time somebody signs in or out, so that everybody else does not wait for it. */
export const authClient = async () => (client ??= (await import("better-auth/client")).createAuthClient({ baseURL: window.location.origin }));

/** Better Auth's own wording is written for developers. */
export function authMessage(e: { code?: string; status?: number; message?: string } | null | undefined): string {
  switch (e?.code) {
    case "INVALID_EMAIL_OR_PASSWORD": return "That email and password do not match. Check both and try again.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL": return "There is already an account with that email. Sign in instead.";
    case "INVALID_EMAIL": return "That does not look like an email address.";
    case "PASSWORD_TOO_SHORT": return "Use at least 10 characters.";
    case "PASSWORD_TOO_LONG": return "Use 128 characters or fewer.";
    case "INVALID_PASSWORD": return "That password is not right.";
    case "INVALID_ORIGIN":
    case "MISSING_OR_NULL_ORIGIN": return "Accounts only work at this site's main address. Open it there and try again.";
    case "INVALID_TOKEN": return "This link has expired or was already used. Ask for a new one.";
  }
  if (e?.status === 429) return "Too many tries. Wait a few minutes, then try again.";
  return "That did not work, and it is probably on our side. Try again in a minute.";
}
