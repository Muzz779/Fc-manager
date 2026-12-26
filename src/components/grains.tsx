"use client";
import { flushSync } from "react-dom";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { quantile } from "@/lib/engine/stats";
import { cx } from "@/lib/cx";
import { CELL, fitGrains } from "@/lib/grain-layout";

/** The picture holds 12 kernels, then 12 husks. Each cell is one and a half grains wide and one grain tall. */
const cell = (n: number): CSSProperties => ({ backgroundPosition: `${(n % 6) * 20}% ${Math.floor(n / 6) * (100 / 3)}%` });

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

const PAPER = 600;
function useWidth(fallback: number, paper: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => { if (e.contentRect.width > 0) setWidth(Math.round(e.contentRect.width)); });
    o.observe(el);
    // Paper has its own width, and the page is drawn on it before any observer gets to speak.
    const before = () => flushSync(() => setWidth(PAPER));
    const after = () => setWidth(Math.round(el.getBoundingClientRect().width) || fallback);
    if (!paper) return () => o.disconnect();
    addEventListener("beforeprint", before); addEventListener("afterprint", after);
    return () => { o.disconnect(); removeEventListener("beforeprint", before); removeEventListener("afterprint", after); };
  }, [paper, fallback]);
  return [ref, width] as const;
}

export function Grains({ values, mark, markLabel, good, floor, format, summary, goodLabel, badLabel, mini, pour, height, className }: GrainsProps) {
  const [box, width] = useWidth(mini ? 160 : 640, !mini);
  const [hover, setHover] = useState<number | null>(null);
  const room = height ?? (mini ? 56 : 300);
  const { laid, size, pitch, cols, rise, tall } = useMemo(() => fitGrains(values, mark, floor, width, room, mini), [values, mark, floor, width, room, mini]);
  // On a phone the grains get smaller, so the plot does too. An empty half tells nobody anything.
  const H = mini ? room : Math.min(room, Math.max(180, Math.ceil(tall * rise + size * 1.4)));
  // A heap further down the page waits until someone can see it land.
  useEffect(() => {
    const el = box.current;
    if (!pour || !el || matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < innerHeight * 0.85) return;
    el.classList.add("held");
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.remove("held"); o.disconnect(); } }, { rootMargin: "0px 0px -18% 0px" });
    o.observe(el);
    return () => o.disconnect();
  }, [box, pour]);
  const isGood = (v: number) => (good === "above" ? v > mark : v <= mark);
  const goods = values.filter(isGood).length;
  const left = (width - cols * pitch) / 2;
  const markX = left + laid.markCol * pitch;
  const at = hover === null ? null : { n: laid.stacks[hover], from: laid.lo + hover * laid.w, to: laid.lo + (hover + 1) * laid.w };
  const last = laid.stacks.findLastIndex((n) => n > 0);

  const plot = (
    <div
      ref={box} className="relative isolate" style={{ height: H }} role="img" aria-label={summary}
      onPointerMove={mini ? undefined : (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const c = Math.floor((e.clientX - r.left - left) / pitch);
        setHover(c >= 0 && c < cols && laid.stacks[c] > 0 ? c : null);
      }}
      onPointerLeave={() => setHover(null)}
    >
      {hover !== null && <span aria-hidden className="absolute inset-y-0 bg-inset" style={{ left: left + hover * pitch, width: pitch }} />}
      <span aria-hidden className={cx("grain-line absolute inset-x-0 bottom-0 bg-ink", mini ? "h-px" : "h-0.5")} />
      <span aria-hidden className={cx("grain-line absolute bottom-0 bg-ink transition-[left] duration-700 ease-spring", mini ? "top-1 w-[1.5px]" : "-top-1 w-[3px]")} style={{ left: markX - (mini ? 0.75 : 1.5) }} />
      {laid.spots.map(({ col, row, v }, i) => {
        const fine = isGood(v);
        const x = left + (col + 0.5) * pitch, y = H - (mini ? 1 : 2) - size * CELL.sit - row * rise;
        const style: CSSProperties & Record<`--${string}`, string> = {
          ...cell((fine ? 0 : 12) + ((i * 7) % 12)), width: size * 1.5, height: size,
          transform: `translate(${(x - size * CELL.x).toFixed(1)}px, ${(y - size * CELL.y).toFixed(1)}px) rotate(${((i * 37) % 11) - 5}deg)`,
          // Light comes from the upper left, so whatever is above or to the left throws its shadow on the rest.
          zIndex: 1 + row * cols + (cols - col), transitionDelay: mini ? undefined : `${(i * 13) % 90}ms`,
        };
        if (pour) {
          style["--fall"] = `${-H * 1.05 - row * 8}px`;
          style["--from-x"] = fine ? `${((i * 17) % 40) - 20}px` : `${90 + ((i * 23) % 70)}px`;
          style["--spin"] = `${((i * 53) % 300) - 150}deg`;
          style["--time"] = `${(fine ? 1050 : 1500) + ((i * 11) % 160)}ms`;
          style["--wait"] = `${120 + row * 75 + ((i * 29) % 50) * 9}ms`;
        }
        return <span key={i} aria-hidden className={cx("grain", (mini || size < 34) && "grain-s", pour && "grain-pour")} style={style} />;
      })}
      {at && (
        <div role="presentation" className="type-small pointer-events-none absolute top-1 z-[999] w-max max-w-56 -translate-x-1/2 bg-ink px-3 py-1.5 text-page"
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
    <div className={cx("print:w-[600px]", className)}>
      <div className="relative mb-2 h-6">
        <span className={cx("type-small absolute whitespace-nowrap font-[750]", flip && "-translate-x-full")} style={{ left: markX + (flip ? 1.5 : -1.5) }}>{markLabel}</span>
      </div>
      {plot}
      <div aria-hidden className="type-small mt-2 flex justify-between font-[600]">
        <span>{format(Math.max(laid.lo, floor ?? -Infinity))}</span>
        <span>{format(laid.lo + cols * laid.w)}{values.at(-1)! > laid.lo + cols * laid.w ? " or more" : ""}</span>
      </div>
      <ul className={cx("mt-3 flex flex-wrap gap-x-7 gap-y-1", good === "below" && "flex-row-reverse justify-end")}>
        <li className="flex items-center gap-2"><GrainMark chaff /><span><strong>{values.length - goods}</strong> {badLabel}</span></li>
        <li className="flex items-center gap-2"><GrainMark /><span><strong>{goods}</strong> {goodLabel}</span></li>
      </ul>
    </div>
  );
}

export const GrainMark = ({ chaff, className }: { chaff?: boolean; className?: string }) => <span aria-hidden className={cx("grain-mark", className)} style={cell(chaff ? 13 : 1)} />;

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
            <tr key={k} className="border-b border-line last:border-0"><th scope="row" className="py-1.5 pr-4 text-left font-normal text-soft">{k}</th><td className="py-1.5 text-right font-[650]">{v}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
