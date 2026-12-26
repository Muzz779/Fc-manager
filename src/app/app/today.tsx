"use client";
import Link from "next/link";
import { useMemo } from "react";
import { BetRow } from "@/components/app/bet-row";
import { useBusiness, usePlan } from "@/components/app/use";
import { ButtonLink, Empty } from "@/components/ui";
import { number } from "@/lib/format";
import { monthSpend, nextSteps } from "@/lib/today";
import { today, totals } from "@/lib/workspace";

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
        <section aria-labelledby="next" className="panel p-6 sm:p-9">
          <p className="font-[620] text-soft">Do this next</p>
          <h2 id="next" className="type-title mt-1 max-w-[24ch]">{first.title}</h2>
          <p className="measure mt-3 text-[1.0625rem] text-soft">{first.why}</p>
          <ButtonLink href={first.href} className="mt-6">{first.cta}</ButtonLink>
        </section>
      )}

      {later.length > 0 && (
        <section aria-labelledby="then" className="mt-9">
          <h2 id="then" className="type-head">After that</h2>
          <ol className="mt-2 divide-y divide-line border-y border-line">
            {later.slice(0, 4).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
                <div className="measure min-w-0 flex-1 basis-72">
                  <p className="type-sub">{s.title}</p>
                  <p className="mt-0.5 text-soft">{s.why}</p>
                </div>
                <ButtonLink look="plain" small href={s.href}>{s.cta}<span className="sr-only">: {s.title}</span></ButtonLink>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="running" className="mt-12">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="running" className="type-head">Running bets</h2>
          {w.bets.length > 0 && <Link className="link" href="/app/bets">All bets</Link>}
        </div>
        {running.length ? (
          <div className="panel mt-3 divide-y divide-line">{running.map((b) => <BetRow key={b.id} bet={b} />)}</div>
        ) : (
          <div className="mt-3">
            <Empty title="No money at work, none at risk" action={<ButtonLink look="plain" href="/app/bets/new">Start a bet</ButtonLink>}>
              A bet is one small marketing test with a spending cap you set before it starts. When it is done you get a verdict: scale it, stop it, or too close to call.
            </Empty>
          </div>
        )}
      </section>

      <section aria-labelledby="money" className="mt-12">
        <h2 id="money" className="type-head">So far</h2>
        <dl className="mt-3 grid gap-x-10 gap-y-6 sm:grid-cols-3">
          <div>
            <dt className="text-soft">Spent this month</dt>
            <dd className="type-figure mt-1">{m(spent)}</dd>
            <dd className={over ? "mt-1 font-[600] text-bad" : "mt-1 text-soft"}>
              {w.monthlyBudget <= 0 ? "No monthly budget set" : over ? `${m(spent - w.monthlyBudget)} over your ${m(w.monthlyBudget)} budget` : `${m(w.monthlyBudget - spent)} of your budget left`}
            </dd>
            {w.monthlyBudget > 0 && (
              <dd aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (spent / w.monthlyBudget) * 100)}%`, background: over ? "var(--bad)" : "var(--blue)" }} />
              </dd>
            )}
          </div>
          <div>
            <dt className="text-soft">{model.event.many.charAt(0).toUpperCase() + model.event.many.slice(1)} from all bets</dt>
            <dd className="type-figure mt-1">{number(won)}</dd>
            <dd className="mt-1 text-soft">{won > 0 ? `${m(cost / won)} each${w.hourlyValue > 0 ? ", counting your time" : ""}` : "None logged yet"}</dd>
          </div>
          <div>
            <dt className="text-soft">Most one {model.event.one} may cost</dt>
            <dd className="type-figure mt-1">{m(plan.targetCost)}</dd>
            <dd className="mt-1 text-soft">From {plan.paid[0].channel.name}, to get {w.targetReturn.toFixed(2).replace(/\.?0+$/, "")} back for every 1 spent</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
