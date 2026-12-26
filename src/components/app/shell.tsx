"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button, ButtonLink, Dialog, ToastHost, useToast } from "@/components/ui";
import { cx } from "@/lib/cx";
import { examples } from "@/lib/examples";
import { useReady, useStore } from "@/lib/store";
import { SyncProblem, SyncStatus } from "./sync";

const NAV = [
  { href: "/app", label: "Today", icon: "M3 9.5 10 3l7 6.5V17h-5v-4H8v4H3z" },
  { href: "/app/forecast", label: "Forecast", icon: "M3 17h14M5.5 14v-1M10 14V9M14.5 14V4" },
  { href: "/app/bets", label: "Bets", icon: "M4 4h12v12H4zM7 10l2 2.5L13.5 7.5" },
  { href: "/app/studio", label: "Studio", icon: "m4 16 1-4 8.5-8.5 3 3L8 15z" },
  { href: "/app/ask", label: "Ask", icon: "M3 4h14v10H9l-4 3v-3H3z" },
  { href: "/app/launch", label: "Launch plan", icon: "M4 5h12v12H4zM4 9h12M8 3v3M12 3v3" },
  { href: "/app/links", label: "Links", icon: "M8.5 11.5 11.5 8.5M7 9l-2.5 2.5a2.8 2.8 0 0 0 4 4L11 13M13 11l2.5-2.5a2.8 2.8 0 0 0-4-4L9 7" },
  { href: "/app/split", label: "Compare two", icon: "M10 3v14M3 6h4M3 10h4M3 14h4M13 6h4M13 10h4M13 14h4" },
  { href: "/app/report", label: "Report", icon: "M5 3h7l3 3v11H5zM8 9h4M8 12h4" },
  { href: "/app/numbers", label: "Your numbers", icon: "M7 3 5 17M15 3l-2 14M3 7.5h14M3 12.5h14" },
  { href: "/app/settings", label: "Settings", icon: "M4 6h7M15 6h1M4 14h1M9 14h7M13 4v4M7 12v4" },
];
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 20 20" aria-hidden className="size-5 shrink-0 fill-none stroke-current stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const isOn = (path: string, href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

function Switcher() {
  const { workspaces, activeId, open } = useStore();
  const router = useRouter();
  const list = Object.values(workspaces).sort((a, b) => a.createdAt - b.createdAt);
  return (
    <div className="relative">
      <label htmlFor="workspace" className="sr-only">Business or game</label>
      <select
        id="workspace" value={activeId ?? ""}
        className="w-full appearance-none truncate rounded-full border-2 border-edge bg-page py-1.5 pl-4 pr-9 font-[700] hover:border-ink"
        onChange={(e) => {
          if (e.target.value === "+") return router.push("/app/setup");
          open(e.target.value);
          router.push("/app");
        }}
      >
        {list.map((w) => <option key={w.id} value={w.id}>{w.name || "Unnamed"}{w.example ? " (example)" : ""}</option>)}
        <option value="+">Add another business or game</option>
      </select>
      <svg aria-hidden viewBox="0 0 12 8" className="pointer-events-none absolute right-4 top-1/2 w-3 -translate-y-1/2 fill-none stroke-ink stroke-2"><path d="m1 1.5 5 5 5-5" /></svg>
    </div>
  );
}

function Welcome() {
  const add = useStore((s) => s.add);
  return (
    <>
      <header className="full field-go relative overflow-hidden pb-14 pt-12 sm:pb-24 sm:pt-20">
        <div className="relative z-10">
          <h1 className="type-poster max-w-[13ch]">Nothing here yet, which is a good place to start</h1>
          <p className="measure mt-6 text-[1.2rem]">Set up your own business in about three minutes. Or open an example, poke at it, and come back when you have a feel for it.</p>
          <div className="mt-8"><ButtonLink href="/app/setup">Set up my business</ButtonLink></div>
        </div>
      </header>
      <h2 className="type-title mt-12">Examples</h2>
      <ul className="mt-5 border-t-2 border-ink">
        {examples().map((w) => (
          <li key={w.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-5">
            <div className="min-w-0 flex-1 basis-64"><p className="type-head">{w.name}</p><p className="mt-1 text-soft">{w.offer}</p></div>
            <Button look="plain" onClick={() => add(w)}>Open</Button>
          </li>
        ))}
      </ul>
      <p className="mt-7 text-soft">Have a backup file, or an account? <Link className="link" href="/app/settings">Go to settings</Link>.</p>
    </>
  );
}

const Loading = () => (
  <div aria-busy className="full field-wait min-h-dvh py-14">
    <span className="sr-only">Loading your numbers</span>
    <div className="animate-pulse space-y-5"><div className="h-20 w-2/3 bg-inset" /><div className="h-20 w-1/2 bg-inset" /><div className="h-6 w-1/3 bg-inset" /></div>
  </div>
);

/** The bar along the top. The filled pill slides to wherever you are. */
function TopNav({ path }: { path: string }) {
  const nav = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const on = nav.current?.querySelector<HTMLElement>("[aria-current]");
      setPill(on && on.offsetWidth ? { x: on.offsetLeft, w: on.offsetWidth } : null);
    };
    place();
    const o = new ResizeObserver(place);
    if (nav.current) o.observe(nav.current);
    return () => o.disconnect();
  }, [path]);
  return (
    <nav ref={nav} aria-label="App" className="relative hidden items-center min-[88rem]:flex">
      {pill && <span aria-hidden className="absolute inset-y-0 left-0 rounded-full bg-act transition-[transform,width] duration-500 ease-spring" style={{ width: pill.w, transform: `translateX(${pill.x}px)` }} />}
      {NAV.map((n) => {
        const on = isOn(path, n.href);
        return (
          <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
            className={cx("relative whitespace-nowrap rounded-full px-[0.6rem] py-2 text-[0.95rem] font-[650] transition-colors 2xl:px-3.5 2xl:text-base", on ? "text-on-act" : "hover:text-title")}>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const ready = useReady();
  const has = useStore((s) => !!s.activeId && !!s.workspaces[s.activeId]);
  const example = useStore((s) => (s.activeId ? s.workspaces[s.activeId]?.example : false));
  const saveFailed = useStore((s) => s.saveFailed);
  const [more, setMore] = useState(false);
  const router = useRouter();
  // Fetched ahead, so that a connection lost halfway does not lock the other screens.
  useEffect(() => {
    if (!ready) return;
    // Never at the cost of the screen somebody is waiting for.
    const t = setTimeout(() => { for (const n of NAV) router.prefetch(n.href); }, 4000);
    return () => clearTimeout(t);
  }, [ready, router]);
  const free = path.startsWith("/app/setup") || path.startsWith("/app/settings");
  const [narrow, tools] = [NAV.slice(0, 5), NAV.slice(5)];

  return (
    <ToastHost>
      <Refusals />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-panel focus:px-4 focus:py-2">Skip to content</a>
      <header className="field-dusk no-print sticky top-0 z-40 max-lg:static">
        <div className="mx-auto flex min-h-16 max-w-[100rem] items-center justify-between gap-5 px-5 py-2.5 lg:px-6">
          <Link href="/" aria-label="Thresh home" className="shrink-0"><Logo /></Link>
          {ready && has && (
            <>
              <TopNav path={path} />
              <nav aria-label="App" className="hidden items-center gap-1 lg:flex min-[88rem]:hidden">
                {narrow.map((n) => <Link key={n.href} href={n.href} aria-current={isOn(path, n.href) ? "page" : undefined} className={cx("rounded-full px-4 py-2 font-[650]", isOn(path, n.href) ? "bg-act text-on-act" : "hover:text-title")}>{n.label}</Link>)}
                <button type="button" onClick={() => setMore(true)} className={cx("rounded-full px-4 py-2 font-[650]", tools.some((n) => isOn(path, n.href)) ? "bg-act text-on-act" : "hover:text-title")}>More tools</button>
              </nav>
              <div className="w-56 min-w-0 max-lg:w-[min(13rem,50vw)] min-[88rem]:w-44 min-[100rem]:w-60"><Switcher /></div>
            </>
          )}
        </div>
      </header>
      {ready && saveFailed && (
        <aside role="alert" aria-label="Saving problem" className="field-stop no-print sticky top-0 z-30 px-5 py-3 text-center lg:top-16"><p><strong>This browser is not saving your work.</strong> It may be full or in private mode. Go to <Link href="/app/settings" className="underline">settings</Link> and download a backup before you close this tab.</p></aside>
      )}
      <SyncProblem />
      <main id="main" className="rows pb-32 lg:pb-24 print:block print:p-0">
        {!ready ? <Loading /> : has || free ? children : <Welcome />}
      </main>
      <footer className="no-print border-t border-line max-lg:pb-24">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-5">
          <SyncStatus />
          {ready && example && !free && <p className="type-small text-soft">This is a made-up example. Change anything you like. <Link href="/app/setup" className="link font-[650]">Set up your own</Link></p>}
        </div>
      </footer>

      {ready && has && (
        <nav aria-label="App" className="field-dusk no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 pb-[env(safe-area-inset-bottom)] lg:hidden">
          {NAV.slice(0, 4).map((n) => {
            const on = isOn(path, n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className="flex flex-col items-center gap-1 pb-2 pt-2.5 text-[0.8rem] font-[650]">
                <span className={cx("grid h-7 w-14 place-items-center rounded-full transition-colors duration-200", on && "bg-act text-on-act")}><Icon d={n.icon} /></span>{n.label}
              </Link>
            );
          })}
          <button type="button" onClick={() => setMore(true)} className="flex flex-col items-center gap-1 pb-2 pt-2.5 text-[0.8rem] font-[650]">
            <span className="grid h-7 w-14 place-items-center"><Icon d="M4 6h12M4 10h12M4 14h12" /></span>More
          </button>
        </nav>
      )}
      <Dialog open={more} onClose={() => setMore(false)} title="More">
        <nav aria-label="More tools" className="border-t-2 border-ink">
          {NAV.slice(4).map((n) => (
            <Link key={n.href} href={n.href} aria-current={isOn(path, n.href) ? "page" : undefined} onClick={() => setMore(false)}
              className={cx("flex items-center gap-4 border-b border-line px-2 py-3.5 text-[1.1rem] font-[700]", isOn(path, n.href) ? "bg-ink text-page" : "hover:bg-inset")}>
              <Icon d={n.icon} />{n.label}
            </Link>
          ))}
        </nav>
      </Dialog>
    </ToastHost>
  );
}
/** A change that cannot be stored is turned away. Say so, or it looks saved. */
function Refusals() {
  const refusals = useStore((s) => s.refusals);
  const toast = useToast();
  useEffect(() => { if (refusals) toast("That change was not saved. Something in it is too long or too large."); }, [refusals, toast]);
  return null;
}
