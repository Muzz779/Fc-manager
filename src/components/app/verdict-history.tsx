"use client";
import { useMemo, useState } from "react";
import { decide } from "@/lib/engine/verdict";
import { percent, shortDate } from "@/lib/format";
import type { Bet, Workspace } from "@/lib/workspace";
import { limitOf, totals } from "@/lib/workspace";

const H = 150;
/** How sure the verdict was after each logged result. */
export function VerdictHistory({ bet, w }: { bet: Bet; w: Workspace }) {
  const [hover, setHover] = useState<number | null>(null);
  const limit = limitOf(bet, w);
  const points = useMemo(() => {
    const dates = [...new Set(bet.entries.map((e) => e.date))].sort();
    return dates.map((date) => {
      const t = totals({ ...bet, entries: bet.entries.filter((e) => e.date <= date) }, w.hourlyValue);
      return { date, p: decide({ cost: t.cost, conversions: t.conversions, targetCost: limit, cap: bet.cap, daysRunning: t.days }).probGood };
    });
  }, [bet, w.hourlyValue, limit]);
  if (points.length < 2) return null;
  const x = (i: number) => (i / (points.length - 1)) * 100;
  const y = (p: number) => H - p * H;
  const at = hover === null ? null : points[hover];
  return (
    <section aria-labelledby="history" className="mt-12">
      <h2 id="history" className="type-head">How the odds moved</h2>
      <p className="mt-1 text-soft">Chance that this bet is within your limit. Above 90% it can scale, below 10% it should stop.</p>
      <div className="mt-6 grid grid-cols-[1fr_3.5rem] gap-3">
        <div className="relative" style={{ height: H }}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - r.left) / r.width) * (points.length - 1))))); }}
          onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" role="img"
            aria-label={`The chance went from ${percent(points[0].p, 0)} on ${shortDate(points[0].date)} to ${percent(points.at(-1)!.p, 0)} on ${shortDate(points.at(-1)!.date)}.`}>
            <rect x={0} width={100} y={0} height={H * 0.1} className="fill-good-bg" /><rect x={0} width={100} y={H * 0.9} height={H * 0.1} className="fill-bad-bg" />
            <line x1={0} x2={100} y1={H / 2} y2={H / 2} className="stroke-line" vectorEffect="non-scaling-stroke" />
            <polyline points={points.map((p, i) => `${x(i)},${y(p.p)}`).join(" ")} className="fill-none stroke-blue" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
          {points.map((p, i) => (i === points.length - 1 || i === hover) && (
            <span key={p.date} aria-hidden className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue ring-2 ring-sky" style={{ left: `${x(i)}%`, top: y(p.p) }} />
          ))}
          {at && hover !== null && (
            <div className="type-small pointer-events-none absolute -top-9 w-max -translate-x-1/2 rounded-ctl bg-ink px-3 py-1 text-panel" style={{ left: `clamp(4rem, ${x(hover)}%, calc(100% - 4rem))` }}>
              <strong>{percent(at.p, 0)}</strong> on {shortDate(at.date)}
            </div>
          )}
        </div>
        <div className="type-small relative text-soft"><span className="absolute -top-2 text-good">Scale</span><span className="absolute top-1/2 -translate-y-1/2">50%</span><span className="absolute -bottom-2 text-bad">Stop</span></div>
        <div className="type-small flex justify-between text-soft"><span>{shortDate(points[0].date)}</span><span>{shortDate(points.at(-1)!.date)}</span></div>
      </div>
    </section>
  );
}
