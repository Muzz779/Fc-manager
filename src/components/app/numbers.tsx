"use client";
import { useId, useRef, useState } from "react";
import { NumberInput } from "@/components/ui";
import { SOURCES } from "@/lib/data/sources";
import { channelsFor } from "@/lib/engine/channels";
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
  const blank = { ...toBusiness(w), numbers: {} };
  const defaults = resolveStages(blank);
  // Nothing can pay back at zero, so it is explained and not stored.
  const [zero, setZero] = useState<StageKey | null>(null);
  // Ads have published rates of their own, and the forecast uses those until the owner knows better.
  const ads = channelsFor(w.model, w.variant).filter((c) => c.kind === "paid" && c.prior?.(w.model, w.variant)?.convert).slice(0, 2)
    .map((c) => `${showStage("rate", resolveStages(blank, c).convert!.mid, w.currency)} for ${c.name}`);
  // Clearing the box to retype a measured figure should not turn it into a guess.
  const sureOf = useRef<Partial<Record<StageKey, boolean>>>({});
  const set = (key: StageKey, v: OwnNumber | null) => {
    if (v) sureOf.current[key] = v.sure; else if (w.numbers[key]) sureOf.current[key] = w.numbers[key].sure;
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
                id={id} aria-describedby={`${id}-help ${id}-blank`} value={own?.value ?? (zero === s.key ? 0 : undefined)} percent={s.kind === "rate"}
                unit={s.kind === "money" ? { before: symbol } : undefined}
                placeholder={s.key === "convert" && ads.length ? undefined : number(s.kind === "rate" ? d.mid * 100 : d.mid)}
                onValue={(v) => { setZero(v === 0 ? s.key : null); set(s.key, v && v > 0 ? { value: v, sure: own?.sure ?? sureOf.current[s.key] ?? false } : null); }}
              />
              {own ? (
                <fieldset className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  <legend className="sr-only">How sure are you about: {s.ask}</legend>
                  {([[true, "I measured it"], [false, "It's a guess"]] as const).map(([sure, label]) => (
                    <label key={label} className="type-small flex min-h-7 items-center gap-2">
                      <input type="radio" name={`${id}-sure`} checked={own.sure === sure} onChange={() => set(s.key, { ...own, sure })} className="size-4 accent-[var(--act)]" />
                      {label}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <p id={`${id}-blank`} className="type-small mt-1.5 text-soft">
                  {zero === s.key && <strong className="block text-ink">At zero no marketing can pay back, so this is not used. Enter what you expect it to become, or leave it blank.</strong>}
                  Blank uses {s.key === "convert" && ads.length ? `${ads.join(" and ")}${w.model === "store" ? `, ${showStage("rate", d.mid, w.currency)} elsewhere` : ""}` : showStage(s.kind, d.mid, w.currency)}, {source.id === "estimate" ? "our own guess" : <>from {source.publisher}</>}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
