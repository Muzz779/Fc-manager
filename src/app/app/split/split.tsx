"use client";
import { useMemo } from "react";
import { Button, Empty, Field, Input, Note, NumberInput, PageHead, useToast } from "@/components/ui";
import { compareSplit, splitSampleSize } from "@/lib/engine/stats";
import { SURE } from "@/lib/engine/verdict";
import { number, percent } from "@/lib/format";
import { edit, useWorkspace } from "@/lib/store";
import { newId, type Split as SplitTest } from "@/lib/workspace";

export function Split() {
  const w = useWorkspace();
  const add = () => edit((x) => ({ splits: [{ id: newId(), name: "", a: { label: "", trials: 0, wins: 0 }, b: { label: "", trials: 0, wins: 0 } }, ...x.splits].slice(0, 100) }));
  return (
    <>
      <PageHead title="Compare two versions" actions={w.splits.length > 0 && <Button onClick={add}>New comparison</Button>}>
        Two headlines, two thumbnails, two prices. Put in how many people saw each and how many acted, and find out whether the gap is real.
      </PageHead>
      {!w.splits.length ? (
        <Empty title="Which one is better?" action={<Button onClick={add}>Compare two versions</Button>}>Show both versions during the same days, to the same kind of people. Otherwise you are comparing Tuesdays with Saturdays.</Empty>
      ) : <div className="space-y-7">{w.splits.map((s) => <One key={s.id} s={s} />)}</div>}
    </>
  );
}

function One({ s }: { s: SplitTest }) {
  const toast = useToast();
  const put = (p: Partial<SplitTest>) => edit((x) => ({ splits: x.splits.map((y) => (y.id === s.id ? { ...y, ...p } : y)) }));
  const wrong = s.a.wins > s.a.trials || s.b.wins > s.b.trials;
  const ready = !wrong && s.a.trials > 0 && s.b.trials > 0;
  const r = useMemo(() => (ready ? compareSplit(s.a, s.b) : null), [ready, s.a, s.b]);
  const names = { a: s.a.label.trim() || "Version A", b: s.b.label.trim() || "Version B" };
  const few = ready && s.a.wins + s.b.wins < 10;
  const sureB = r && r.probBWins >= SURE && !few;
  const sureA = r && r.probBWins <= 1 - SURE && !few;
  const need = ready ? splitSampleSize(Math.max(0.001, (s.a.wins + s.b.wins) / (s.a.trials + s.b.trials)), 0.25) : 0;
  const more = Math.max(0, need - Math.min(s.a.trials, s.b.trials));
  return (
    <section aria-label={s.name || "Comparison"} className="panel p-5 sm:p-8">
      <div className="grid gap-6 md:grid-cols-2">
        <Field label="What are you comparing?" className="md:col-span-2">{(p) => <Input {...p} maxLength={120} value={s.name} placeholder="Button wording on the booking page" onChange={(e) => put({ name: e.target.value })} />}</Field>
        {(["a", "b"] as const).map((k) => (
          <fieldset key={k} className="grid grid-cols-2 gap-4">
            <legend className="sr-only">{k === "a" ? "First version" : "Second version"}</legend>
            <Field label={k === "a" ? "First version" : "Second version"} className="col-span-2">{(p) => <Input {...p} maxLength={80} value={s[k].label} onChange={(e) => put({ [k]: { ...s[k], label: e.target.value } })} />}</Field>
            <Field label="People who saw it">{(p) => <NumberInput {...p} value={s[k].trials || null} max={1e9} onValue={(v) => put({ [k]: { ...s[k], trials: Math.round(v ?? 0) } })} />}</Field>
            <Field label="People who acted" error={s[k].wins > s[k].trials && s[k].trials > 0 ? "More than saw it" : null}>{(p) => <NumberInput {...p} value={s[k].wins || null} max={1e9} onValue={(v) => put({ [k]: { ...s[k], wins: Math.round(v ?? 0) } })} />}</Field>
          </fieldset>
        ))}
      </div>
      {r && (
        <div className="mt-7 grid items-center gap-x-10 gap-y-6 border-t border-line pt-6 lg:grid-cols-[1fr_1.1fr]" aria-live="polite">
          <div>
            <h2 className="type-head">{sureB ? `Use “${names.b}”` : sureA ? `Use “${names.a}”` : few ? "Too few actions to say anything" : "No clear winner yet"}</h2>
            <p className="mt-1.5 text-soft">
              {percent(r.rateA)} acted on “{names.a}”, {percent(r.rateB)} on “{names.b}”.{" "}
              {sureA || sureB ? `There is a ${percent(sureB ? r.probBWins : 1 - r.probBWins, 0)} chance it is truly better.`
                : more > 0 ? `If one is really a quarter better, you need about ${number(more)} more people on each to see it.` : "With this many people, any real difference is probably small. Pick the one you prefer and test something bolder."}
            </p>
          </div>
          <Lift low={r.liftLow} mid={r.liftMid} high={r.liftHigh} name={names.b} />
        </div>
      )}
      {wrong && <Note kind="bad" className="mt-5">More people acted than saw it. Check the two numbers.</Note>}
      <Button look="quiet" small className="mt-4 -ml-3" onClick={() => {
        edit((x) => ({ splits: x.splits.filter((y) => y.id !== s.id) }));
        toast("Comparison deleted", { label: "Undo", run: () => edit((x) => ({ splits: [s, ...x.splits] })) });
      }}>Delete</Button>
    </section>
  );
}

function Lift({ low, mid, high, name }: { low: number; mid: number; high: number; name: string }) {
  const reach = Math.min(3, Math.max(0.3, Math.abs(low), Math.abs(high)) * 1.15);
  // Nothing can do more than 100% worse.
  const floor = Math.min(1, reach);
  const x = (v: number) => ((Math.max(-floor, Math.min(reach, v)) + floor) / (floor + reach)) * 100;
  const signed = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;
  return (
    <figure>
      <figcaption className="type-small text-soft">How much better “{name}” probably is</figcaption>
      <div role="img" aria-label={`Between ${signed(low)} and ${signed(high)}, most likely ${signed(mid)}.`} className="relative mt-7 h-10">
        <div className="absolute inset-x-0 top-1/2 h-px bg-line" /><div className="absolute top-0 h-full w-0.5 -translate-x-1/2 bg-ink" style={{ left: `${x(0)}%` }} />
        <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-wheat" style={{ left: `${x(low)}%`, width: `${Math.max(1, x(high) - x(low))}%`, boxShadow: "inset 0 0 0 1px var(--husk)" }} />
        <div className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel bg-ink" style={{ left: `${x(mid)}%` }} />
        <span className="type-small absolute -top-6 -translate-x-1/2 font-[700]" style={{ left: `clamp(1.5rem, ${x(mid)}%, calc(100% - 1.5rem))` }}>{signed(mid)}</span>
      </div>
      <div aria-hidden className="type-small relative flex justify-between text-soft"><span>{signed(-floor)}</span><span className="absolute -translate-x-1/2" style={{ left: `${x(0)}%` }}>Same</span><span>{signed(reach)}</span></div>
    </figure>
  );
}
