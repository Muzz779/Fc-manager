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
import { SETUP_DRAFT as DRAFT, useStore } from "@/lib/store";
import { blankWorkspace, toBusiness, type Workspace } from "@/lib/workspace";

const STEPS = ["What you are growing", "Your numbers", "What you can put in"];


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
      noValidate className="full"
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
      <header className="full field-wait pb-9 pt-8 sm:pb-12 sm:pt-12">
        <div aria-hidden className="flex gap-1.5">{STEPS.map((x, i) => <span key={x} className="h-2.5 flex-1 overflow-hidden rounded-full bg-inset"><span className={cx("block h-full origin-left rounded-full bg-ink transition-transform duration-500 ease-spring", i > step && "scale-x-0")} /></span>)}</div>
        <p className="mt-6 text-[1.1rem] font-[700]">Step {step + 1} of 3</p>
        <h1 ref={head} tabIndex={-1} className="type-poster mt-2 max-w-[17ch] outline-none">{STEPS[step]}</h1>
        {step === 1 && <p className="measure mt-5 text-[1.2rem]">Answer what you can. A guess is better than a blank, and a blank is better than a made-up number.</p>}
      </header>

      {step === 0 && (
        <div className="mt-10 max-w-4xl space-y-10">
          <fieldset>
            <legend className="type-head mb-4">How do you make money?</legend>
            <div className="divide-y divide-line border-b border-line border-t-2 border-t-ink">
              {MODEL_LIST.map((m) => (
                <label key={m.id} className="flex items-center gap-5 px-4 py-4 transition-colors hover:bg-inset has-checked:bg-act has-checked:text-on-act [&:has(:checked)_.text-soft]:text-on-act has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-act has-checked:has-focus-visible:-outline-offset-6 has-checked:has-focus-visible:outline-on-act">
                  <input type="radio" name="model" className="size-6 shrink-0 accent-wheat outline-none" checked={w.model === m.id}
                    onChange={() => patch({ model: m.id as ModelId, variant: m.id === "saas" || m.id === "mobile" ? m.variants?.[0]?.id : undefined, numbers: {} })} />
                  <span><span className="type-head block">{m.name}</span><span className="text-soft">{m.examples}</span></span>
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
          <div className="mt-10 grid items-start gap-12 xl:grid-cols-[1fr_29rem]">
            <div><NumbersEditor w={w} onChange={(numbers) => patch({ numbers })} /></div>
            <Preview w={w} />
          </div>
        </>
      )}

      {step === 2 && <div className="mt-10 max-w-3xl"><MeansFields w={w} onChange={patch} /></div>}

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
    <aside aria-label="Forecast so far" className={cx("p-6 transition-colors duration-500 sm:p-8 xl:sticky xl:top-24", wins >= 25 ? "field-go" : "field-stop")}>
      <h2 className="type-title">{best.channel.name}, {m(plan.testBudget)}</h2>
      <p className="mb-5 mt-3">Your best paid option so far. It moves as you type.</p>
      <Grains values={best.forecast.grains} mark={0} good="above" floor={-plan.testBudget} format={m} markLabel="Break even" height={240}
        goodLabel="make money" badLabel="lose money" summary={`${wins} of 50 equally likely results make money.`} />
    </aside>
  );
}
