import type { Metadata } from "next";
import Link from "next/link";
import { CALIBRATION, SMALL_CAP, SPLIT_FALSE_WINNER } from "@/lib/engine/calibration";
import { COLDNESS } from "@/lib/engine/forecast";
import { SPLIT_SURE, SPLIT_SURE_EARLY } from "@/lib/engine/stats";
import { IMPULSE_PRICE, UNPROVEN } from "@/lib/engine/channels";
import { GUESS_MARGIN, TEST_FLOOR_USD } from "@/lib/engine/plan";
import { MIN_CONVERSIONS_TO_SCALE, MIN_DAYS_TO_SCALE, STOP_FLOOR, SURE } from "@/lib/engine/verdict";

export const metadata: Metadata = {
  title: "How it decides",
  description: "The rules behind every forecast and verdict in Thresh, and how often they are wrong.",
  alternates: { canonical: "/how-it-decides" },
};

const pct = (v: number) => `${Math.round(v * 100)}%`;
const truth = (t: number) => (t === 1 ? "Costs exactly your limit" : t < 1 ? `Costs ${pct(1 - t)} less than your limit` : t === 2 ? "Costs twice your limit" : `Costs ${pct(t - 1)} more than your limit`);
const COLD_ROWS = [
  ["Searching for you, click to action", COLDNESS.searching.convert], ["Searching for you, action to sale", COLDNESS.searching.close],
  ["Scrolling past you, click to action", COLDNESS.browsing.convert], ["Scrolling past you, action to sale", COLDNESS.browsing.close],
] as const;

