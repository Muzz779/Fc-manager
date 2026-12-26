"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Grains } from "@/components/grains";
import { VerdictWord } from "@/components/verdict-word";
import { channelById } from "@/lib/engine/channels";
import { count, outOf50 } from "@/lib/format";
import { judgeBet, needsPrice, type Bet } from "@/lib/workspace";
import { useBusiness } from "./use";

export function BetRow({ bet }: { bet: Bet }) {
  const { w, model, m } = useBusiness();
  const v = useMemo(() => judgeBet(bet, w), [bet, w]);
  const { totals: t } = v;
  const kind = bet.status === "ended" ? bet.outcome ?? v.kind : v.kind;
  return (
    <article className="relative grid items-center gap-x-8 gap-y-3 px-5 py-5 hover:bg-inset sm:px-7 md:grid-cols-[1fr_10rem_9.5rem]">
      <div className="min-w-0">
        <h3 className="type-sub"><Link href={`/app/bets/${bet.id}`} className="after:absolute after:inset-0">{bet.name}</Link></h3>
        <p className="mt-0.5 text-soft">
          {channelById(bet.channel).name}.{" "}
          {t.cost > 0 || needsPrice(t)
            ? `${count(t.conversions, model.event.one, model.event.many)} for ${t.cost > 0 ? m(t.cost) : count(t.hours, "hour", "hours")} of a ${m(bet.cap)} cap.`
            : `Nothing logged yet. Cap ${m(bet.cap)}.`}
        </p>
      </div>
      {t.cost > 0 ? (
        <Grains mini values={v.grains} mark={v.limit} good="below" floor={0} format={m} markLabel="" goodLabel="" badLabel=""
          summary={`${outOf50(v.probGood)} of 50 likely true costs are within your limit of ${m(v.limit)}.`} />
      ) : <span />}
      <div className="md:justify-self-end">
        {bet.status === "ended" && bet.outcome ? (
          <span className="flex flex-wrap items-center gap-2"><VerdictWord kind={kind} /><span className="type-small text-soft">Ended</span></span>
        ) : <VerdictWord kind={kind} short={v.short} unpriced={needsPrice(t)} />}
      </div>
    </article>
  );
}
