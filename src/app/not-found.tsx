import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";
export const metadata: Metadata = { title: "Page not found" };
export default function NotFound() {
  return (
    <main className="wrap flex min-h-dvh flex-col items-start justify-center gap-6 py-16">
      <Logo />
      <h1 className="type-title">There is nothing at this address</h1>
      <p className="measure text-soft">The link may be old, or mistyped. Your saved work is not affected.</p>
      <div className="flex flex-wrap gap-3"><ButtonLink href="/app">Open the app</ButtonLink><ButtonLink href="/" look="plain">Go to the home page</ButtonLink></div>
    </main>
  );
}
