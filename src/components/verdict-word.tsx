import type { VerdictKind } from "@/lib/engine/verdict";
import { cx } from "@/lib/cx";

export const VERDICT: Record<VerdictKind, { word: string; look: string; icon: string }> = {
  scale: { word: "Scale it", look: "bg-good-bg text-good", icon: "M3 13 8 4l5 9" },
  stop: { word: "Stop", look: "bg-bad-bg text-bad", icon: "M4 4l8 8M12 4l-8 8" },
  keep: { word: "Keep running", look: "bg-inset text-ink", icon: "M3 8h10M9 4l4 4-4 4" },
  unclear: { word: "Unclear", look: "bg-warn-bg text-warn", icon: "M5.5 6a2.5 2.5 0 1 1 3.6 2.2C8.3 8.7 8 9 8 10M8 12.5v.5" },
  waiting: { word: "No results yet", look: "bg-inset text-soft", icon: "M8 4v4l3 2" },
};

export function VerdictWord({ kind, unpriced, short, className }: { kind: VerdictKind; /** A win on under a week of results. */ short?: boolean; /** Results without a cost. */ unpriced?: boolean; className?: string }) {
  const v = kind === "waiting" && unpriced ? { ...VERDICT.waiting, word: "Needs a cost" } : kind === "scale" && short ? { ...VERDICT.scale, word: "Run it longer" } : VERDICT[kind];
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2.5 py-1 text-[0.95rem] font-[700]", v.look, className)}>
      <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 fill-none stroke-current stroke-[2.2]" strokeLinecap="round" strokeLinejoin="round"><path d={v.icon} /></svg>
      {v.word}
    </span>
  );
}
