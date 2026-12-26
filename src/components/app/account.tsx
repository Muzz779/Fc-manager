"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Choice, Dialog, Field, Input, Note, useToast } from "@/components/ui";
import { authClient, authMessage, refreshMe, useMe } from "@/lib/account";
import { shortDate } from "@/lib/format";
import { useStore } from "@/lib/store";
import { syncNow, unsaved, useSync } from "@/lib/sync";
import { today as localDay } from "@/lib/workspace";

export function Account() {
  const { me, failed } = useMe();
  return (
    <section id="account" aria-labelledby="s-acc" className="ledger">
      <h2 id="s-acc" className="type-title mb-3">Account</h2>
      {!me ? <p className="mt-1 text-soft">{failed ? "Could not reach the server. Your work is still saved in this browser." : "Checking…"}</p>
        : !me.cloud ? <p className="measure mt-1 text-soft">This copy of Thresh runs without accounts. Everything you enter stays in this browser and is never sent anywhere, unless you use the built-in writer.</p>
          : me.down ? <Note kind="warn" className="mt-3">Accounts are not answering right now. Your work is still saved in this browser and will sync later.</Note>
            : me.user ? <SignedIn email={me.user.email} />
              : me.home && me.home !== window.location.origin ? <p className="measure mt-1 text-soft">Accounts work at this site&apos;s main address. <a className="link" href={`${me.home}/app/settings#account`}>Open it there</a> to sign in. What you have here can go with you as a backup.</p>
                : <SignIn canReset={me.reset} />}
    </section>
  );
}

