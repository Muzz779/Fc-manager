"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { quantile } from "@/lib/engine/stats";
import { cx } from "@/lib/cx";

const KERNEL = "M-8 0C-5.2-5 3.6-5.2 8 0C3.6 5.2-5.2 5-8 0Z";
const CREASE = "M-4.8.2Q0-.9 4.6 0";

export interface GrainsProps {
  /** Equally likely outcomes, sorted low to high. */
  values: number[];
  /** The line that separates a good outcome from a bad one. */
  mark: number;
  markLabel: string;
  good: "above" | "below";
  /** Lowest value that can happen, such as losing the whole budget. */
  floor?: number;
  format: (v: number) => string;
  /** Read out in place of the picture. */
  summary: string;
  goodLabel: string;
  badLabel: string;
  mini?: boolean;
  pour?: boolean;
  height?: number;
  className?: string;
}

function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => { if (e.contentRect.width > 0) setWidth(Math.round(e.contentRect.width)); });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Place grains in columns so that no column straddles the line. */
export function layGrains(values: number[], mark: number, cols: number, floor?: number) {
  const top = values[Math.floor(values.length * 0.92)] ?? mark;
  let lo = Math.min(floor ?? values[0], mark, values[0]);
  const hi = Math.max(top, mark + (mark - lo) * 0.25, lo + Math.abs(lo) * 0.01 + 1e-9);
  const w = (hi - lo) / (cols - 1);
  lo = mark - Math.ceil((mark - lo) / w - 1e-9) * w;
  const stacks: number[] = Array(cols).fill(0);
  const spots = values.map((v) => {
    const col = Math.max(0, Math.min(cols - 1, Math.floor((v - lo) / w + 1e-9)));
    return { col, row: stacks[col]++, v };
  });
  return { spots, stacks, lo, w, markCol: Math.round((mark - lo) / w) };
}

