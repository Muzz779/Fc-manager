"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { CsvImport } from "@/components/app/csv-import";
import { symbolOf } from "@/components/app/details";
import { useBusiness } from "@/components/app/use";
import { VerdictHistory } from "@/components/app/verdict-history";
import { Grains, GrainTable } from "@/components/grains";
import { Button, ButtonLink, Dialog, Empty, Field, Input, Note, NumberInput, Textarea, useToast } from "@/components/ui";
import { verdictField, verdictWord } from "@/components/verdict-word";
import { cx } from "@/lib/cx";
import { channelById } from "@/lib/engine/channels";
import { MIN_CONVERSIONS_TO_SCALE, MIN_DAYS_TO_SCALE, STOP_FLOOR, type VerdictKind } from "@/lib/engine/verdict";
import { count, number, outOf50, shortDate, tidy } from "@/lib/format";
import { edit, ifSaved } from "@/lib/store";
import { carriedOn, movedNote } from "@/lib/today";
import { MAX_ENTRIES, judgeBet, needsPrice, newId, today, type Bet, type BetEntry } from "@/lib/workspace";

/** Pass the business when the change can come late, as an Undo does. */
const patchBet = (id: string, fn: (b: Bet) => Partial<Bet>, business?: string) =>
  edit((w) => ({ bets: w.bets.map((b) => (b.id === id ? { ...b, ...fn(b) } : b)) }), business);
const byDate = (list: BetEntry[]) => list.sort((a, z) => a.date.localeCompare(z.date)).slice(-MAX_ENTRIES);

export function BetScreen() {
  const { id } = useParams<{ id: string }>();
  const { w } = useBusiness();
  const bet = w.bets.find((b) => b.id === id);
  if (!bet) {
    return <Empty title="That bet is not here" action={<ButtonLink href="/app/bets">See all bets</ButtonLink>}>It may have been deleted, or it belongs to another business. Switch business in the menu if you have more than one.</Empty>;
  }
  return <Detail key={bet.id} bet={bet} />;
}

