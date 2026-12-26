"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink, Field, Input, Note } from "@/components/ui";
import { authClient, authMessage } from "@/lib/account";

export function Reset() {
  const params = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<"form" | "busy" | "done">("form");
  if (state === "done") return <div className="mt-4"><p className="mb-6">Your password is changed, and every other device has been signed out.</p><ButtonLink href="/app/settings#account">Sign in</ButtonLink></div>;
  if (!token || params.get("error")) return <div className="mt-4"><Note kind="bad" className="mb-6">This link has expired or was already used.</Note><ButtonLink href="/app/settings#account">Ask for a new one</ButtonLink></div>;
  return (
    <form noValidate className="panel mt-6 p-6" onSubmit={async (e) => {
      e.preventDefault();
      if (password.length < 10) return setError("Use at least 10 characters.");
      setState("busy");
      setError(null);
      try {
        const { error: bad } = await authClient().resetPassword({ newPassword: password, token });
        if (bad) { setError(authMessage(bad)); return setState("form"); }
        setState("done");
      } catch {
        setError("No connection. Try again.");
        setState("form");
      }
    }}>
      <Field label="New password" help="At least 10 characters." error={error}>{(p) => <Input {...p} type="password" autoComplete="new-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
      <Button type="submit" className="mt-5" disabled={state === "busy"}>Change password</Button>
    </form>
  );
}
