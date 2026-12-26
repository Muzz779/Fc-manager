"use client";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui";
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="full field-stop py-14 sm:py-20" role="alert"><div>
      <h1 className="type-poster">This screen broke</h1>
      <p className="measure mt-3 text-[1.15rem]">Your saved work has not been touched. Try the screen again. If it keeps happening, download a backup in Settings before you do anything else.</p>
      <div className="mt-6 flex flex-wrap gap-3"><Button onClick={reset}>Try again</Button><ButtonLink look="plain" href="/app/settings">Go to Settings</ButtonLink></div>
    </div></div>
  );
}