function Detail({ bet }: { bet: Bet }) {
  const { w, model, m } = useBusiness();
  const v = useMemo(() => judgeBet(bet, w), [bet, w]);
  const t = v.totals;
  const router = useRouter();
  const toast = useToast();
  const [ending, setEnding] = useState(false);
  const [importing, setImporting] = useState(false);
  const channel = channelById(bet.channel);
  const effort = channel.kind === "effort";
  const weeks = count(Math.round(channel.minDays / 7), "week", "weeks");
  const ended = bet.status === "ended";
  const kind: VerdictKind = ended ? bet.outcome ?? "unclear" : v.kind;
  const { one, many } = model.event;
  const freeTime = t.hours > 0 && w.hourlyValue <= 0;
  const unpriced = needsPrice(t);
  // Already followed up: asking to run it again would buy the same answer twice.
  const next = carriedOn(w, bet);
  const newBet = (cap: number) => `/app/bets/new?channel=${bet.channel}&cap=${cap}&for=${w.id}`;

  const say: Record<VerdictKind, { title: string; text: string }> = {
    waiting: unpriced ? { title: "No verdict without a cost", text: t.hours > 0
      ? `You logged ${count(t.conversions, one, many)} for ${count(t.hours, "hour", "hours")} of work, but an hour of your time is priced at zero. Give it a price and the verdict appears.`
      : `You logged ${count(t.conversions, one, many)} and nothing they cost. Add the money or hours behind them and the verdict appears.` } : { title: "Waiting for results", text: `Log what you spend and what comes back. Once a week is enough. The verdict needs about ${m(STOP_FLOOR * v.limit)} of evidence before it will say stop.${effort ? ` This kind of work also needs about ${weeks} to show.` : ""}` },
    scale: v.short ? { title: "It works. Run it for longer.", text: `There is at least a 90% chance that one ${one} really costs less than ${m(v.limit)}. But the cap was used up in ${count(t.days, "day", "days")}, so you have not seen a whole week. Start it again at the same daily budget for a full week before you raise it.` } : { title: "This one works. Put more in.", text: `There is at least a 90% chance that one ${one} really costs less than ${m(v.limit)}. ${channel.kind === "paid" ? "Raise the daily budget by about a fifth, wait a week, and check again. Doubling it overnight usually breaks it." : "Give it about a fifth more time each week, and check it still works. Free channels run out of easy wins before paid ones do."}` },
    stop: { title: "Stop this one", text: `There is at least a 90% chance that one ${one} really costs more than your limit of ${m(v.limit)}. ${effort ? "More hours" : "More money"} will not change that. A different idea might.` },
    unclear: v.promising ? { title: "It looks good, on too little", text: `At this price it is probably well inside your limit of ${m(v.limit)}. But ${count(t.conversions, one, many)} can be luck, and it takes ${MIN_CONVERSIONS_TO_SCALE} to rule that out. Run it again with a bigger cap before you believe it or drop it.` } : { title: "Too close to call", text: `You reached the limit without a clear answer. Treat it as a no unless you can name one thing you would change, then test that as a new bet.` },
    keep: {
      title: v.holdUp === "time" ? "Too soon to judge" : v.holdUp ? "Looking good. Do not touch it yet." : "Keep it running",
      text: v.holdUp === "time" ? `Little has come back so far, and that is normal. ${channel.name} needs about ${weeks} before the results mean anything.${t.cost >= bet.cap ? " You have put in everything you allowed, so stop adding hours and only log what comes back." : ""}`
        : v.holdUp === "days" ? `The numbers are there, but it has run ${count(t.days, "day", "days")}. Give it ${MIN_DAYS_TO_SCALE} so weekdays and weekends both count.`
        : v.holdUp === "conversions" ? `It is cheap so far, on only ${count(t.conversions, one, many)}. Wait for ${MIN_CONVERSIONS_TO_SCALE}, because a lucky start looks exactly like this.`
          : v.moreSpend && t.cost + v.moreSpend <= bet.cap ? `Too early to call. At this pace, about ${m(tidy(v.moreSpend))} more should settle it. ${effort ? "Keep doing the same thing, or you will not know what worked." : "Changing the ad now means starting the test again."}`
            : v.moreSpend === null && effort && t.cost < bet.cap ? `Too early to call. Keep doing the same thing, and log the hours and what comes back once a week.`
              : `Too early to call, and at this pace the cap of ${m(bet.cap)} may arrive before an answer does. Leave it alone until then.`,
    },
  };

  return (
    <>
      <section aria-labelledby="verdict" className={cx("full pb-10 pt-7 sm:pb-14 sm:pt-9", v.totals.cost > 0 || kind !== "waiting" ? verdictField(!ended && v.promising ? "keep" : kind) : "field-wait")}>
        <p className="no-print"><Link className="link font-[650]" href="/app/bets">All bets</Link></p>
        <header className="mt-7 grid items-end gap-x-14 gap-y-6 lg:grid-cols-[1fr_minmax(0,24rem)]">
          <p className="type-hero" aria-hidden>{verdictWord(kind, !ended && (v.short || v.promising), unpriced)}</p>
          <div className="lg:pb-2">
            <h1 className="type-head">{bet.name}</h1>
            <p className="mt-1.5">{channel.name}, started {shortDate(bet.start, true)}{ended && bet.endedOn ? `, ended ${shortDate(bet.endedOn, true)}` : ""}. {bet.why}</p>
          </div>
        </header>
        <div className="mt-12 grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,27rem)_1fr]">
        <div>
          <h2 id="verdict" tabIndex={-1} className="type-title outline-none">{ended ? { scale: "It worked", stop: "It did not work", unclear: "It ended unclear", keep: "", waiting: "" }[kind] : say[kind].title}</h2>
          <p className="mt-4 text-[1.15rem]">
            {ended ? `${count(t.conversions, one, many)} for ${m(t.cost)}${v.observedCost ? `, ${m(v.observedCost)} each` : ""}, against a limit of ${m(v.limit)}.` : say[kind].text}
            {!ended && next && (v.promising || v.short) && <> You already have a newer bet on this channel, <Link className="link" href={`/app/bets/${next.id}`}>{next.name}</Link>, so end this one and write down what you saw.</>}
          </p>
          {v.moved && <Note kind="warn" className="mt-4">{movedNote(bet, v, one, w.currency)} This bet {ended ? "was" : "is now"} judged against the lower figure. <Link href="/app/numbers" className="underline">Check your numbers</Link>.</Note>}
          {freeTime && !unpriced && <Note kind="warn" className="mt-4">You logged hours, but your time is priced at zero, so this bet looks free. <Link href="/app/numbers" className="underline">Set what an hour is worth</Link>.</Note>}
          {!ended ? (
            <div className="no-print mt-7 flex flex-wrap gap-3">
              {unpriced && t.hours > 0 && <ButtonLink href="/app/numbers#means">Price your time</ButtonLink>}
              {kind === "scale" && !(v.short && next) && <ButtonLink href={newBet(v.short ? tidy(bet.cap * Math.max(1, Math.max(channel.minDays, MIN_DAYS_TO_SCALE) / Math.max(1, t.days))) : tidy(bet.cap * 1.5))}>{v.short ? "Run it again" : "Start a bigger bet"}</ButtonLink>}
              {v.promising && !next && <ButtonLink href={newBet(tidy(Math.max(bet.cap * 2, (t.cost / Math.max(1, t.conversions)) * MIN_CONVERSIONS_TO_SCALE * 2)))}>Run it again with more</ButtonLink>}
              <Button look={kind === "stop" || (kind === "unclear" && !v.promising) || (next && (v.promising || v.short)) ? "main" : "plain"} onClick={() => setEnding(true)}>End this bet</Button>
            </div>
          ) : bet.lesson ? (
            <div className="mt-7 border-t-2 border-ink pt-4 text-[1.1rem]"><p className="font-[650]">What it taught you</p><p className="mt-1">{bet.lesson}</p></div>
          ) : <Button className="no-print mt-6" onClick={() => setEnding(true)}>Write down what you learned</Button>}
        </div>
        <div>
          {t.cost > 0 ? (
            <>
              <h3 className="mb-5 text-[1.15rem] font-[700]">What one {one} really costs, in 50 equally likely cases</h3>
              <Grains values={v.grains} mark={v.limit} good="below" floor={0} format={m} height={360} pour markLabel={`Your limit, ${m(v.limit)}`}
                goodLabel="within your limit" badLabel="over it" summary={`${outOf50(v.probGood)} of 50 equally likely true costs are within your limit of ${m(v.limit)}. The likely range is ${m(v.costPerEvent.low)} to ${m(v.costPerEvent.high)}.`} />
              <GrainTable values={v.grains} format={m} what={`Likely true cost of one ${one}`} />
            </>
          ) : (
            <div className="grid min-h-72 place-items-center bg-inset p-6 text-center text-[1.1rem]">{unpriced ? "The grains need a cost to work from." : "The grains appear with your first logged result."}</div>
          )}
        </div>
        </div>
      </section>

      <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-7 sm:grid-cols-4">
        {[
          ["Used so far", m(t.cost), `of a ${m(bet.cap)} cap`],
          [many.charAt(0).toUpperCase() + many.slice(1), number(t.conversions), v.observedCost ? `${m(v.observedCost)} each` : "none yet"],
          ["Clicks", number(t.clicks), t.clicks > 0 ? `${((t.conversions / t.clicks) * 100).toFixed(1)}% turned into ${many}` : "not logged"],
          ["Days", number(t.days), t.last ? `last logged ${shortDate(t.last)}` : "nothing logged"],
        ].map(([label, big, small]) => (
          <div key={label}><dt className="font-[650]">{label}</dt><dd className="type-figure mt-1.5">{big}</dd><dd className="type-small text-soft">{small}</dd></div>
        ))}
      </dl>

      {bet.entries.length >= 2 && <VerdictHistory bet={bet} w={w} />}

      <section aria-labelledby="log" className="mt-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="log" tabIndex={-1} className="type-title outline-none">Results</h2>
          {!ended && !effort && <Button look="plain" small className="no-print" onClick={() => setImporting(true)}>Import from Google or Meta</Button>}
        </div>
        {!ended && <LogForm bet={bet} effort={effort} />}
        <EntryTable bet={bet} />
      </section>

      <div className="no-print mt-12">
        <Button look="danger" small onClick={() => {
          const copy = bet;
          const at = w.bets.findIndex((b) => b.id === bet.id);
          edit((x) => ({ bets: x.bets.filter((b) => b.id !== copy.id) }));
          router.push("/app/bets");
          toast(`Deleted “${copy.name}”`, { label: "Undo", run: () => edit((x) => ({ bets: x.bets.toSpliced(at, 0, copy) }), w.id) });
        }}>Delete this bet</Button>
        <p className="type-small mt-2 text-soft">Its results will stop shaping your forecast.</p>
      </div>

      <EndDialog bet={bet} limit={v.limit} paid={!effort} outcome={ended ? kind : v.kind} open={ending} onClose={() => setEnding(false)} />
      <CsvImport open={importing} onClose={() => setImporting(false)} eventMany={many} currency={w.currency} fx={w.fx} onRows={(rows) => {
        const days = new Set(rows.map((r) => r.date));
        const ids = new Set(rows.map((r) => `day-${r.date}`));
        const replaced = bet.entries.filter((e) => days.has(e.date));
        patchBet(bet.id, (b) => ({
          // Named by day, so the same report imported on two devices stays one set of results.
          entries: byDate([...b.entries.filter((e) => !days.has(e.date)), ...rows.map((r) => ({ id: `day-${r.date}`, hours: 0, ...r }))]),
        }));
        toast(ifSaved(`Imported ${count(rows.length, "day", "days")}`), { label: "Undo", run: () => patchBet(bet.id, (b) => ({ entries: byDate([...b.entries.filter((e) => !ids.has(e.id)), ...replaced]) }), w.id) });
      }} />
    </>
  );
}

