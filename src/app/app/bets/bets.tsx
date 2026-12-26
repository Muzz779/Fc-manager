"use client";
import { BetRow } from "@/components/app/bet-row";
import { ButtonLink, Empty, PageHead } from "@/components/ui";
import { count } from "@/lib/format";
import { useWorkspace } from "@/lib/store";

export function Bets() {
  const { bets } = useWorkspace();
  const newest = [...bets].sort((a, b) => b.start.localeCompare(a.start));
  const running = newest.filter((b) => b.status === "running");
  const ended = newest.filter((b) => b.status === "ended");
  const add = <ButtonLink href="/app/bets/new">Start a bet</ButtonLink>;
  return (
    <>
      <PageHead title="Bets" actions={bets.length > 0 && add}>
        A bet is one marketing test with a limit you agree to before it starts. Win or lose, you end it knowing something.
      </PageHead>
      {!bets.length && (
        <Empty title="Start with one" action={<>{add}<ButtonLink look="plain" href="/app/forecast">Compare options first</ButtonLink></>}>
          Two tests at once split your money and your attention. Pick the best odds, set a cap you can afford to lose, and leave it alone until it has an answer.
        </Empty>
      )}
      {running.length > 0 && (
        <section aria-labelledby="run">
          <h2 id="run" className="type-head mb-3">Running</h2>
          <div className="panel divide-y divide-line overflow-hidden">{running.map((b) => <BetRow key={b.id} bet={b} />)}</div>
          {running.length > 3 && <p className="mt-3 text-soft">{count(running.length, "bet", "bets")} at once is a lot to watch. Most small budgets cannot feed more than two.</p>}
        </section>
      )}
      {ended.length > 0 && (
        <section aria-labelledby="end" className="mt-10">
          <h2 id="end" className="type-head mb-3">Ended</h2>
          <div className="panel divide-y divide-line overflow-hidden">
            {ended.map((b) => (
              <div key={b.id}>
                <BetRow bet={b} />
                {b.lesson && <p className="measure -mt-1 px-5 pb-5 sm:px-7"><span className="font-[650]">Learned:</span> {b.lesson}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
