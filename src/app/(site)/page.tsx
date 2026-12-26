import type { Metadata } from "next";
import Link from "next/link";
import { MoneyGrains } from "@/components/site/money-grains";
import { Demo } from "@/components/site/demo";
import { Film } from "@/components/site/film";
import { ButtonLink } from "@/components/ui";
import { verdictField, verdictWord } from "@/components/verdict-word";
import { cx } from "@/lib/cx";
import { CALIBRATION } from "@/lib/engine/calibration";
import { forecast } from "@/lib/engine/forecast";
import { judge } from "@/lib/engine/verdict";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const BETS = [
  { name: "Search ads for burst pipes", said: "9 enquiries for $310, against a limit of $60 each.", next: "Raise the budget by a fifth, then judge it again.", v: { cost: 310, conversions: 9, targetCost: 60, cap: 600, daysRunning: 11 } },
  { name: "Boosted posts on Facebook", said: "1 enquiry for $240, against the same limit.", next: "Stop now and keep the $360 you had not spent.", v: { cost: 240, conversions: 1, targetCost: 60, cap: 600, daysRunning: 9 } },
  { name: "Ads for bathroom refits", said: "3 enquiries for $190. That could still be luck.", next: "Leave it alone. Touching it now restarts the test.", v: { cost: 190, conversions: 3, targetCost: 60, cap: 600, daysRunning: 6 } },
];

const TRUTH: Record<number, string> = { 0.5: "Half your limit", 0.7: "30% under it", 1: "Right on it", 1.4: "40% over it", 2: "Double it" };

const REST: [string, string, string][] = [
  ["Your biggest leak", "It checks every step from click to repeat sale and names the one worth fixing first. Often that is slow replies, not ads.", "/app/forecast"],
  ["Things that cost hours, not money", "Referrals, partners, creators, communities and festivals, each with the smallest version you can try this week.", "/app/bets/new"],
  ["Studio", "Write ads, store pages, emails and pitches inside the real character limits, with a live preview and a check for claims you cannot prove.", "/app/studio"],
  ["Launch plan", "Pick a date and get every task with its own deadline, ready for your calendar. Steam sales and Next Fest dates are already in.", "/app/launch"],
  ["Links and QR codes", "Tag each link so you can tell afterwards which poster, video or post brought people in.", "/app/links"],
  ["Reports", "One page for a partner, client or publisher: what you tried, what it cost, what you learned.", "/app/report"],
];

/** The advert the opening film is about. The numbers are the ones the demo starts with. */
const SPEND = 900;
const PLUMBER = { model: "leads", variant: "home-home-improvement", fx: 1, targetReturn: 1.5, numbers: { price: { value: 450, sure: false }, margin: { value: 0.55, sure: false }, repeat: { value: 1.4, sure: false }, close: { value: 0.4, sure: false } } } as const;

