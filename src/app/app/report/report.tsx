"use client";
import { useState } from "react";
import { useBusiness, usePlan } from "@/components/app/use";
import { Button, ButtonLink, Choice, CopyButton, Empty, PageHead } from "@/components/ui";
import { VERDICT, VerdictWord } from "@/components/verdict-word";
import { channelById } from "@/lib/engine/channels";
import { addDays } from "@/lib/engine/launch";
import type { VerdictKind } from "@/lib/engine/verdict";
import { count, number, shortDate } from "@/lib/format";
import { nextSteps } from "@/lib/today";
import { judgeBet, needsPrice, today, totals } from "@/lib/workspace";

type Span = "month" | "quarter" | "all";

export function Report() {
  const { w, model, m } = useBusiness();
  const plan = usePlan();
  const day = today();
  const [span, setSpan] = useState<Span>("quarter");
  const from = span === "month" ? addDays(day, -30) : span === "quarter" ? addDays(day, -91) : "0000-00-00";
  const { one, many } = model.event;
  const rows = w.bets
    .map((bet) => {
      const t = totals({ ...bet, entries: bet.entries.filter((e) => e.date >= from) }, w.hourlyValue);
      const v = judgeBet(bet, w);
      return { bet, t, unpriced: needsPrice(v.totals), limit: v.limit, short: v.short && bet.status === "running", kind: (bet.status === "ended" ? bet.outcome ?? "unclear" : v.kind) as VerdictKind };
    })
    .filter((r) => r.t.cost > 0 || needsPrice(r.t))
    .sort((a, b) => b.t.cost - a.t.cost);
  const sum = rows.reduce((a, r) => ({ cost: a.cost + r.t.cost, spend: a.spend + r.t.spend, hours: a.hours + r.t.hours, won: a.won + r.t.conversions }), { cost: 0, spend: 0, hours: 0, won: 0 });
  const lessons = rows.filter((r) => r.bet.lesson?.trim());
  const next = nextSteps(w, plan, day).slice(0, 3);
  const period = span === "all" ? "everything so far" : `${shortDate(from, true)} to ${shortDate(day, true)}`;
  const each = sum.won > 0 ? m(sum.cost / sum.won) : null;
  const best = rows.filter((r) => r.kind === "scale")[0];
  const headline = !rows.length ? "" : `${count(sum.won, one, many)} for ${m(sum.cost)}${each ? `, ${each} each` : ""}.${best ? ` “${best.bet.name}” is the one that works.` : " Nothing has proved itself yet."}`;
  const asText = () => [
    `${w.name}: marketing report, ${period}`, "", headline, "",
    ...rows.map((r) => `- ${r.bet.name} (${channelById(r.bet.channel).name}): ${count(r.t.conversions, one, many)} for ${m(r.t.cost)}. ${r.unpriced ? "Needs a cost before it can be judged" : r.short ? "Works so far, run it longer" : VERDICT[r.kind].word}.`),
    ...(lessons.length ? ["", "What we learned", ...lessons.map((r) => `- ${r.bet.lesson}`)] : []),
    "", "Next", ...next.map((s) => `- ${s.title}`),
  ].join("\n");

  return (
    <>
      <PageHead title={<>{w.name}: what the marketing did</>} actions={rows.length > 0 && <><Button onClick={() => window.print()}>Print or save as PDF</Button><CopyButton small={false} text={asText} label="Copy as text" /></>}>
        {period.charAt(0).toUpperCase() + period.slice(1)}
      </PageHead>
      <Choice className="no-print mb-8" hideLegend legend="Period" value={span} onChange={setSpan} options={[{ id: "month", label: "Last 30 days" }, { id: "quarter", label: "Last 3 months" }, { id: "all", label: "Everything" }]} />
      {!rows.length ? (
        <Empty title="No results in this period" action={<ButtonLink href="/app/bets">Go to bets</ButtonLink>}>Log results on a bet and the report writes itself.</Empty>
      ) : (
        <>
          <p className="type-head measure !font-[620]">{headline}</p>
          <section aria-labelledby="r-bets" className="mt-10">
            <h2 id="r-bets" className="type-head">What we tried</h2>
            <div className="relative mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="Bets in this report">
              <table className="w-full tabular-nums [&_td]:pl-4 [&_thead_th:not(:first-child)]:pl-4">
                <thead><tr className="type-small border-b border-edge text-right text-soft"><th scope="col" className="py-2 text-left font-[600]">Bet</th><th scope="col" className="font-[600]">Cost</th><th scope="col" className="font-[600]">{many.charAt(0).toUpperCase() + many.slice(1)}</th><th scope="col" className="font-[600]">Each</th><th scope="col" className="hidden font-[600] sm:table-cell">Limit</th><th scope="col" className="hidden text-left font-[600] sm:table-cell">Verdict</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.bet.id} className="border-b border-line text-right">
                      <th scope="row" className="py-3 text-left font-normal"><span className="type-sub block">{r.bet.name}</span><span className="type-small text-soft">{channelById(r.bet.channel).name}{r.bet.status === "ended" ? ", ended" : ""}</span><span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 sm:hidden"><VerdictWord kind={r.kind} short={r.short} unpriced={r.unpriced} /><span className="type-small text-soft">Limit {m(r.limit)}</span></span></th>
                      <td>{m(r.t.cost)}</td><td>{number(r.t.conversions)}</td><td>{r.t.conversions ? m(r.t.cost / r.t.conversions) : "–"}</td><td className="hidden sm:table-cell">{m(r.limit)}</td><td className="hidden text-left sm:table-cell"><VerdictWord kind={r.kind} short={r.short} unpriced={r.unpriced} /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="text-right font-[700]"><th scope="row" className="py-3 text-left">Total</th><td>{m(sum.cost)}</td><td>{number(sum.won)}</td><td>{each ?? "–"}</td><td className="hidden sm:table-cell" /><td className="hidden sm:table-cell" /></tr></tfoot>
              </table>
            </div>
            {sum.hours > 0 && <p className="type-small mt-2 text-soft">{w.hourlyValue > 0 ? `Cost is ${m(sum.spend)} spent plus ${count(sum.hours, "hour", "hours")} at ${m(w.hourlyValue)}.` : `Not counted: ${count(sum.hours, "hour", "hours")} of your own time.`}</p>}
          </section>
          <div className="mt-10 grid gap-x-12 gap-y-9 md:grid-cols-2">
            {lessons.length > 0 && (
              <section aria-labelledby="r-learned"><h2 id="r-learned" className="type-head">What we learned</h2>
                <ul className="mt-3 space-y-3">{lessons.map((r) => <li key={r.bet.id} className="border-l-4 border-wheat pl-4">{r.bet.lesson}</li>)}</ul></section>
            )}
            <section aria-labelledby="r-next"><h2 id="r-next" className="type-head">What happens next</h2>
              <ol className="mt-3 list-decimal space-y-2.5 pl-5">{next.map((s) => <li key={s.id}><strong>{s.title}.</strong> <span className="text-soft">{s.why}</span></li>)}</ol></section>
          </div>
          <p className="type-small mt-12 text-soft print:mt-6">“Scale it” and “Stop” mean at least 90% sure, judged against a limit set before the money was spent, or a lower one if the owner has since corrected their numbers. Made with Thresh.</p>
        </>
      )}
    </>
  );
}
