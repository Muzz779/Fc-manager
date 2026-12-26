"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useToast } from "@/components/ui";
import { useMe } from "@/lib/account";
import { useReady, useStore } from "@/lib/store";
import { startSync, useSync } from "@/lib/sync";

export function SyncStatus() {
  const ready = useReady();
  const me = useMe((s) => s.me);
  const { state, message, notice } = useSync();
  const toast = useToast();
  // Taken and cleared at once, so that it is said one time only.
  useEffect(() => { if (notice && useSync.getState().notice) { useSync.setState({ notice: undefined }); toast(notice); } }, [notice, toast]);
  useEffect(() => { if (ready) startSync(); }, [ready]);
  const mine = useStore((s) => s.account !== null);
  if (!me?.user && !(mine && state !== "signed-out")) {
    return (
      <p className="type-small text-soft">
        {mine ? "You were signed out. " : "Saved in this browser only. "}
        {(me?.cloud || mine) && <Link href="/app/settings#account" className="link">{mine ? "Sign in" : "Save to an account"}</Link>}
      </p>
    );
  }
  const text = LINE(state, message);
  return <p role="status" className={`type-small ${state === "error" ? "font-[650] text-bad" : "text-soft"}`}>{text}</p>;
}

/** Work that is not reaching the account is said at the top of the page, not only at the bottom. */
export function SyncProblem() {
  const mine = useStore((s) => s.account !== null);
  const { problem, message } = useSync();
  if (!mine || !problem) return null;
  return (
    <p className="field-wait no-print px-5 py-2.5 text-center font-[650]">
      {problem === "signed-out" ? <>You were signed out, so changes stay in this browser. <Link href="/app/settings#account" className="link">Sign in again</Link></> : LINE(problem, message)}
    </p>
  );
}

const LINE = (state: ReturnType<typeof useSync.getState>["state"], message?: string) => ({ idle: "Checking your account", saving: "Saving", saved: "Saved to your account", offline: "Offline. Saved here, will sync later", error: message ?? "Not synced yet", "signed-out": "Sign in to sync" })[state];