function LogForm({ bet, effort }: { bet: Bet; effort: boolean }) {
  const { w, model } = useBusiness();
  const blank = () => ({ date: today(), cost: null as number | null, hours: null as number | null, clicks: null as number | null, conversions: null as number | null });
  const [f, setF] = useState(blank);
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  const symbol = symbolOf(w.currency);
  const num = (k: "cost" | "hours" | "clicks" | "conversions", label: string, before?: string) => (
    <Field label={label}>{(p) => <NumberInput {...p} key={round} value={f[k]} unit={before ? { before } : undefined} max={k === "hours" ? 1e4 : undefined} onValue={(x) => setF((s) => ({ ...s, [k]: x }))} />}</Field>
  );
  return (
    <form ref={form} noValidate className="no-print mt-5 bg-panel p-5 sm:p-7" onSubmit={(e) => {
      e.preventDefault();
      if (!f.date || f.date > today()) return setError(f.date ? "That date is in the future" : "Pick a date");
      // Zero is a result too: a week of work with nothing back is worth writing down.
      if ([f.cost, f.hours, f.conversions, f.clicks].every((x) => x === null)) return setError("Fill in at least one number");
      if (bet.entries.length >= MAX_ENTRIES) return setError(`This bet already holds ${MAX_ENTRIES} results, which is the most it can. End it and start a new one.`);
      const entry: BetEntry = { id: newId(), date: f.date, cost: f.cost ?? 0, hours: f.hours ?? 0, clicks: f.clicks ?? 0, conversions: f.conversions ?? 0 };
      patchBet(bet.id, (b) => ({ entries: byDate([...b.entries, entry]) }));
      setF(blank()); setRound((r) => r + 1); setError(null);
      toast(ifSaved("Results added"));
      // Ready for the next line. The date is usually a day on, but the money comes first.
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("input:not([type=date])")?.focus());
    }}>
      <div className={effort ? "grid items-end gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(5,1fr)_auto]" : "grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,1fr)_auto]"}>
        <Field label="Date">{(p) => <Input {...p} type="date" max={today()} value={f.date} onChange={(e) => setF((s) => ({ ...s, date: e.target.value }))} />}</Field>
        {num("cost", "Money spent", symbol)}
        {effort && num("hours", "Hours")}
        {num("clicks", "Clicks")}
        {num("conversions", model.event.many.charAt(0).toUpperCase() + model.event.many.slice(1))}
        <Button type="submit">Add</Button>
      </div>
      {error && <p role="alert" className="type-small mt-3 font-[600] text-bad">{error}</p>}
      <p className="type-small mt-3 text-soft">One line can cover a day or a whole week. Enter only what is new since last time.</p>
    </form>
  );
}