export default function Page() {
  return (
    <div className="wrap pt-8 sm:pt-14">
      <h1 className="type-title max-w-[20ch]">How it decides, and how often it is wrong</h1>
      <p className="measure mt-4 text-[1.0625rem] text-soft">A tool that tells you where to put your money should show its working. This page is generated from the same code the app runs on.</p>

      <section aria-labelledby="wrong" className="mt-12">
        <h2 id="wrong" className="type-title">How often it is wrong</h2>
        <p className="measure mt-3 text-soft">We simulated 5,000 campaigns for each row, where we knew the true cost and the rule did not. It checked the results every day for 28 days, with a budget of ten times the limit.</p>
        <div className="panel mt-6 p-5 sm:p-8">
          <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 font-[600]">
            <span className="flex items-center gap-2"><i aria-hidden className="size-4 rounded-[3px] bg-wheat" />Said scale</span>
            <span className="flex items-center gap-2"><i aria-hidden className="size-4 rounded-[3px] bg-line" />No clear answer</span>
            <span className="flex items-center gap-2"><i aria-hidden className="size-4 rounded-[3px] bg-ink" />Said stop</span>
          </div>
          <ul className="space-y-5">
            {CALIBRATION.map((r) => {
              const open = 100 - r.scale - r.stop;
              return (
                <li key={r.truth}>
                  <p className="mb-1.5 flex flex-wrap justify-between gap-x-4"><strong>{truth(r.truth)}</strong><span className="text-soft">Scale {r.scale}%, unclear {open}%, stop {r.stop}%</span></p>
                  <div aria-hidden className="flex h-6 gap-0.5">
                    <span className="rounded-l-[4px] bg-wheat" style={{ width: `${r.scale}%` }} /><span className="bg-line" style={{ width: `${open}%` }} /><span className="rounded-r-[4px] bg-ink" style={{ width: `${r.stop}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="measure mt-6 space-y-3">
          <p>So a campaign that costs twice your limit is told to scale about {CALIBRATION[4].scale}% of the time, and one that costs half your limit is told to stop about {CALIBRATION[0].stop}% of the time.</p>
          <p>The weak spot is the middle. When the true cost sits right on your limit, it says scale {CALIBRATION[2].scale}% of the time and stop {CALIBRATION[2].stop}% of the time. Neither costs you much, because at the limit both are nearly right. Checking every day also makes errors more common than the 90% in each verdict suggests, and these figures include that.</p>
          <p>Those figures assume a cap of ten times your limit. With a small cap there is less evidence, so expect more bets to end unclear: at three times the limit, a campaign that costs half your limit is told to scale about {SMALL_CAP.scale}% of the time instead of {CALIBRATION[0].scale}%.</p>
          <p>Real campaigns are messier than simulated ones. Prices move, ads wear out and tracking misses things. Expect it to do somewhat worse than this.</p>
        </div>
      </section>

      <section aria-labelledby="verdict" className="mt-16">
        <h2 id="verdict" className="type-title">The verdict on a bet</h2>
        <p className="measure mt-3 text-soft">You set the most one customer action may cost before you start. The rule then asks what the true cost probably is, given what you spent and what came back.</p>
        <dl className="mt-6 grid gap-x-12 gap-y-6 md:grid-cols-2">
          {[
            ["Scale it", `At least ${pct(SURE)} likely to be within your limit, with ${MIN_CONVERSIONS_TO_SCALE} or more results over ${MIN_DAYS_TO_SCALE} or more days. If the cap runs out sooner, it says “run it longer” instead.`],
            ["Stop", `At least ${pct(SURE)} likely to be over your limit, once you have spent ${STOP_FLOOR} times the limit. Work that costs hours also gets the weeks it needs before we call it.`],
            ["Keep running", "Not sure enough yet, and there is still room under your cap."],
            ["Unclear", "The cap is used up without a sure answer. We do not round it up to a win."],
          ].map(([t, d]) => <div key={t} className="border-t-2 border-ink pt-3"><dt className="type-head">{t}</dt><dd className="mt-1">{d}</dd></div>)}
        </dl>
        <p className="measure mt-6">Nobody can raise the limit once a bet is running. If you correct your numbers and a customer turns out to be worth less, the limit comes down, and the bet says so.</p>
        <p className="measure mt-3">Verdicts use only your own results. Industry figures shape forecasts, but they are never allowed to end your bet.</p>
      </section>

      <section aria-labelledby="forecast" className="mt-16">
        <h2 id="forecast" className="type-title">The 50 grains</h2>
        <div className="measure mt-3 space-y-3">
          <p>Each number in your business gets a low, middle and high value. If you measured it, the range is narrow. If you guessed, it is wide. If you skipped it, we use a <Link href="/benchmarks" className="link">published figure</Link> with a wide range.</p>
          <p>We draw 4,000 combinations, work out the money made or lost in each, sort them, and show 50 evenly spaced ones. If 32 grains are gold, about 32 in 50 of those combinations made money. Sales arrive in whole numbers, so luck with small budgets is part of the picture too.</p>
          <p>Once you log results on a channel, we keep the combinations that explain them and drop the ones that do not. One day of clicks changes little. After a handful of sales or sign-ups, your results outweigh any benchmark.</p>
        </div>
      </section>

      <section aria-labelledby="compare" className="mt-16">
        <h2 id="compare" className="type-title">Comparing two versions</h2>
        <div className="measure mt-3 space-y-3">
          <p>We work out how many people need to see each version before a gap of a quarter would show. Once you have that many, it takes {pct(SPLIT_SURE)} certainty to name a winner. Before that it takes {(SPLIT_SURE_EARLY * 100).toFixed(1)}%, so only a very obvious gap counts early.</p>
          <p>That is stricter than most tools, on purpose. We simulated two versions that were exactly the same, checked 20 times along the way. This rule named a false winner {SPLIT_FALSE_WINNER}% of the time. A plain 90% rule, checked daily, does it more than half the time.</p>
        </div>
      </section>

      <section aria-labelledby="judgement" className="mt-16">
        <h2 id="judgement" className="type-title">Where we used our own judgement</h2>
        <p className="measure mt-3 text-soft">Some things have no public figure we trust. These are ours, and you should know which they are.</p>
        <h3 className="type-head mt-7">People from ads buy less often than your usual visitors</h3>
        <p className="measure mt-1">So your own rates are multiplied by these before an ad forecast. Your real results replace them.</p>
        <div className="relative mt-3 max-w-2xl overflow-x-auto" tabIndex={0} role="region" aria-label="Multipliers">
          <table className="w-full whitespace-nowrap tabular-nums [&_td]:pl-3 [&_th:not(:first-child)]:pl-3">
            <thead><tr className="type-small border-b border-edge text-right text-soft"><th scope="col" className="py-2 text-left font-[600]">Who, and which step</th><th scope="col" className="font-[600]">Low</th><th scope="col" className="font-[600]">Middle</th><th scope="col" className="font-[600]">High</th></tr></thead>
            <tbody>{COLD_ROWS.map(([label, v]) => <tr key={label} className="border-b border-line text-right"><th scope="row" className="whitespace-normal py-2.5 text-left font-[500]">{label}</th>{v.map((n, i) => <td key={i}>× {n}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <ul className="measure mt-7 list-disc space-y-2 pl-5">
          <li>Nobody publishes how often people who arrive from TikTok or Reddit ads go on to act. We start from the figure for Facebook and Instagram and take off {pct(1 - UNPROVEN)}. For shops on TikTok we take off more as the price climbs above ${IMPULSE_PRICE}, because people there buy on impulse.</li>
          <li>Where a click price or a response rate is our own guess, or borrowed from other industries, that channel has to look {GUESS_MARGIN} times as good before we put it first.</li>
          <li>Some industries have no published figure for Facebook leads. We take the average of all industries and adjust it by how dear an enquiry is in yours on Google. The forecast says so when it happens.</li>
          <li>A test budget is never suggested below about ${TEST_FLOOR_USD}. Ad platforms need some data before they settle.</li>
          <li>A number you measured is treated as right to within about 15%. A guess, to within about 60%.</li>
          <li>For mobile games, we assume that after day 30 the number still playing halves each time the days double. Published figures between day 7 and day 30 fall at about that rate.</li>
          <li>Things that cost hours, such as referrals or short videos, get no forecast. Results depend on you, and we found no figures worth trusting.</li>
        </ul>
      </section>

      <section aria-labelledby="cannot" className="mt-16">
        <h2 id="cannot" className="type-title">What it cannot see</h2>
        <ul className="measure mt-4 list-disc space-y-2 pl-5">
          <li>Sales your tracking missed, such as someone who saw the ad and phoned a week later.</li>
          <li>People who would have bought anyway. This matters most for ads on your own name.</li>
          <li>Whether your product is good, or your season is ending.</li>
          <li>Any market where clicks cost very different amounts from the US, where most benchmarks come from.</li>
        </ul>
      </section>
    </div>
  );
}
