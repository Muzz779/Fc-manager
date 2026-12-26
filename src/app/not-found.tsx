import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";
export const metadata: Metadata = { title: "Page not found" };
export default function NotFound() {
  return (
    <main className="field-stop relative flex min-h-dvh flex-col justify-between gap-10 overflow-clip px-5 pb-10 pt-5 lg:px-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- already the right size, and the picture is decoration */}
      <img src="/grain/lost.webp" alt="" loading="lazy" width={1100} height={1100} className="pointer-events-none absolute -right-[14vmin] max-sm:top-[4rem] sm:-bottom-[12vmin] w-[92vmin] sm:-right-[4vmin]" />
      <Link href="/" aria-label="Thresh home" className="relative w-fit"><Logo /></Link>
      <div className="relative">
        <h1 className="type-hero max-w-[9ch]">Only a husk here</h1>
        <p className="mt-6 max-w-[34ch] text-[1.2rem] font-[550]">There is nothing at this address. The link may be old, or mistyped. Your saved work is not affected.</p>
        <div className="mt-7 flex flex-wrap gap-3"><ButtonLink href="/app">Open the app</ButtonLink><ButtonLink href="/" look="plain">Go to the home page</ButtonLink></div>
      </div>
    </main>
  );
}