function EntryTable({ bet }: { bet: Bet }) {
  const { w, model, m } = useBusiness();
  const toast = useToast();
  const [all, setAll] = useState(false);
  const rows = [...bet.entries].reverse();
  const shown = all ? rows : rows.slice(0, 8);
  const hours = rows.some((r) => r.hours > 0);
  if (!rows.length) return null;
  return (
    <div className="relative mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Logged results">
      <table className="w-full sm:min-w-[30rem] [&_td]:pl-2 [&_th]:pl-2 [&_tr>:first-child]:pl-0">
        <thead>
          <tr className="type-small border-b-2 border-ink text-right">
            <th scope="col" className="py-2 text-left font-[600]">Date</th><th scope="col" className="font-[600]">Spent</th>{hours && <th scope="col" className="font-[600]">Hours</th>}
            <th scope="col" className="font-[600]">Clicks</th><th scope="col" className="font-[600]">{model.event.many.charAt(0).toUpperCase() + model.event.many.slice(1)}</th><th className="no-print sm:w-24"><span className="sr-only">Remove</span></th>
          </tr>
        </thead>
        <tbody>
          {shown.map((e) => (
            <tr key={e.id} className="border-b border-line text-right">
              <th scope="row" className="py-2 text-left font-[600]">{shortDate(e.date, true)}</th><td>{m(e.cost)}</td>{hours && <td>{number(e.hours)}</td>}<td>{number(e.clicks)}</td><td>{number(e.conversions)}</td>
              <td className="no-print"><button type="button" className="type-small py-2 pl-1 text-act sm:px-2 hover:underline" aria-label={`Remove ${shortDate(e.date)}`} onClick={() => {
                patchBet(bet.id, (b) => ({ entries: b.entries.filter((x) => x.id !== e.id) }));
                document.getElementById("log")?.focus();
                toast(`Removed ${shortDate(e.date)}`, { label: "Undo", run: () => patchBet(bet.id, (b) => ({ entries: byDate([...b.entries.filter((x) => x.id !== e.id), e]) }), w.id) });
              }}>Remove</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 8 && <Button look="quiet" small className="mt-2" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</Button>}
    </div>
  );
}

function EndDialog({ bet, limit, paid, outcome, open, onClose }: { bet: Bet; limit: number; paid: boolean; outcome: VerdictKind; open: boolean; onClose: () => void }) {
  const [lesson, setLesson] = useState(bet.lesson ?? "");
  const toast = useToast();
  const already = bet.status === "ended";
  const final = outcome === "scale" || outcome === "stop" ? outcome : "unclear";
  return (
    <Dialog open={open} onClose={onClose} title={already ? "What did it teach you?" : "End this bet"}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const before = { status: bet.status, outcome: bet.outcome, endedOn: bet.endedOn, endedLimit: bet.endedLimit, lesson: bet.lesson };
        patchBet(bet.id, () => already ? { lesson: lesson.trim() } : { status: "ended", outcome: final, endedOn: today(), endedLimit: limit, lesson: lesson.trim() });
        toast(ifSaved(already ? "Saved" : "Bet ended"), already ? undefined : { label: "Undo", run: () => patchBet(bet.id, () => before) });
        onClose();
        // The button that opened this has gone, so the reader is put on the outcome instead of at the top of the page.
        if (!already) requestAnimationFrame(() => document.getElementById("verdict")?.focus());
      }}>
        {!already && (
          <p className="mb-5">
            It will be recorded as {{ scale: "a bet that worked", stop: "a bet that did not work", unclear: "unclear, because the results do not settle it either way" }[final]}.{paid && " Remember to switch it off in the ad account as well. Thresh cannot do that for you."}
          </p>
        )}
        <Field label="What would you tell yourself before starting?" help="One line. The next forecast uses the numbers, but only you know the reason." optional>
          {(p) => <Textarea {...p} rows={3} maxLength={1000} value={lesson} onChange={(e) => setLesson(e.target.value)} />}
        </Field>
        <div className="mt-5 flex gap-3"><Button type="submit">{already ? "Save" : "End the bet"}</Button><Button look="plain" onClick={onClose}>Cancel</Button></div>
      </form>
    </Dialog>
  );
}
