"use client";
import { useId } from "react";
import { NumberInput } from "@/components/ui";
import { SOURCES } from "@/lib/data/sources";
import { resolveStages, type OwnNumber } from "@/lib/engine/forecast";
import { MODELS, type StageKey } from "@/lib/engine/models";
import { money, number, percent } from "@/lib/format";
import { toBusiness, type Workspace } from "@/lib/workspace";

export function showStage(kind: "money" | "rate" | "count", value: number, currency: string) {
  return kind === "money" ? money(value, currency) : kind === "rate" ? percent(value) : number(value);
}

/** One question per number. Blank is a fine answer: the benchmark fills in, and says where it came from. */
export function NumbersEditor({ w, onChange }: { w: Workspace; onChange: (numbers: Workspace["numbers"]) => void }) {
  const name = useId();
  const symbol = money(0, w.currency).replace(/[\d.,\s]/g, "");
  const defaults = resolveStages({ ...toBusiness(w), numbers: {} });
  const set = (key: StageKey, v: OwnNumber | null) => {
    const next = { ...w.numbers };
    if (v) next[key] = v;
    else delete next[key];
    onChange(next);
  };
  return (
    <div className="divide-y divide-line">
      {MODELS[w.model].stages.filter((s) => s.scope !== "traffic").map((s) => {
        const own = w.numbers[s.key];
        const d = defaults[s.key]!;
        const id = `${name}-${s.key}`;
        const source = SOURCES[d.source];
        return (
          <div key={s.key} className="grid gap-x-8 gap-y-3 py-5 first:pt-0 md:grid-cols-[1fr_15rem]">
            <div>
              <label htmlFor={id} className="type-sub block">{s.ask}</label>
              <p id={`${id}-help`} className="mt-0.5 text-soft">{s.help}</p>
            </div>
            <div>
              <NumberInput
                id={id} aria-describedby={`${id}-help ${id}-blank`} value={own?.value} percent={s.kind === "rate"}
                unit={s.kind === "money" ? { before: symbol } : undefined}
                placeholder={s.kind === "rate" ? number(d.mid * 100) : s.kind === "money" ? number(d.mid) : number(d.mid)}
                onValue={(v) => set(s.key, v && v > 0 ? { value: v, sure: own?.sure ?? false } : null)}
              />
              {own ? (
                <fieldset className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  <legend className="sr-only">How sure are you about: {s.ask}</legend>
                  {([[true, "I measured it"], [false, "It's a guess"]] as const).map(([sure, label]) => (
                    <label key={label} className="type-small flex min-h-7 items-center gap-2">
                      <input type="radio" name={`${id}-sure`} checked={own.sure === sure} onChange={() => set(s.key, { value: own.value, sure })} className="size-4 accent-[var(--blue)]" />
                      {label}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <p id={`${id}-blank`} className="type-small mt-1.5 text-soft">
                  Blank uses {showStage(s.kind, d.mid, w.currency)}, {source.id === "estimate" ? "our own guess" : <>from {source.publisher}</>}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
