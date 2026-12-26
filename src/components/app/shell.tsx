"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button, ButtonLink, Dialog, Note, ToastHost, useToast } from "@/components/ui";
import { cx } from "@/lib/cx";
import { MODELS } from "@/lib/engine/models";
import { examples } from "@/lib/examples";
import { useReady, useStore } from "@/lib/store";
import { SyncStatus } from "./sync";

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

function Switcher({ onPick }: { onPick?: () => void }) {
  const { workspaces, activeId, open } = useStore();
  const router = useRouter();
  const list = Object.values(workspaces).sort((a, b) => a.createdAt - b.createdAt);
  const active = activeId ? workspaces[activeId] : undefined;
  return (
    <div className="relative">
      <label htmlFor="workspace" className="sr-only">Business or game</label>
      <select
        id="workspace" value={activeId ?? ""}
        className="w-full appearance-none truncate rounded-ctl border border-line bg-inset py-2 pl-3 pr-8 font-[680] hover:border-edge"
        onChange={(e) => {
          onPick?.();
          if (e.target.value === "+") return router.push("/app/setup");
          open(e.target.value);
          router.push("/app");
        }}
      >
        {list.map((w) => <option key={w.id} value={w.id}>{w.name || "Unnamed"}{w.example ? " (example)" : ""}</option>)}
        <option value="+">Add another business or game</option>
      </select>
      <svg aria-hidden viewBox="0 0 12 8" className="pointer-events-none absolute right-3 top-[1.1rem] w-3 fill-none stroke-soft stroke-2"><path d="m1 1.5 5 5 5-5" /></svg>
      {active && <p className="type-small mt-1.5 px-1 text-soft">{MODELS[active.model].name}</p>}
    </div>
  );
}

function Welcome() {
  const add = useStore((s) => s.add);
  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-14">
      <h1 className="type-title">Nothing here yet, which is a good place to start</h1>
      <p className="measure mt-3 text-[1.0625rem] text-soft">Set up your own business in about three minutes. Or open an example, poke at it, and come back when you have a feel for it.</p>
      <div className="mt-6"><ButtonLink href="/app/setup">Set up my business</ButtonLink></div>
      <h2 className="type-head mt-12">Examples</h2>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {examples().map((w) => (
          <li key={w.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0 flex-1 basis-64"><p className="type-sub">{w.name}</p><p className="text-soft">{w.offer}</p></div>
            <Button look="plain" onClick={() => add(w)}>Open</Button>
          </li>
        ))}
      </ul>
      <p className="type-small mt-6 text-soft">Have a backup file, or an account? <Link className="link" href="/app/settings">Go to settings</Link>.</p>
    </div>
  );
}

const Loading = () => (
  <div aria-busy className="animate-pulse space-y-4">
    <span className="sr-only">Loading your numbers</span>
    <div className="h-10 w-2/3 rounded-ctl bg-panel" /><div className="h-5 w-1/2 rounded-ctl bg-panel" /><div className="panel mt-8 h-72" />
  </div>
);

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const ready = useReady();
  const has = useStore((s) => !!s.activeId && !!s.workspaces[s.activeId]);
  const example = useStore((s) => (s.activeId ? s.workspaces[s.activeId]?.example : false));
  const saveFailed = useStore((s) => s.saveFailed);
  const [more, setMore] = useState(false);
  const free = path.startsWith("/app/setup") || path.startsWith("/app/settings");

  const item = (n: (typeof NAV)[number], block = true) => {
    const on = isOn(path, n.href);
    return (
      <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} onClick={() => setMore(false)}
        className={cx("flex items-center gap-3 rounded-ctl px-3 font-[620]", block ? "py-2" : "py-3", on ? "bg-ink text-panel" : "text-ink hover:bg-inset")}>
        <Icon d={n.icon} />{n.label}
      </Link>
    );
  };

  return (
    <ToastHost>
      <Refusals />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-ctl focus:bg-panel focus:px-4 focus:py-2">Skip to content</a>
      <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15.5rem_1fr]">
        <aside className="no-print hidden bg-panel lg:block">
          <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-4 py-5">
            <Link href="/" aria-label="Thresh home" className="mb-5 px-1"><Logo /></Link>
            {ready && has && (
              <>
                <Switcher />
                <nav aria-label="App" className="mt-5 space-y-0.5">{NAV.slice(0, 5).map((n) => item(n))}</nav>
                <hr className="my-3 border-line" />
                <nav aria-label="Tools" className="space-y-0.5">{NAV.slice(5).map((n) => item(n))}</nav>
              </>
            )}
            <div className="mt-auto pt-6"><SyncStatus /></div>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="no-print flex items-center justify-between gap-4 bg-panel px-4 py-3 lg:hidden">
            <Link href="/" aria-label="Thresh home"><Logo /></Link>
            {ready && has && <p className="truncate font-[650]"><ActiveName /></p>}
          </header>
          {ready && saveFailed && (
            <aside aria-label="Saving problem" className="px-4 pt-4 sm:px-8"><Note kind="bad"><strong>This browser is not saving your work.</strong> It may be full or in private mode. Go to <Link href="/app/settings" className="underline">settings</Link> and download a backup before you close this tab.</Note></aside>
          )}
          {ready && example && !free && (
            <aside aria-label="Example" className="no-print border-b border-line bg-warn-bg px-4 py-2 text-warn sm:px-8">
              <p className="type-small">This is a made-up example. Change anything you like. <Link href="/app/setup" className="font-[650] underline underline-offset-2">Set up your own</Link></p>
            </aside>
          )}
          <main id="main" className="mx-auto max-w-[72rem] px-4 pb-28 pt-6 sm:px-8 sm:pt-10 lg:pb-16 print:p-0">
            {!ready ? <Loading /> : has || free ? children : <Welcome />}
          </main>
        </div>
      </div>

      {ready && has && (
        <nav aria-label="App" className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden">
          {NAV.slice(0, 4).map((n) => {
            const on = isOn(path, n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cx("flex flex-col items-center gap-0.5 py-2 text-[0.8rem] font-[620]", on ? "text-blue" : "text-soft")}>
                <Icon d={n.icon} />{n.label}
              </Link>
            );
          })}
          <button type="button" onClick={() => setMore(true)} className="flex flex-col items-center gap-0.5 py-2 text-[0.8rem] font-[620] text-soft">
            <Icon d="M4 6h12M4 10h12M4 14h12" />More
          </button>
        </nav>
      )}
      <Dialog open={more} onClose={() => setMore(false)} title="More">
        <Switcher onPick={() => setMore(false)} />
        <nav aria-label="More tools" className="mt-4 grid gap-1">{NAV.slice(4).map((n) => item(n, false))}</nav>
        <div className="mt-4"><SyncStatus /></div>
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
const ActiveName = () => useStore((s) => (s.activeId ? s.workspaces[s.activeId]?.name : ""));
