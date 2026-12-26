import type { Metadata } from "next";
import { MoneyGrains } from "@/components/site/money-grains";
import { Demo } from "@/components/site/demo";
import { ButtonLink } from "@/components/ui";
import { VerdictWord } from "@/components/verdict-word";
import { CALIBRATION } from "@/lib/engine/calibration";
import { forecast } from "@/lib/engine/forecast";
import { judge } from "@/lib/engine/verdict";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const BETS = [
  { name: "Search ads for burst pipes", said: "9 enquiries for $310, against a limit of $60 each.", next: "Raise the budget by a fifth, then judge it again.", v: { cost: 310, conversions: 9, targetCost: 60, cap: 600, daysRunning: 11 } },
  { name: "Boosted posts on Facebook", said: "1 enquiry for $240, against the same limit.", next: "Stop now and keep the $360 you had not spent.", v: { cost: 240, conversions: 1, targetCost: 60, cap: 600, daysRunning: 9 } },
  { name: "Ads for bathroom refits", said: "3 enquiries for $190. That could still be luck.", next: "Leave it alone. Touching it now restarts the test.", v: { cost: 190, conversions: 3, targetCost: 60, cap: 600, daysRunning: 6 } },
];

const REST: [string, string][] = [
  ["Your biggest leak", "It checks every step from click to repeat sale and names the one worth fixing first. Often that is slow replies, not ads."],
  ["Things that cost hours, not money", "Referrals, partners, creators, communities and festivals, each with the smallest version you can try this week."],
  ["Studio", "Write ads, store pages, emails and pitches inside the real character limits, with a live preview and a check for claims you cannot prove."],
  ["Launch plan", "Pick a date and get every task with its own deadline, ready for your calendar. Steam sales and Next Fest dates are already in."],
  ["Links and QR codes", "Tag each link so you can tell afterwards which poster, video or post brought people in."],
  ["Reports", "One page for a partner, client or publisher: what you tried, what it cost, what you learned."],
];

