import Link from "next/link";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";

const LINKS = [["/how-it-decides", "How it decides"], ["/benchmarks", "Benchmarks"]];

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-panel focus:px-4 focus:py-2">Skip to content</a>
      <header className="field-dusk sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-[100rem] items-center justify-between gap-6 px-5 lg:px-6">
          <Link href="/" aria-label="Thresh home"><Logo /></Link>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            {LINKS.map(([href, label]) => (
              <Link key={href} href={href} className="hidden rounded-full px-4 py-2 font-[650] hover:text-title sm:block">{label}</Link>
            ))}
            <ButtonLink href="/app" small>Open the app</ButtonLink>
          </nav>
        </div>
      </header>
      <main id="main" className="rows">{children}</main>
      <footer className="full field-dusk overflow-clip pb-10 pt-14">
        <div className="flex flex-col justify-between gap-10 sm:flex-row">
          <p className="max-w-[26ch] text-[1.2rem] font-[650]">Forecasts are ranges, not promises. You decide what to spend.</p>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-14 gap-y-1 font-[600]">
            {[...LINKS, ["/app", "Open the app"], ["/examples", "Try an example"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([href, label]) => (
              <Link key={href} href={href} className="py-1.5 hover:text-title hover:underline">{label}</Link>
            ))}
          </nav>
        </div>
        <p aria-hidden className="mt-12 select-none text-[min(36vw,34.5rem)] font-[900] leading-[0.76] tracking-[-0.012em] text-title [font-stretch:75%]">Thresh</p>
      </footer>
    </>
  );
}