function SignIn({ canReset }: { canReset: boolean }) {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [bring, setBring] = useState(false);
  // Signed out without meaning to: what is on the screen still belongs to that account.
  const others = useStore((s) => !!s.account && Object.values(s.workspaces).some((w) => !w.example));
  const toast = useToast();
  async function submit() {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("That does not look like an email address.");
    if (mode === "up" && password.length < 10) return setError("Use at least 10 characters for the password.");
    setBusy(true);
    try {
      const c = await authClient();
      const e = email.trim();
      const { error: bad } = mode === "forgot" ? await c.requestPasswordReset({ email: e, redirectTo: "/reset" })
        : mode === "up" ? await c.signUp.email({ email: e, password, name: e.split("@")[0] }) : await c.signIn.email({ email: e, password });
      if (bad) return setError(authMessage(bad));
      if (mode === "forgot") return setSent(true);
      if (mode === "up" && bring) useStore.getState().detach();
      const me = await refreshMe();
      if (!me?.user) return setError("You are signed in, but this browser refused the cookie. Allow cookies for this site and try again.");
      await syncNow();
      toast(mode === "up" ? "Account created" : "Signed in");
    } catch {
      setError("No connection. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  }
  if (sent) return <p className="measure mt-2">If that address has an account, a reset link is on its way. It works for one hour.</p>;
  return (
    <form noValidate className="mt-2 max-w-md" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <p className="text-soft">Optional. It keeps your work safe and in step across devices. {others ? "What is on this screen belongs to the account that was signed in here. Sign in to it again and it carries on. Any other account starts without it." : "What is in this browser now goes with you."}</p>
      {mode !== "forgot" && <Choice className="mt-5" hideLegend legend="New or existing account" value={mode} onChange={(v) => { setMode(v); setError(null); }} options={[{ id: "up", label: "Create account" }, { id: "in", label: "Sign in" }]} />}
      <div className="mt-5 grid gap-5">
        <Field label="Email">{(p) => <Input {...p} type="email" autoComplete="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        {mode !== "forgot" && (
          <Field label="Password" help={mode === "up" ? (canReset ? "At least 10 characters." : "At least 10 characters. It cannot be reset here yet, so save it in your password manager.") : undefined}>
            {(p) => <Input {...p} type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
        )}
        {mode === "up" && others && (
          <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--act)]" checked={bring} onChange={(e) => setBring(e.target.checked)} /><span>Copy the businesses on this screen into the new account. Only do this if they are yours.</span></label>
        )}
      </div>
      {mode === "up" && <p className="type-small mt-4 text-soft">We store your email address and the businesses you make here, to keep your devices in step. Read the <Link href="/privacy" className="link">privacy page</Link> and the <Link href="/terms" className="link">terms</Link>. Under 18? Ask a parent or guardian first.</p>}
      {error && <p role="alert" className="mt-4 font-[600] text-bad">{error}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>{busy ? "One moment" : { up: "Create account", in: "Sign in", forgot: "Send the link" }[mode]}</Button>
        {mode === "in" && canReset && <Button look="quiet" onClick={() => { setMode("forgot"); setError(null); }}>Forgot password</Button>}
        {mode === "forgot" && <Button look="quiet" onClick={() => setMode("in")}>Back to sign in</Button>}
      </div>
    </form>
  );
}

function SignedIn({ email }: { email: string }) {
  const { state, message } = useSync();
  const [asking, setAsking] = useState<"out" | "delete" | "password" | null>(null);
  const [password, setPassword] = useState("");
  const [next, setNext] = useState("");
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function out(force: boolean) {
    setBusy(true);
    try {
      if (!force) { await syncNow(); if (unsaved()) return setAsking("out"); }
      const { error: bad } = await (await authClient()).signOut();
      if (bad) return toast("Could not sign out. Check your connection.");
      // The next person at this computer should not see it.
      useStore.getState().leaveAccount();
      useSync.setState({ state: "idle", problem: undefined, message: undefined });
      setAsking(null);
      await refreshMe();
      toast("Signed out");
    } catch {
      toast("Could not sign out. Check your connection.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-1">
      <p>Signed in as <strong className="break-all">{email}</strong>. <span className="text-soft">{state === "saved" ? "Everything is saved." : state === "error" ? message : state === "offline" ? "You are offline." : ""}</span></p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button look="plain" disabled={busy} onClick={() => void out(false)}>Sign out</Button>
        <Button look="plain" onClick={() => { setPassword(""); setNext(""); setError(null); setAsking("password"); }}>Change password</Button>
        <Button look="danger" onClick={() => { setPassword(""); setError(null); setAsking("delete"); }}>Delete my account</Button>
      </div>
      <p className="type-small mt-3 text-soft">Signing out removes your synced businesses from this browser. They stay on your account.</p>
      <Devices key={round} />
      <Dialog open={asking === "password"} onClose={() => setAsking(null)} title="Change your password">
        <form noValidate onSubmit={async (e) => {
          e.preventDefault();
          if (next.length < 10) return setError("Use at least 10 characters for the new password.");
          setBusy(true);
          setError(null);
          try {
            const { error: bad } = await (await authClient()).changePassword({ currentPassword: password, newPassword: next, revokeOtherSessions: true });
            if (bad) return setError(authMessage(bad));
            setAsking(null);
            setRound((r) => r + 1);
            toast("Password changed. Other devices are signed out.");
          } catch {
            setError("No connection. Your password has not changed.");
          } finally {
            setBusy(false);
          }
        }}>
          <div className="grid gap-5">
            <Field label="Current password">{(p) => <Input {...p} type="password" autoComplete="current-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
            <Field label="New password" help="At least 10 characters. Every other device is signed out.">{(p) => <Input {...p} type="password" autoComplete="new-password" maxLength={128} value={next} onChange={(e) => setNext(e.target.value)} />}</Field>
          </div>
          {error && <p role="alert" className="mt-3 font-[600] text-bad">{error}</p>}
          <Button type="submit" className="mt-6" disabled={busy || !password || !next}>Change password</Button>
        </form>
      </Dialog>
      <Dialog open={asking === "out"} onClose={() => setAsking(null)} title="Some changes are not saved yet">
        <p>The latest changes have not reached your account. Signing out now would lose them.</p>
        <div className="mt-6 flex flex-wrap gap-3"><Button onClick={() => { setAsking(null); void out(false); }}>Try again</Button><Button look="danger" onClick={() => void out(true)}>Sign out and lose them</Button></div>
      </Dialog>
      <Dialog open={asking === "delete"} onClose={() => setAsking(null)} title="Delete your account?">
        <form noValidate onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            const { error: bad } = await (await authClient()).deleteUser({ password });
            if (bad) return setError(authMessage(bad));
            useStore.getState().leaveAccount();
            useSync.setState({ state: "idle", problem: undefined, message: undefined });
            setAsking(null);
            await refreshMe();
            toast("Account deleted");
          } catch {
            setError("No connection. Nothing was deleted.");
          } finally {
            setBusy(false);
          }
        }}>
          <p className="mb-5">Your account and every business saved to it are deleted for good. Download a backup first if you might want them.</p>
          <Field label="Your password">{(p) => <Input {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          {error && <p role="alert" className="mt-3 font-[600] text-bad">{error}</p>}
          <div className="mt-6 flex flex-wrap gap-3"><Button type="submit" look="danger" disabled={busy || !password}>Delete everything</Button><Button look="plain" onClick={() => setAsking(null)}>Keep my account</Button></div>
        </form>
      </Dialog>
    </div>
  );
}

interface Device { id: string; name: string; seen: string }
const nameOf = (agent = "") => {
  const browser = [["Edg", "Edge"], ["OPR", "Opera"], ["Firefox", "Firefox"], ["Chrome", "Chrome"], ["CriOS", "Chrome"], ["Safari", "Safari"]].find(([k]) => agent.includes(k))?.[1] ?? "A browser";
  const on = [["iPhone", "iPhone"], ["iPad", "iPad"], ["Android", "Android"], ["Windows", "Windows"], ["Mac OS", "Mac"], ["Linux", "Linux"]].find(([k]) => agent.includes(k))?.[1];
  return on ? `${browser} on ${on}` : browser;
};

/** Everywhere this account is signed in, and a way to end the rest. */
function Devices() {
  const [list, setList] = useState<Device[] | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => {
    let live = true;
    void authClient().then((c) => c.listSessions()).then(({ data }) => {
      if (live && data) setList(data.map((s) => ({ id: s.id, name: nameOf(s.userAgent ?? ""), seen: localDay(new Date(s.updatedAt)) })));
    }).catch(() => { /* Only a convenience. The rest of the page still works. */ });
    return () => { live = false; };
  }, []);
  if (!list?.length) return null;
  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="type-sub">Signed in on {list.length === 1 ? "this device only" : `${list.length} devices`}</h3>
      {list.length > 1 && (
        <>
          <ul className="type-small mt-2 space-y-1 text-soft">{list.map((d) => <li key={d.id}>{d.name}, last used {shortDate(d.seen, true)}</li>)}</ul>
          <Button look="plain" small className="mt-3" disabled={busy} onClick={async () => {
            setBusy(true);
            try {
              const { error } = await (await authClient()).revokeOtherSessions();
              if (error) return toast(authMessage(error));
              setList((x) => x && x.slice(0, 1));
              toast("Every other device is signed out");
            } catch {
              toast("No connection. Nothing has changed.");
            } finally {
              setBusy(false);
            }
          }}>Sign out everywhere else</Button>
        </>
      )}
    </div>
  );
}