export function Grains({ values, mark, markLabel, good, floor, format, summary, goodLabel, badLabel, mini, pour, height, className }: GrainsProps) {
  const [box, width] = useWidth(mini ? 160 : 640);
  const [hover, setHover] = useState<number | null>(null);
  const H = height ?? (mini ? 52 : 250);
  const { laid, scale, pitch, cols, rise } = useMemo(() => {
    // Biggest grains that still stack inside the plot. More room means a fuller-looking heap.
    const sizes = mini ? [0.62, 0.54, 0.46, 0.4] : [2.1, 1.85, 1.6, 1.4, 1.2, 1.05, 0.9, 0.8];
    const fit = (size: number) => {
      const p = 18 * size;
      const n = Math.max(9, Math.floor(width / p));
      const l = layGrains(values, mark, n, floor);
      return { laid: l, scale: size, pitch: p, cols: n, tall: Math.max(...l.stacks) };
    };
    let best = fit(sizes[0]);
    for (const size of sizes) {
      best = fit(size);
      if (best.cols >= 14 && best.cols * best.pitch <= width && best.tall * 9.6 * size <= H - 8 * size) break;
    }
    return { ...best, rise: Math.min(9.6 * best.scale, (H - 10 * best.scale) / best.tall) };
  }, [values, mark, floor, width, H, mini]);
  const isGood = (v: number) => (good === "above" ? v > mark : v <= mark);
  const goods = values.filter(isGood).length;
  const left = (width - cols * pitch) / 2;
  const markX = left + laid.markCol * pitch;
  const at = hover === null ? null : { n: laid.stacks[hover], from: laid.lo + hover * laid.w, to: laid.lo + (hover + 1) * laid.w };
  const last = laid.stacks.findLastIndex((n) => n > 0);

  const plot = (
    <div
      ref={box} className="relative" style={{ height: H }}
      onPointerMove={mini ? undefined : (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const c = Math.floor((e.clientX - r.left - left) / pitch);
        setHover(c >= 0 && c < cols && laid.stacks[c] > 0 ? c : null);
      }}
      onPointerLeave={() => setHover(null)}
    >
      <svg viewBox={`0 0 ${width} ${H}`} width="100%" height={H} preserveAspectRatio="xMidYMax meet" role="img" aria-label={summary} className="block overflow-visible">
        {hover !== null && <rect x={left + hover * pitch} y={0} width={pitch} height={H} className="fill-inset" />}
        <line x1={0} x2={width} y1={H - 0.5} y2={H - 0.5} className="stroke-edge" />
        <line x1={markX} x2={markX} y1={mini ? 4 : -6} y2={H} className="stroke-ink" strokeWidth={mini ? 1.25 : 2} />
        {laid.spots.map(({ col, row, v }, i) => {
          const lean = ((i * 37) % 17) - 8;
          return (
            <g key={i} className="grain" style={{ transform: `translate(${left + (col + 0.5) * pitch}px, ${H - 5 * scale - row * rise}px) rotate(${lean}deg) scale(${scale})` }}>
              <g className={pour ? "grain-pour" : undefined} style={pour ? ({ "--fall": `${-H * 1.1}px`, animationDelay: `${150 + ((i * 29) % 50) * 22}ms` } as React.CSSProperties) : undefined}>
                <path d={KERNEL} className={isGood(v) ? "grain-kernel" : "grain-chaff"} strokeWidth={mini ? 1.5 : 1.1} />
                {isGood(v) && !mini && <path d={CREASE} className="grain-crease" fill="none" strokeWidth={0.9} />}
              </g>
            </g>
          );
        })}
      </svg>
      {at && (
        <div role="presentation" className="type-small pointer-events-none absolute top-1 z-10 w-max max-w-56 -translate-x-1/2 rounded-ctl bg-ink px-3 py-1.5 text-panel"
          style={{ left: Math.max(105, Math.min(width - 105, left + (hover! + 0.5) * pitch)) }}>
          <strong>{at.n} of {values.length}</strong>{" "}
          {hover === last && values.at(-1)! > at.to ? `land above ${format(at.from)}` : `land between ${format(Math.max(at.from, floor ?? -Infinity))} and ${format(at.to)}`}
        </div>
      )}
    </div>
  );
  if (mini) return <div className={className}>{plot}</div>;

  const flip = markX > width * 0.62;
  return (
    <div className={className}>
      <div className="relative mb-1.5 h-6">
        <span className="type-small absolute whitespace-nowrap font-[650]" style={flip ? { right: width - markX } : { left: markX }}>{markLabel}</span>
      </div>
      {plot}
      <div aria-hidden className="type-small mt-1.5 flex justify-between text-soft tabular-nums">
        <span>{format(Math.max(laid.lo, floor ?? -Infinity))}</span>
        <span>{format(laid.lo + cols * laid.w)}{values.at(-1)! > laid.lo + cols * laid.w ? " or more" : ""}</span>
      </div>
      <ul className={cx("type-small mt-3 flex flex-wrap gap-x-6 gap-y-1", good === "below" && "flex-row-reverse justify-end")}>
        <li className="flex items-center gap-2"><GrainMark chaff /><span><strong>{values.length - goods}</strong> {badLabel}</span></li>
        <li className="flex items-center gap-2"><GrainMark /><span><strong>{goods}</strong> {goodLabel}</span></li>
      </ul>
    </div>
  );
}

export function GrainMark({ chaff, className }: { chaff?: boolean; className?: string }) {
  return (
    <svg viewBox="-9 -6 18 12" aria-hidden className={cx("w-[1.15rem] shrink-0", className)}>
      <path d={KERNEL} className={chaff ? "grain-chaff" : "grain-kernel"} strokeWidth={1.2} />
      {!chaff && <path d={CREASE} className="grain-crease" fill="none" strokeWidth={0.9} />}
    </svg>
  );
}

/** The same outcomes as numbers, for anyone who prefers them. */
export function GrainTable({ values, format, what }: { values: number[]; format: (v: number) => string; what: string }) {
  const at = (p: number) => format(quantile(values, p));
  const rows = [
    ["Very bad luck (1 in 20 is worse)", at(0.05)], ["Bad luck (1 in 5 is worse)", at(0.2)], ["Middle", at(0.5)],
    ["Good luck (1 in 5 is better)", at(0.8)], ["Very good luck (1 in 20 is better)", at(0.95)],
  ];
  return (
    <details className="type-small mt-4">
      <summary className="link w-fit">See this as numbers</summary>
      <table className="mt-2 w-full max-w-md">
        <caption className="sr-only">{what}</caption>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k} className="border-b border-line last:border-0"><th scope="row" className="py-1.5 pr-4 text-left font-normal text-soft">{k}</th><td className="py-1.5 text-right font-[650] tabular-nums">{v}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
