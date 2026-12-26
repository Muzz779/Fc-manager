import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";

const LINKS = [["/how-it-decides", "How it decides"], ["/benchmarks", "Benchmarks"]];

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-ctl focus:bg-panel focus:px-4 focus:py-2">Skip to content</a>
      <header className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 sm:py-5">
        <Link href="/" aria-label="Thresh home"><Logo /></Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="hidden rounded-ctl px-2.5 py-2 font-[600] hover:underline sm:block">{label}</Link>
          ))}
          <ButtonLink href="/app" look="plain">Open the app</ButtonLink>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="mt-20 bg-panel">
        <div className="wrap flex flex-col justify-between gap-8 py-10 sm:flex-row">
          <div className="max-w-xs">
            <Logo />
            <p className="type-small mt-3 text-soft">Forecasts are ranges, not promises. You decide what to spend.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-1">
            {[...LINKS, ["/app", "Open the app"], ["/examples", "Try an example"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([href, label]) => (
              <Link key={href} href={href} className="py-1.5 hover:underline">{label}</Link>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
}
