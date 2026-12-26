import type { FieldColour } from "@/components/ui";
import type { VerdictKind } from "@/lib/engine/verdict";
import { cx } from "@/lib/cx";

/** Each verdict owns a colour, so a list of bets can be read from across the room. The word is always there too. */
export const VERDICT: Record<VerdictKind, { word: string; field: FieldColour | null }> = {
  scale: { word: "Scale it", field: "go" },
  stop: { word: "Stop", field: "stop" },
  keep: { word: "Keep running", field: "wait" },
  unclear: { word: "Unclear", field: "dusk" },
  waiting: { word: "No results yet", field: null },
};
export const verdictField = (kind: VerdictKind) => { const { field } = VERDICT[kind]; return field ? `field-${field}` : "bg-inset"; };
export const verdictWord = (kind: VerdictKind, short?: boolean, unpriced?: boolean) =>
  kind === "waiting" && unpriced ? "Needs a cost" : kind === "scale" && short ? "Run it longer" : kind === "unclear" && short ? "Promising" : VERDICT[kind].word;

export function VerdictWord({ kind, unpriced, short, className }: { kind: VerdictKind; /** A win on under a week of results. */ short?: boolean; /** Results without a cost. */ unpriced?: boolean; className?: string }) {
  return (
    <span className={cx("inline-block whitespace-nowrap px-3 pb-1.5 pt-1 text-[1.2rem] font-[850] leading-none tracking-[-0.01em] text-title [font-stretch:78%]", verdictField(kind), className)}>
      {verdictWord(kind, short, unpriced)}
    </span>
  );
}
