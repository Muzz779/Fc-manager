"use client";
import { MeansFields, VariantField, type Change } from "@/components/app/details";
import { NumbersEditor } from "@/components/app/numbers";
import { Button, ButtonLink, Note, PageHead } from "@/components/ui";
import { MODELS } from "@/lib/engine/models";
import { number, percent } from "@/lib/format";
import { edit, useWorkspace } from "@/lib/store";
import { seenRate } from "@/lib/today";

export function Numbers() {
  const w = useWorkspace();
  const seen = seenRate(w);
  const patch = (p: Change) => edit(typeof p === "function" ? p : () => p, w.id);
  return (
    <>
      <PageHead title="Your numbers" actions={<ButtonLink look="plain" href="/app/forecast">See the forecast</ButtonLink>}>
        Every forecast comes from these. Replace a guess with something you measured and the grains pull closer together.
      </PageHead>
      {seen && (
        <Note kind="good" className="mb-6 flex flex-wrap items-center justify-between gap-3 !text-base">
          <span>Your own ads turned {percent(seen.rate)} of {number(seen.clicks)} clicks into {MODELS[w.model].event.many}. The forecast is using {percent(seen.assumed)}.</span>
          <Button small onClick={() => patch({ numbers: { ...w.numbers, convert: { value: Number(seen.rate.toFixed(4)), sure: true, ads: seen.ads } } })}>Use {percent(seen.rate)}</Button>
        </Note>
      )}
      <section className="panel p-5 sm:p-8" aria-labelledby="biz">
        <h2 id="biz" className="type-head mb-5">How a customer turns into money</h2>
        <NumbersEditor key={w.id} w={w} onChange={(numbers) => patch({ numbers })} />
      </section>
      <section className="panel mt-6 p-5 sm:p-8" aria-labelledby="means">
        <h2 id="means" className="type-head mb-5">What you can put in</h2>
        <MeansFields key={w.id} w={w} onChange={patch} />
        {w.variant !== undefined || w.model === "leads" || w.model === "store" ? <div className="mt-6 max-w-md"><VariantField w={w} onChange={patch} /></div> : null}
      </section>
    </>
  );
}
