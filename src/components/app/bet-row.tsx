"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Grains } from "@/components/grains";
import { verdictField, verdictWord } from "@/components/verdict-word";
import { cx } from "@/lib/cx";
import { channelById } from "@/lib/engine/channels";
import { count, outOf50 } from "@/lib/format";
import { judgeBet, needsPrice, type Bet } from "@/lib/workspace";
import { useBusiness } from "./use";

function useBet(bet: Bet) {
  const { w, model, m } = useBusiness();
  const v = useMemo(() => judgeBet(bet, w), [bet, w]);
  const { totals: t } = v;
  const kind = bet.status === "ended" ? bet.outcome ?? v.kind : v.kind;
  const line = t.cost > 0 || needsPrice(t)
    ? `${count(t.conversions, model.event.one, model.event.many)} for ${t.cost > 0 ? m(t.cost) : count(t.hours, "hour", "hours")} of a ${m(bet.cap)} cap.`
    : `Nothing logged yet. Cap ${m(bet.cap)}.`;
  const summary = `${outOf50(v.probGood)} of 50 likely true costs are within your limit of ${m(v.limit)}.`;
  return { v, t, m, kind: v.promising && bet.status !== "ended" ? "keep" as const : kind, line, summary, word: verdictWord(kind, (v.short || v.promising) && bet.status !== "ended", needsPrice(t)) };
}

/** A running bet: a whole block in the colour of its verdict. */
export function BetTile({ bet }: { bet: Bet }) {
  const { v, t, m, kind, line, summary, word } = useBet(bet);
  return (
    <article className={cx("group relative flex min-h-[25rem] flex-col justify-between overflow-hidden p-6 sm:p-8", verdictField(kind))}>
      <div>
        <p className="type-title transition-transform duration-500 ease-spring group-hover:translate-x-1.5">{word}</p>
        <h3 className="mt-3 text-[1.25rem] font-[700] leading-tight"><Link href={`/app/bets/${bet.id}`} className="after:absolute after:inset-0">{bet.name}</Link></h3>
        <p className="mt-1.5 text-soft">{channelById(bet.channel).name}. {line}</p>
      </div>
      {t.cost > 0
        ? <Grains mini pour values={v.grains} mark={v.limit} good="below" floor={0} format={m} markLabel="" goodLabel="" badLabel="" summary={summary} height={140} className="mt-6" />
        : <p className="mt-6 text-soft">The grain appears with your first result.</p>}
    </article>
  );
}

export function BetRow({ bet }: { bet: Bet }) {
  const { v, t, m, kind, line, summary, word } = useBet(bet);
  return (
    <article className="group relative grid items-stretch border-b border-line sm:grid-cols-[11rem_1fr_13rem]">
      <p className={cx("flex items-center px-4 py-3 text-[1.45rem] font-[880] leading-[0.95] tracking-[-0.015em] text-title [font-stretch:75%] sm:py-6", verdictField(kind))}>{word}</p>
      <div className="min-w-0 self-center px-0 py-4 sm:px-7">
        <h3 className="type-head"><Link href={`/app/bets/${bet.id}`} className="decoration-2 underline-offset-4 after:absolute after:inset-0 group-hover:underline">{bet.name}</Link></h3>
        <p className="mt-1 text-soft">{channelById(bet.channel).name}. {line}{bet.status === "ended" && " Ended."}</p>
        {bet.lesson && <p className="measure mt-2"><strong>Learned:</strong> {bet.lesson}</p>}
      </div>
      {t.cost > 0
        ? <Grains mini values={v.grains} mark={v.limit} good="below" floor={0} format={m} markLabel="" goodLabel="" badLabel="" summary={summary} height={76} className="self-end pb-4 sm:pt-4" />
        : <span />}
    </article>
  );
}
