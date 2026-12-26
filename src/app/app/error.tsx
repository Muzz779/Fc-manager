"use client";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui";
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="panel p-6 sm:p-8" role="alert">
      <h1 className="type-title">This screen broke</h1>
      <p className="measure mt-3 text-soft">Your saved work has not been touched. Try the screen again. If it keeps happening, download a backup in Settings before you do anything else.</p>
      <div className="mt-6 flex flex-wrap gap-3"><Button onClick={reset}>Try again</Button><ButtonLink look="plain" href="/app/settings">Go to Settings</ButtonLink></div>
    </div>
  );
}