export default function Home() {
  const film = forecast(PLUMBER, "google-search", SPEND)!;
  const game = forecast({ model: "steam", fx: 1, targetReturn: 1.5, numbers: { price: { value: 15, sure: true } } }, "meta", 500)!;
  const gameWins = game.grains.filter((g) => g > 0).length;
  return (
    <>
      <Film values={film.grains} spend={SPEND} what={`$${SPEND} on Google Search ads for a small plumbing business.`} />
      <Demo />

      <section aria-labelledby="stop" className="full pb-10 pt-20 sm:pb-14 sm:pt-32">
        <h2 id="stop" className="type-poster max-w-[15ch]">Then it tells you when to stop</h2>
        <p className="measure mt-6 text-[1.2rem]">
          Before you spend, you set the most you will risk and the most one enquiry may cost. Type in results as they come. Thresh works out whether you have a winner, a loser or luck.
        </p>
      </section>
      <div className="grid [grid-column:full] lg:grid-cols-3">
        {BETS.map((b) => {
          const v = judge(b.v);
          return (
            <article key={b.name} className={cx("flex min-h-[36rem] flex-col justify-between gap-8 overflow-clip px-5 py-9 sm:px-10 sm:py-12", verdictField(v.kind))}>
              <div>
                <p className="text-[clamp(4.5rem,8.2vw,9rem)] font-[900] leading-[0.82] tracking-[-0.025em] text-title [font-stretch:75%] lg:min-h-[1.64em]">{verdictWord(v.kind)}</p>
                <h3 className="mt-6 text-[1.3rem] font-[750]">{b.name}</h3>
                <p className="mt-1 max-w-[30ch] text-[1.1rem]">{b.said}</p>
              </div>
              <div>
                <MoneyGrains mini pour values={v.grains} mark={b.v.targetCost} good="below" floor={0} markLabel="" goodLabel="" badLabel="" height={150}
                  summary={`${Math.round(v.probGood * 50)} of 50 likely true costs are under the $60 limit.`} />
                <p className="mt-5 border-t-2 border-ink pt-4 text-[1.1rem] font-[650]">{b.next}</p>
              </div>
            </article>
          );
        })}
      </div>

      <section aria-labelledby="wrong" className="full field-dusk py-20 sm:py-32">
        <div className="grid items-end gap-x-16 gap-y-8 lg:grid-cols-[1.5fr_1fr]">
          <h2 id="wrong" className="type-poster max-w-[14ch]">It will be wrong sometimes. Here is how often.</h2>
          <div>
            <p className="text-[1.15rem]">We ran the rule on 25,000 made-up campaigns where we knew the right answer. One that costs twice your limit still gets through 1 time in 100. A great one gets stopped just as rarely.</p>
            <ButtonLink href="/how-it-decides" look="plain" className="mt-6">Read the full method</ButtonLink>
          </div>
        </div>
        <table className="mt-14 block sm:table sm:w-full">
          <caption className="block text-left font-[700] sm:table-caption">What the rule said, out of 100 campaigns</caption>
          <thead className="sr-only"><tr><th scope="col">True cost</th><th scope="col">Scale it</th><th scope="col">No clear answer</th><th scope="col">Stop</th></tr></thead>
          <tbody className="mt-4 block">
            {CALIBRATION.map((r) => (
              <tr key={r.truth} className="grid grid-cols-1 items-center gap-x-6 border-t border-line py-3 sm:grid-cols-[11rem_1fr]">
                <th scope="row" className="type-head py-1 text-left">{TRUTH[r.truth]}</th>
                <td className="contents"><span className="sr-only">{r.scale}</span></td>
                <td className="contents"><span className="sr-only">{100 - r.scale - r.stop}</span></td>
                <td className="flex h-16 font-[850] [font-stretch:78%]">
                  <span className="sr-only">{r.stop}</span>
                  {([["go", r.scale, "Scale"], ["wait", 100 - r.scale - r.stop, ""], ["stop", r.stop, "Stop"]] as const).map(([f, n, word]) => (
                    <span key={f} aria-hidden className={cx("flex items-center overflow-hidden text-[1.4rem] text-title", `field-${f}`, n >= 8 && "px-3")} style={{ width: `${n}%` }}>{n >= 8 && <>{n}{word && n >= 20 && <span className="ml-2 max-sm:hidden">{word}</span>}</>}</span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-5 text-soft">Pink is no clear answer yet. Most marketing tools never show you this table. Ask them for it.</p>
      </section>

      <section aria-labelledby="game" className="full field-stop overflow-clip py-20 sm:py-32">
        <h2 id="game" className="type-poster max-w-[14ch]">Selling a game? Start with the bad news.</h2>
        <div className="mt-10 grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,27rem)_1fr]">
          <div>
            <p className="text-[1.2rem]">
              Put $500 of Facebook ads behind a $15 game and {gameWins === 0 ? "not one of these futures" : `${gameWins} of these futures`} makes the money back. Thresh says so on day one, then points you at what more often moves wishlists: a demo, the right festivals and creators who already play your genre.
            </p>
            <ButtonLink href="/examples" className="mt-7">Open the example game</ButtonLink>
          </div>
          <MoneyGrains pour values={game.grains} mark={0} good="above" floor={-500} markLabel="Break even" height={380}
            goodLabel="make money" badLabel="lose money"
            summary={`Fifty equally likely results of spending $500 on Facebook ads for a $15 Steam game. ${gameWins} make money.`} />
        </div>
      </section>

      <section aria-labelledby="more" className="full py-20 sm:py-32">
        <h2 id="more" className="type-poster">What else is in it</h2>
        <dl className="mt-10 border-t-2 border-ink">
          {REST.map(([t, d, href]) => (
            <div key={t} className="group relative grid items-baseline gap-x-14 gap-y-2 border-b border-line py-6 transition-colors sm:py-7 lg:grid-cols-[1fr_1fr]">
              <dt className="type-title transition-transform duration-500 ease-spring group-hover:translate-x-3"><Link href={href} className="after:absolute after:inset-0">{t}</Link></dt>
              <dd className="text-[1.1rem] text-soft">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="start" className="full field-go relative overflow-hidden pb-16 pt-20 sm:pb-24 sm:pt-32">
        <h2 id="start" className="type-hero max-w-[9ch]">Start with the numbers you have</h2>
        <div className="mt-10 grid items-start gap-x-16 gap-y-12 lg:grid-cols-2">
          <div>
            <p className="max-w-[34rem] text-[1.25rem]">
              About three minutes. Guesses are fine, and marked as guesses. No account, and your numbers stay in this browser unless you choose to sync them.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/app/setup">Set up my business</ButtonLink>
              <ButtonLink href="/examples" look="plain">Look around an example first</ButtonLink>
            </div>
          </div>
          <div className="border-t-2 border-ink pt-5">
            <h3 className="type-head">What it will not do</h3>
            <ul className="mt-4 space-y-3 text-[1.05rem]">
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
