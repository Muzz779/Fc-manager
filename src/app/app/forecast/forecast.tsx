"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { showStage } from "@/components/app/numbers";
import { symbolOf } from "@/components/app/details";
import { useBusiness, usePlan } from "@/components/app/use";
import { Grains, GrainMark, GrainTable } from "@/components/grains";
import { ButtonLink, Field, Note, NumberInput, PageHead } from "@/components/ui";
import { cx } from "@/lib/cx";
import { SOURCES } from "@/lib/data/sources";
import { channelWhy, type ChannelId } from "@/lib/engine/channels";
import { forecast, goodGrains, levers, resolveStages, unknowns } from "@/lib/engine/forecast";
import { slowToPay } from "@/lib/engine/plan";
import { count, number, percent } from "@/lib/format";
import { learnedByChannel, toBusiness } from "@/lib/workspace";

/** A new business starts with a clean screen, not with the last one's budget. */
export function ForecastScreen() {
  const { w } = useBusiness();
  return <Screen key={w.id} />;
}

function Screen() {
  const { w, model, m } = useBusiness();
  const plan = usePlan();
  const b = toBusiness(w);
  const learned = useMemo(() => learnedByChannel(w), [w]);
  const [picked, setPicked] = useState<ChannelId | null>(null);
  const [typed, setBudget] = useState<number | null>(null);
  const option = plan.paid.find((p) => p.channel.id === picked) ?? plan.pick;
  const own = typed && typed > 0 ? typed : null;
  const budget = own ?? option.testBudget;
  const channel = option.channel;
  const key = JSON.stringify([b, own, learned]);
  // One budget for every row, or the odds in the list would not match the picture beside it.
  const list = useMemo(() => plan.paid.map((p) => ({ ...p, forecast: own ? forecast(b, p.channel.id, own, learned[p.channel.id])! : p.forecast })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, plan]);
  const f = list.find((p) => p.channel.id === channel.id)!.forecast;
  const good = goodGrains(f);
  const stages = resolveStages(b, channel);
  const best = plan.pick;

  const head = {
    test: slowToPay(best.forecast) ? { title: `${best.channel.name} ${/ads$|campaigns$/.test(best.channel.name) ? "are" : "is"} worth a test, judged on ${model.event.many}`, text: `Over time the numbers are in your favour. But so few ${model.event.many} turn into ${model.customer.many} that a test this size will probably end before the money is back. Judge it on what one ${model.event.one} costs, not on profit.` }
      : { title: `${best.channel.name} ${/ads$|campaigns$/.test(best.channel.name) ? "are" : "is"} worth a test`, text: "The odds are in your favour, but not by enough to skip the test. Spend a little, then let the results decide." },
    careful: { title: "Worth a small test, with your eyes open", text: "At today's numbers the odds of hitting your target are below even. A small capped test is fair. A big budget is not." },
    "fix-first": { title: "Don't buy ads yet", text: `At today's numbers, ads for ${model.id === "steam" || model.id === "mobile" ? "this game" : "this business"} would most likely lose money. Fix the leak below or start with something that costs hours instead.` },
  }[plan.stance];
  const allStopped = best.stopped;
  const colour = good >= 25 ? "field-go" : "field-stop";

  return (
    <>
      <PageHead field="wait" title={allStopped ? "You have tried every paid channel here" : head.title} actions={<ButtonLink look="plain" href="/app/numbers">Change my numbers</ButtonLink>}>{allStopped ? "Your last bet on each one did not work. Change something real first: the price, the page or the offer. Until then, put hours in instead of money." : head.text}</PageHead>

      <section aria-labelledby="paid" className="full -mt-8 lg:grid-cols-[23rem_1fr]! sm:-mt-12">
        <div className="field-dusk col-[1]! max-lg:[grid-column:full]!">
          <div className="px-5 pb-8 pt-7 lg:px-6 lg:pt-10">
            <h2 id="paid" className="type-head">Paid options, best first</h2>
            <fieldset className="mt-4">
              <legend className="sr-only">Choose a channel to forecast</legend>
              <div className="-mx-5 border-t border-line lg:-mx-6">
                {list.map((p) => {
                  const on = p.channel.id === channel.id;
                  return (
                    <label key={p.channel.id} className={cx("block border-b border-line px-5 py-3.5 transition-colors has-focus-visible:outline-3 has-focus-visible:-outline-offset-4 has-focus-visible:outline-act lg:px-6", on ? cx("text-ink", colour) : "hover:bg-inset")}>
                      <input type="radio" name="channel" className="sr-only" checked={on} onChange={() => setPicked(p.channel.id)} />
                      <span className="block text-[1.4rem] font-[850] leading-tight tracking-[-0.01em] [font-stretch:78%]">{p.channel.name}</span>
                      <span className="mt-0.5 flex items-center gap-1.5"><GrainMark chaff={goodGrains(p.forecast) < 25} />{goodGrains(p.forecast)} of 50 tests make money</span>
                      <span className="type-small block">
                        About {p.forecast.returnPerUnit.mid.toFixed(1)} back per 1 over time{p.stopped ? ". You stopped this one" : p.forecast.learned ? ", using your results" : p.guessed ? ", partly our guess" : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {list.some((p) => p.guessed) && <p className="type-small mt-4 text-soft">Where a figure is our guess, the channel has to look much better before we put it first.</p>}
            <Field label="Budget for the test" className="mt-6" help={`${m(option.testBudget)} is enough to learn something.`}>
              {(p) => <NumberInput {...p} value={budget} unit={{ before: symbolOf(w.currency) }} onValue={setBudget} />}
            </Field>
            {w.monthlyBudget > 0 && budget > w.monthlyBudget && (
              <Note kind="warn" className="mt-3">That is {number(budget / w.monthlyBudget)} times your monthly budget. A smaller test may end without an answer, so save up or pick something that costs hours.</Note>
            )}
          </div>
        </div>

        <div className={cx("col-[2]! px-5 pb-10 pt-8 transition-colors duration-500 max-lg:[grid-column:full]! sm:px-10 lg:pt-10", colour)}>
          <h3 className="type-poster max-w-[15ch]">{good === 0 ? "None of 50 futures make" : good === 1 ? "1 of 50 futures makes" : `${good} of 50 futures make`} money</h3>
          <p className="measure mb-8 mt-4 text-[1.1rem]">{channelWhy(channel, w.model)}</p>
          <Grains pour values={f.grains} mark={0} good="above" floor={-budget} format={m} height={360} markLabel="Break even" goodLabel="make money" badLabel="lose money"
            summary={`Fifty equally likely results of spending ${m(budget)} on ${channel.name}. ${good} make money. The middle result is ${m(f.profit.mid)}.`} />
          <dl className="mt-9 grid gap-x-10 gap-y-6 border-t-2 border-ink pt-6 sm:grid-cols-3">
            {[
              [`Cost of one ${model.event.one}`, m(f.costPerEvent.mid), `Likely ${m(f.costPerEvent.low)} to ${m(f.costPerEvent.high)}`],
              [model.id === "store" ? "Orders you would get" : `New ${model.customer.many}`, number(Math.round(f.customers.mid)), `Likely ${number(Math.round(f.customers.low))} to ${number(Math.round(f.customers.high))}`],
              ["Back for every 1 spent, over time", f.returnPerUnit.mid.toFixed(1), `Likely ${f.returnPerUnit.low.toFixed(1)} to ${f.returnPerUnit.high.toFixed(1)}`],
            ].map(([label, figure, range]) => (
              <div key={label}>
                <dt className="font-[650]">{label}</dt>
                <dd className="type-figure mt-1.5">{figure}</dd>
                <dd className="mt-1">{range}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <ButtonLink href={`/app/bets/new?channel=${channel.id}&cap=${budget}&for=${w.id}`} look={plan.stance === "fix-first" ? "plain" : "main"}>Set up this bet</ButtonLink>
            {plan.stance === "fix-first" && <span>You can still run it. Keep the cap small.</span>}
          </div>
          <GrainTable values={f.grains} format={m} what="Money made or lost" />
          <details className="type-small mt-2">
            <summary className="link w-fit font-[650]">Where these numbers come from</summary>
            <div className="relative mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="Where the numbers come from">
              <table className="w-full sm:min-w-[32rem]">
                <thead><tr className="border-b-2 border-ink text-left"><th scope="col" className="py-1.5 pr-3 font-[600]">Step</th><th scope="col" className="pr-3 font-[600]">Low</th><th scope="col" className="pr-3 font-[600]">Middle</th><th scope="col" className="pr-3 font-[600]">High</th><th scope="col" className="font-[600] max-sm:hidden">Source</th></tr></thead>
                <tbody>
                  {model.stages.map((s) => {
                    const x = stages[s.key]!;
                    const src = SOURCES[x.source];
                    const from = <>{x.own ? (w.numbers[s.key]?.sure ? "You measured it" : "Your guess") : src.url ? <a className="link" href={src.url} target="_blank" rel="noreferrer">{src.publisher}</a> : src.title}{!x.own && x.borrowed && <span className="type-small block max-w-[26ch] text-soft">{x.note}</span>}</>;
                    return (
                      <tr key={s.key} className="border-b border-line align-top last:border-0">
                        <th scope="row" className="py-2 pr-3 text-left font-[600]">{s.label}<span className="type-small mt-0.5 block font-normal sm:hidden">{from}</span></th>
                        {[x.low, x.mid, x.high].map((v, i) => <td key={i} className="py-2 pr-3">{showStage(s.kind, v, w.currency)}</td>)}
                        <td className="py-2 max-sm:hidden">{from}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {channel.mood && model.id !== "mobile" && <p className="mt-2 max-w-prose text-soft">People from {channel.name} {channel.mood === "searching" ? "are looking for you, so your usual rates are lowered only slightly" : "were not looking for you, so your usual rates are lowered by about a third"}{channel.colder ? ", and a little more because nobody publishes how these visitors act" : ""}. That discount is our judgement. <Link className="link" href="/how-it-decides">How it decides</Link></p>}
              {f.learned && <p className="mt-2 text-soft">The cost of one {model.event.one} already leans on your own bets on this channel.</p>}
            </div>
          </details>
        </div>
      </section>

      <Leaks />
      <Gaps />
      <Effort />
    </>
  );
}

function Leaks() {
  const { w, m } = useBusiness();
  const plan = usePlan();
  const list = levers(toBusiness(w), plan.pick.channel).filter((l) => l.gain > 1.02);
  const top = list[0]?.gain ?? 1;
  if (!list.length) return null;
  return (
    <section id="leaks" aria-labelledby="leaks-h" className="mt-20">
      <h2 id="leaks-h" className="type-title">What is holding you back</h2>
      <p className="measure mt-3 text-[1.1rem] text-soft">Each step, brought up to a good level on its own, and how much more the same spend would bring back.</p>
      <div className="mt-7 divide-y divide-line border-b border-line border-t-2 border-t-ink">
        {list.map((l, i) => (
          <details key={l.key} open={i === 0} className="group">
            <summary className="grid items-center gap-x-6 gap-y-1 py-5 sm:grid-cols-[16rem_1fr_9rem_1.25rem]">
              <span className="type-head">{l.def.label}</span>
              <span className="flex items-center gap-3">
                <span aria-hidden className="block h-7 bg-act" style={{ width: `${Math.max(2, ((l.gain - 1) / (top - 1)) * 68)}%` }} />
                <span className="text-[1.3rem] font-[850] [font-stretch:78%]">+{Math.round((l.gain - 1) * 100)}%</span>
              </span>
              <span className="type-small text-soft">{showStage(l.def.kind, l.now, w.currency)} to {showStage(l.def.kind, l.good, w.currency)}</span>
              <svg aria-hidden viewBox="0 0 12 8" className="w-3 fill-none stroke-soft stroke-2 transition-transform group-open:rotate-180 max-sm:hidden"><path d="m1 1.5 5 5 5-5" /></svg>
            </summary>
            <div className="measure pb-6">
              <h3 className="font-[680]">{l.def.fix.title}</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">{l.def.fix.steps.map((s) => <li key={s}>{s}</li>)}</ul>
              {!l.own && l.def.scope !== "traffic" && <p className="type-small mt-3 text-soft">Based on a benchmark, not your number. <Link className="link" href="/app/numbers">Add yours</Link> before you act on this.</p>}
              {l.def.kind === "money" && l.def.scope === "traffic" && <p className="type-small mt-3 text-soft">Good means {m(l.good)} or less.</p>}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function Gaps() {
  const { w, model } = useBusiness();
  const plan = usePlan();
  const list = unknowns(toBusiness(w), plan.pick.channel, learnedByChannel(w)[plan.pick.channel.id]).slice(0, 3).filter((u) => u.share > 0.08);
  return (
    <section aria-labelledby="gaps" className="mt-20">
      <h2 id="gaps" className="type-title">What would make this sharper</h2>
      <p className="measure mt-3 text-[1.1rem] text-soft">Most of the spread in your forecast comes from not knowing these.</p>
      <ul className="mt-5 grid gap-x-10 gap-y-6 md:grid-cols-3">
        {list.map((u) => (
          <li key={u.key} className="border-t-2 border-ink pt-3">
            <p className="type-poster">{percent(u.share, 0)}</p>
            <p className="font-[620]">of the doubt is {u.learned ? `what one ${model.event.one} costs you` : `“${u.def.label.toLowerCase()}”`}</p>
            <p className="mt-1.5 text-soft">
              {u.learned ? "Your own bets have started to answer this. Each result you log narrows it further."
                : u.def.scope === "traffic" ? "Only a real test can tell you this one. That is what the first bet is for."
                : w.numbers[u.key]?.sure ? "You have measured it. What is left is ordinary month-to-month swing."
                : <>{u.def.help} <Link className="link" href="/app/numbers">{u.own ? "Swap the guess for the real figure" : "Add it"}</Link></>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Effort() {
  const { w, model, m } = useBusiness();
  const plan = usePlan();
  const learned = learnedByChannel(w);
  return (
    <section aria-labelledby="effort" className="mt-20">
      <h2 id="effort" className="type-title">Things that cost hours, not money</h2>
      <p className="measure mt-3 text-[1.1rem] text-soft">No forecast here, on purpose. Results depend on you, and we found no public figures worth trusting. Try one and log it as a bet. Your own cost per {model.event.one} then shows here, next to the rest.</p>
      <div className="mt-7 divide-y divide-line border-b border-line border-t-2 border-t-ink">
        {plan.effort.map((c) => {
          const l = learned[c.id];
          return (
            <details key={c.id} className="group">
              <summary className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
                <span className="measure flex-1 basis-72"><span className="type-head block">{c.name}</span><span className="block text-soft">{channelWhy(c, w.model)}</span></span>
                <span className="type-small text-soft">
                  {l && l.conversions > 0 ? <strong className="text-ink">{m(l.cost / l.conversions)} per {model.event.one} so far</strong> : `About ${count(c.hours, "hour", "hours")} over ${count(Math.round(c.minDays / 7), "week", "weeks")}`}
                </span>
              </summary>
              <div className="measure pb-6">
                <ol className="list-decimal space-y-1.5 pl-5">{c.setup.map((s) => <li key={s}>{s}</li>)}</ol>
                <ButtonLink look="plain" small className="mt-4" href={`/app/bets/new?channel=${c.id}`}>Set up this bet</ButtonLink>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