export default function Home() {
  const game = forecast(
    { model: "steam", fx: 1, targetReturn: 1.5, numbers: { price: { value: 15, sure: true } } }, "meta", 500,
  )!;
  const gameWins = game.grains.filter((g) => g > 0).length;
  return (
    <>
      <section className="wrap pt-8 sm:pt-14">
        <h1 className="type-hero max-w-[20ch]">See how your marketing could turn out before you pay for it</h1>
        <p className="measure mt-5 text-[1.15rem] text-soft sm:text-[1.25rem]">
          Each grain below is one of 50 equally likely results. Gold ones make money. Change the sentence and watch where they land.
        </p>
        <div className="mt-8 sm:mt-10"><Demo /></div>
      </section>

      <section className="wrap mt-20 sm:mt-28">
        <h2 className="type-title max-w-[22ch]">Then it tells you when to stop</h2>
        <p className="measure mt-3 text-[1.0625rem] text-soft">
          Before you spend, you set the most you will risk and the most a customer enquiry may cost. Type in results as they come. Thresh works out whether you are looking at a winner, a loser or luck.
        </p>
        <div className="panel mt-8 divide-y divide-line">
          {BETS.map((b) => {
            const v = judge(b.v);
            return (
              <article key={b.name} className="grid items-center gap-x-8 gap-y-4 px-5 py-6 sm:px-8 md:grid-cols-[1fr_12rem_17rem]">
                <div>
                  <h3 className="type-sub">{b.name}</h3>
                  <p className="mt-0.5 text-soft">{b.said}</p>
                </div>
                <MoneyGrains mini values={v.grains} mark={b.v.targetCost} good="below" floor={0} markLabel="" goodLabel="" badLabel=""
                  summary={`${Math.round(v.probGood * 50)} of 50 likely true costs are under the $60 limit.`} />
                <div>
                  <VerdictWord kind={v.kind} />
                  <p className="mt-2">{b.next}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="wrap mt-20 grid gap-x-14 gap-y-8 sm:mt-28 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <h2 className="type-title">It will be wrong sometimes. Here is how often.</h2>
          <p className="mt-3 text-[1.0625rem] text-soft">
            We ran the rule on 25,000 made-up campaigns where we knew the right answer. A campaign that costs twice your limit still gets through 1 time in 100. A great one gets stopped just as rarely.
          </p>
          <p className="mt-3 text-[1.0625rem] text-soft">Most marketing tools never show you this number. Ask them for it.</p>
          <ButtonLink href="/how-it-decides" look="plain" className="mt-5">Read the full method</ButtonLink>
        </div>
        <div className="panel relative overflow-x-auto p-5 sm:p-7" tabIndex={0} role="region" aria-label="How often the rule is right">
          <table className="w-full">
            <caption className="mb-3 text-left font-[650]">What the rule said, out of 100 campaigns</caption>
            <thead>
              <tr className="type-small border-b border-edge text-left text-soft">
                <th scope="col" className="pb-2 font-[600]">True cost</th>
                <th scope="col" className="pb-2 font-[600]">Scale it</th>
                <th scope="col" className="pb-2 font-[600]">Stop</th>
                <th scope="col" className="pb-2 text-right font-[600]">Neither</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {CALIBRATION.map((r) => (
                <tr key={r.truth} className="border-b border-line last:border-0">
                  <th scope="row" className="py-3 pr-3 text-left font-[600]">{r.truth === 0.5 ? "Half your limit" : r.truth === 2 ? "Double your limit" : r.truth === 1 ? "Right on it" : r.truth < 1 ? "30% under" : "40% over"}</th>
                  {(["scale", "stop"] as const).map((k) => (
                    <td key={k} className="w-[27%] py-3 pr-2 sm:w-[30%] sm:pr-4">
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="block h-3 rounded-r-[3px]" style={{ width: `${r[k] * 0.62}%`, minWidth: 2, background: k === "scale" ? "var(--good)" : "var(--bad)" }} />
                        {r[k]}
                      </span>
                    </td>
                  ))}
                  <td className="py-3 text-right text-soft">{100 - r.scale - r.stop}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-20 bg-panel py-14 sm:mt-28 sm:py-20">
        <div className="wrap grid items-center gap-x-14 gap-y-8 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <h2 className="type-title">Selling a game? Start with the bad news.</h2>
            <p className="mt-3 text-[1.0625rem] text-soft">
              Put $500 of Facebook ads behind a $15 game and {gameWins === 0 ? "not one of these futures" : `${gameWins} of these futures`} makes the money back. Thresh says so on day one, then points you at what more often moves wishlists: a demo, the right festivals and creators who already play your genre.
            </p>
            <ButtonLink href="/examples" look="plain" className="mt-5">Open the example game</ButtonLink>
          </div>
          <MoneyGrains values={game.grains} mark={0} good="above" floor={-500} markLabel="Break even" height={200}
            goodLabel="make money" badLabel="lose money"
            summary={`Fifty equally likely results of spending $500 on Facebook ads for a $15 Steam game. ${gameWins} make money.`} />
        </div>
      </section>

      <section className="wrap mt-20 sm:mt-28">
        <h2 className="type-title">What else is in it</h2>
        <dl className="mt-7 grid gap-x-14 gap-y-7 sm:grid-cols-2">
          {REST.map(([t, d]) => (
            <div key={t} className="border-t-2 border-ink pt-3">
              <dt className="type-head">{t}</dt>
              <dd className="mt-1.5 text-soft">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap mt-20 sm:mt-28">
        <div className="grid gap-x-14 gap-y-8 rounded-panel bg-[#14233b] px-6 py-10 text-[#edf3f9] sm:px-12 sm:py-14 lg:grid-cols-2">
          <div>
            <h2 className="type-title">Start with the numbers you have</h2>
            <p className="mt-3 text-[1.0625rem] text-[#c4d1e2]">
              About three minutes. Guesses are fine, and marked as guesses. No account, and your numbers stay in this browser unless you choose to sync them.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/app/setup" className="!bg-wheat !text-[#14233b] hover:!bg-[#ffd069]">Set up my business</ButtonLink>
              <ButtonLink href="/examples" look="plain" className="!border-[#7f95b5] !bg-transparent !text-[#edf3f9] hover:!bg-[#223553]">Look around an example first</ButtonLink>
            </div>
          </div>
          <div>
            <h3 className="type-head">What it will not do</h3>
            <ul className="mt-3 space-y-2.5 text-[#c4d1e2]">
              <li>Post, send or spend anything for you. You run the ads and type in or import the results.</li>
              <li>Make up a forecast for things nobody has good data on. It says so and suggests a cheap way to find out.</li>
              <li>Promise results. The starting figures are mostly from US campaigns, and yours will differ.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
