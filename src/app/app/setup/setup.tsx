"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CurrencyField, MeansFields, StoryFields, VariantField, type Change } from "@/components/app/details";
import { NumbersEditor } from "@/components/app/numbers";
import { Grains } from "@/components/grains";
import { Button, Field, Input } from "@/components/ui";
import { cx } from "@/lib/cx";
import { MODEL_LIST, type ModelId } from "@/lib/engine/models";
import { goodGrains } from "@/lib/engine/forecast";
import { buildPlan } from "@/lib/engine/plan";
import { money } from "@/lib/format";
import { useStore } from "@/lib/store";
import { blankWorkspace, toBusiness, type Workspace } from "@/lib/workspace";

const STEPS = ["What you are growing", "Your numbers", "What you can put in"];
const DRAFT = "thresh-setup";

/** Every visit starts at step one, with whatever was typed before. Only the Back button returns to a later step. */
export function Setup() {
  return <Wizard key={useRouter().bfcacheId} />;
}

function Wizard() {
  const router = useRouter();
  const add = useStore((s) => s.add);
  const [w, setW] = useState<Workspace | null>(null);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);

  // Pick up a half-finished setup after a refresh.
  useEffect(() => {
    let draft = blankWorkspace();
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
      if (saved?.id) draft = { ...draft, ...saved };
    } catch { /* start fresh */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved draft only exists in the browser
    setW(draft);
  }, []);
  useEffect(() => {
    if (w) try { sessionStorage.setItem(DRAFT, JSON.stringify(w)); } catch { /* only a convenience */ }
  }, [w]);

  const go = (to: number) => {
    setStep(to);
    requestAnimationFrame(() => { window.scrollTo({ top: 0 }); head.current?.focus({ preventScroll: true }); });
  };
  if (!w) return <div className="h-96" aria-busy />;
  const patch = (p: Change) => setW((x) => x && { ...x, ...(typeof p === "function" ? p(x) : p) });
  const noName = !w.name.trim();

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (noName && step !== 1) {
          setTried(true); setStep(0);
          requestAnimationFrame(() => document.getElementById("setup-name")?.querySelector("input")?.focus());
          return;
        }
        if (step < 2) return go(step + 1);
        const now = Date.now();
        // Refused only if something in it is far too long. The draft stays, and the shell says why.
        if (!add({ ...w, name: w.name.trim(), createdAt: now, updatedAt: now })) return;
        try { sessionStorage.removeItem(DRAFT); } catch { /* only a convenience */ }
        // Replaced, so that Back does not return to a finished setup and make a second business.
        router.replace("/app/forecast");
      }}
    >
      <p className="text-soft">Step {step + 1} of 3</p>
      <h1 ref={head} tabIndex={-1} className="type-title mt-1 outline-none">{STEPS[step]}</h1>

      {step === 0 && (
        <div className="mt-7 max-w-3xl space-y-8">
          <fieldset>
            <legend className="mb-2 font-[620]">How do you make money?</legend>
            <div className="divide-y divide-line overflow-hidden rounded-panel bg-panel">
              {MODEL_LIST.map((m) => (
                <label key={m.id} className="flex items-center gap-4 px-5 py-4 hover:bg-inset has-checked:bg-inset has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-blue">
                  <input type="radio" name="model" className="size-5 shrink-0 accent-[var(--blue)] outline-none" checked={w.model === m.id}
                    onChange={() => patch({ model: m.id as ModelId, variant: m.id === "saas" || m.id === "mobile" ? m.variants?.[0]?.id : undefined, numbers: {} })} />
                  <span><span className="type-sub block">{m.name}</span><span className="text-soft">{m.examples}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-6 sm:grid-cols-2">
            <div id="setup-name">
              <Field label={w.model === "steam" || w.model === "mobile" ? "Name of the game" : "Name of the business"} error={tried && noName ? "Give it a name so you can find it again" : null}>
                {(p) => <Input {...p} maxLength={80} value={w.name} autoComplete="organization" onChange={(e) => patch({ name: e.target.value })} />}
              </Field>
            </div>
            <VariantField w={w} onChange={patch} />
            <CurrencyField w={w} onChange={patch} />
          </div>
          <StoryFields w={w} onChange={patch} />
        </div>
      )}

      {step === 1 && (
        <>
          <p className="measure mt-2.5 text-[1.0625rem] text-soft">Answer what you can. A guess is better than a blank, and a blank is better than a made-up number.</p>
          <div className="mt-7 grid items-start gap-8 xl:grid-cols-[1fr_21rem]">
            <div className="panel p-5 sm:p-8"><NumbersEditor w={w} onChange={(numbers) => patch({ numbers })} /></div>
            <Preview w={w} />
          </div>
        </>
      )}

      {step === 2 && <div className="panel mt-7 max-w-3xl p-5 sm:p-8"><MeansFields w={w} onChange={patch} /></div>}

      <div className="mt-8 flex gap-3">
        <Button type="submit">{step < 2 ? "Continue" : "Show my forecast"}</Button>
        {step > 0 && <Button look="plain" onClick={() => go(step - 1)}>Back</Button>}
      </div>
    </form>
  );
}

function Preview({ w }: { w: Workspace }) {
  const key = JSON.stringify([w.model, w.variant, w.fx, w.numbers, w.targetReturn]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plan = useMemo(() => buildPlan(toBusiness(w), w.monthlyBudget, w.weeklyHours), [key]);
  const best = plan.pick;
  const wins = goodGrains(best.forecast);
  const m = (v: number) => money(v, w.currency);
  return (
    <aside aria-label="Forecast so far" className={cx("panel p-5 sm:p-6 xl:sticky xl:top-8")}>
      <h2 className="type-sub">{best.channel.name}, {m(plan.testBudget)}</h2>
      <p className="type-small mb-3 mt-0.5 text-soft">Your best paid option so far. It moves as you type.</p>
      <Grains values={best.forecast.grains} mark={0} good="above" floor={-plan.testBudget} format={m} markLabel="Break even" height={150}
        goodLabel="make money" badLabel="lose money" summary={`${wins} of 50 equally likely results make money.`} />
    </aside>
  );
}
