"use client";
import { useState } from "react";
import { Button, Choice, Dialog, Field, Input, Note, useToast } from "@/components/ui";
import { authClient, authMessage, refreshMe, useMe } from "@/lib/account";
import { useStore } from "@/lib/store";
import { syncNow, unsaved, useSync } from "@/lib/sync";

export function Account() {
  const { me, failed } = useMe();
  return (
    <section id="account" aria-labelledby="s-acc" className="panel p-5 sm:p-8">
      <h2 id="s-acc" className="type-head">Account</h2>
      {!me ? <p className="mt-1 text-soft">{failed ? "Could not reach the server. Your work is still saved in this browser." : "Checking…"}</p>
        : !me.cloud ? <p className="measure mt-1 text-soft">This copy of Thresh runs without accounts. Everything you enter stays in this browser and is never sent anywhere, unless you use the built-in writer.</p>
          : me.down ? <Note kind="warn" className="mt-3">Accounts are not answering right now. Your work is still saved in this browser and will sync later.</Note>
            : me.user ? <SignedIn email={me.user.email} /> : <SignIn canReset={me.reset} />}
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
  const toast = useToast();
  async function submit() {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("That does not look like an email address.");
    if (mode === "up" && password.length < 10) return setError("Use at least 10 characters for the password.");
    setBusy(true);
    try {
      const c = authClient();
      const e = email.trim();
      const { error: bad } = mode === "forgot" ? await c.requestPasswordReset({ email: e, redirectTo: "/reset" })
        : mode === "up" ? await c.signUp.email({ email: e, password, name: e.split("@")[0] }) : await c.signIn.email({ email: e, password });
      if (bad) return setError(authMessage(bad));
      if (mode === "forgot") return setSent(true);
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
      <p className="text-soft">Optional. It keeps your work safe and in step across devices. What is in this browser now goes with you.</p>
      {mode !== "forgot" && <Choice className="mt-5" hideLegend legend="New or existing account" value={mode} onChange={(v) => { setMode(v); setError(null); }} options={[{ id: "up", label: "Create account" }, { id: "in", label: "Sign in" }]} />}
      <div className="mt-5 grid gap-5">
        <Field label="Email">{(p) => <Input {...p} type="email" autoComplete="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        {mode !== "forgot" && (
          <Field label="Password" help={mode === "up" ? (canReset ? "At least 10 characters." : "At least 10 characters. It cannot be reset here yet, so save it in your password manager.") : undefined}>
            {(p) => <Input {...p} type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
        )}
      </div>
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
  const [asking, setAsking] = useState<"out" | "delete" | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function out(force: boolean) {
    setBusy(true);
    try {
      if (!force) { await syncNow(); if (unsaved()) return setAsking("out"); }
      const { error: bad } = await authClient().signOut();
      if (bad) return toast("Could not sign out. Check your connection.");
      // The next person at this computer should not see it.
      useStore.getState().clearAccount();
      useSync.setState({ state: "idle" });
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
        <Button look="danger" onClick={() => { setPassword(""); setError(null); setAsking("delete"); }}>Delete my account</Button>
      </div>
      <p className="type-small mt-3 text-soft">Signing out removes your synced businesses from this browser. They stay on your account.</p>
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
            const { error: bad } = await authClient().deleteUser({ password });
            if (bad) return setError(authMessage(bad));
            useStore.getState().clearAccount();
            useSync.setState({ state: "idle" });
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
