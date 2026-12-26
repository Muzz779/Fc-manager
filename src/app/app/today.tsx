"use client";
import Link from "next/link";
import { useMemo } from "react";
import { BetTile } from "@/components/app/bet-row";
import { useBusiness, usePlan } from "@/components/app/use";
import { Grains } from "@/components/grains";
import { ButtonLink, Empty, type FieldColour } from "@/components/ui";
import { cx } from "@/lib/cx";
import { goodGrains } from "@/lib/engine/forecast";
import { number, outOf50 } from "@/lib/format";
import { monthSpend, nextSteps, type NextStep } from "@/lib/today";
import { judgeBet, today, totals } from "@/lib/workspace";

/** The page takes the colour of the most important thing on it. */
const colourOf = (id: string): FieldColour => (/^stop-/.test(id) ? "stop" : /^(scale|extend|first-bet)/.test(id) ? "go" : /^decide-/.test(id) ? "dusk" : "wait");

/** The grain behind the advice: the bet it is about, or the forecast for a first one. */
function Evidence({ step }: { step: NextStep }) {
  const { w, model, m } = useBusiness();
  const plan = usePlan();
  const bet = w.bets.find((b) => step.id.endsWith(b.id));
  if (bet) {
    const v = judgeBet(bet, w);
    if (v.totals.cost <= 0) return null;
    return (
      <Grains pour values={v.grains} mark={v.limit} good="below" floor={0} format={m} height={330} markLabel={`Your limit, ${m(v.limit)} for one ${model.event.one}`} goodLabel="within it" badLabel="over it"
        summary={`${outOf50(v.probGood)} of 50 equally likely true costs are within your limit of ${m(v.limit)}.`} />
    );
  }
  const option = plan.paid.find((p) => step.href.endsWith(`channel=${p.channel.id}`));
  if (step.id !== "first-bet" || !option) return null;
  const f = option.forecast;
  return (
    <Grains pour values={f.grains} mark={0} good="above" floor={-option.testBudget} format={m} height={330} markLabel="Break even" goodLabel="make money" badLabel="lose money"
      summary={`Fifty equally likely results of spending ${m(option.testBudget)} on ${option.channel.name}. ${goodGrains(f)} make money.`} />
  );
}

export function Today() {
  const { w, model, m } = useBusiness();
  const plan = usePlan();
  const day = today();
  const steps = useMemo(() => nextSteps(w, plan, day), [w, plan, day]);
  const [first, ...later] = steps;
  const running = w.bets.filter((b) => b.status === "running");
  const spent = monthSpend(w, day);
  const all = w.bets.map((b) => totals(b, w.hourlyValue));
  const won = all.reduce((t, x) => t + x.conversions, 0);
  const cost = all.reduce((t, x) => t + x.cost, 0);
  const over = w.monthlyBudget > 0 && spent > w.monthlyBudget;

  return (
    <>
      <h1 className="sr-only">Today</h1>
      {first && (
        <section aria-labelledby="next" className={cx("full pb-10 pt-9 sm:pb-14 sm:pt-14", `field-${colourOf(first.id)}`)}>
          <h2 id="next" className="type-poster max-w-[19ch]">{first.title}</h2>
          <div className="mt-7 grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,27rem)_1fr]">
            <div>
              <p className="text-[1.2rem]">{first.why}</p>
              <ButtonLink href={first.href} className="mt-7">{first.cta}</ButtonLink>
            </div>
            <Evidence key={first.id} step={first} />
          </div>
        </section>
      )}

      {later.length > 0 && (
        <section aria-labelledby="then" className="mt-14 sm:mt-20">
          <h2 id="then" className="type-title">After that</h2>
          <ol className="mt-6 border-t-2 border-ink">
            {later.slice(0, 4).map((s) => (
              <li key={s.id} className="grid items-center gap-x-12 gap-y-4 border-b border-line py-6 md:grid-cols-[minmax(0,22rem)_1fr_auto]">
                <p className="type-head">{s.title}</p>
                <p className="measure text-soft">{s.why}</p>
                <ButtonLink look="plain" small href={s.href} className="justify-self-start">{s.cta}<span className="sr-only">: {s.title}</span></ButtonLink>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="running" className="full mt-14 sm:mt-20">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2 id="running" className="type-title">Running bets</h2>
          {w.bets.length > 0 && <Link className="link font-[650]" href="/app/bets">All bets</Link>}
        </div>
        {running.length ? (
          <div className="grid [grid-column:full]! sm:grid-cols-[repeat(auto-fit,minmax(24rem,1fr))]">{running.map((b) => <BetTile key={b.id} bet={b} />)}</div>
        ) : (
          <Empty title="No money at work, none at risk" action={<ButtonLink look="plain" href="/app/bets/new">Start a bet</ButtonLink>}>
            A bet is one small marketing test with a spending cap you set before it starts. When it is done you get a verdict: scale it, stop it, or too close to call.
          </Empty>
        )}
      </section>

      <section aria-labelledby="money" className={cx("full field-dusk py-14 sm:py-20", !running.length && "mt-14 sm:mt-20", "-mb-32 lg:-mb-24")}>
        <h2 id="money" className="type-title">So far</h2>
        <dl className="mt-8 grid items-end gap-x-14 gap-y-10 md:grid-cols-[1.7fr_1fr_1fr]">
          <div>
            <dd className="text-[clamp(5.5rem,16vw,13rem)] font-[900] leading-[0.78] tracking-[-0.03em] text-title [font-stretch:75%]">{number(won)}</dd>
            <dt className="mt-5 text-[1.2rem] font-[700]">{model.event.many} from all bets</dt>
            <dd className="text-soft">{won > 0 ? `${m(cost / won)} each${w.hourlyValue > 0 ? ", counting your time" : ""}` : "None logged yet"}</dd>
          </div>
          <div>
            <dt className="font-[700]">Spent this month</dt>
            <dd className="type-figure mt-2">{m(spent)}</dd>
            <dd className={over ? "mt-2 font-[650] text-bad" : "mt-2 text-soft"}>
              {w.monthlyBudget <= 0 ? "No monthly budget set" : over ? `${m(spent - w.monthlyBudget)} over your ${m(w.monthlyBudget)} budget` : `${m(w.monthlyBudget - spent)} of your budget left`}
            </dd>
            {w.monthlyBudget > 0 && (
              <dd aria-hidden className="mt-3 h-3 overflow-hidden bg-inset">
                <div className="h-full" style={{ width: `${Math.min(100, (spent / w.monthlyBudget) * 100)}%`, background: over ? "var(--bad)" : "var(--act)" }} />
              </dd>
            )}
          </div>
          <div>
            <dt className="font-[700]">Most one {model.event.one} may cost</dt>
            <dd className="type-figure mt-2">{m(plan.targetCost)}</dd>
            <dd className="mt-2 text-soft">From {plan.pick.channel.name}, to get {w.targetReturn.toFixed(2).replace(/\.?0+$/, "")} back for every 1 spent</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
