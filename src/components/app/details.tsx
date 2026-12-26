"use client";
import { useState } from "react";
import { Button, Field, Input, NumberInput, Select, Textarea } from "@/components/ui";
import { CURRENCIES, FX_DATE } from "@/lib/data/currencies";
import { MODELS } from "@/lib/engine/models";
import { money, shortDate } from "@/lib/format";
import type { Workspace } from "@/lib/workspace";

/** A change, or a way to work one out from the current state when the answer arrives late. */
export type Change = Partial<Workspace> | ((w: Workspace) => Partial<Workspace>);
type Edit = (change: Change) => void;
export const symbolOf = (currency: string) => money(0, currency).replace(/[\d.,\s]/g, "");

/** Today's rate if it can be had, otherwise the one shipped with the app. */
export async function liveRate(currency: string): Promise<number> {
  const shipped = CURRENCIES.find((c) => c.code === currency)?.fx ?? 1;
  try {
    const res = await fetch("/api/fx", { signal: AbortSignal.timeout(4000) });
    const { rates } = (await res.json()) as { rates?: Record<string, number> };
    const rate = rates?.[currency];
    return typeof rate === "number" && rate > 0 ? rate : shipped;
  } catch {
    return shipped;
  }
}

export function CurrencyField({ w, onChange }: { w: Workspace; onChange: Edit }) {
  return (
    <Field label="Currency" help={w.currency === "USD" ? "Benchmarks are in dollars, so no conversion is needed." : `Benchmarks are converted at ${w.fx < 10 ? w.fx.toFixed(2) : w.fx.toFixed(1)} to the dollar.`}>
      {(p) => (
        <Select {...p} value={w.currency} onChange={(e) => {
          const currency = e.target.value;
          onChange({ currency, fx: CURRENCIES.find((c) => c.code === currency)?.fx ?? 1 });
          void liveRate(currency).then((fx) => onChange((now) => (now.currency === currency ? { fx } : {})));
        }}>
          {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
        </Select>
      )}
    </Field>
  );
}
export const RATE_NOTE = `Rates come from the European Central Bank. If today's cannot be reached, we use those from ${shortDate(FX_DATE)} ${FX_DATE.slice(0, 4)}.`;

export function VariantField({ w, onChange }: { w: Workspace; onChange: Edit }) {
  const model = MODELS[w.model];
  if (!model.variants) return null;
  return (
    <Field label={model.variantLabel}>
      {(p) => (
        <Select {...p} value={w.variant ?? ""} onChange={(e) => onChange({ variant: e.target.value || undefined })}>
          {w.model === "leads" || w.model === "store" ? <option value="">Something else (use the overall average)</option> : null}
          {model.variants!.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select>
      )}
    </Field>
  );
}

export function MeansFields({ w, onChange }: { w: Workspace; onChange: Edit }) {
  const symbol = symbolOf(w.currency);
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Field label="What can you spend each month?" help="Money you could lose without it hurting.">
        {(p) => <NumberInput {...p} value={w.monthlyBudget} unit={{ before: symbol }} onValue={(v) => onChange({ monthlyBudget: v ?? 0 })} />}
      </Field>
      <Field label="How many hours a week?" help="For marketing, honestly, on a normal week.">
        {(p) => <NumberInput {...p} value={w.weeklyHours} max={168} unit={{ after: "hours" }} onValue={(v) => onChange({ weeklyHours: v ?? 0 })} />}
      </Field>
      <Field label="What is an hour of your time worth?" help="Makes free marketing earn its place. 0 ignores your hours.">
        {(p) => <NumberInput {...p} value={w.hourlyValue} unit={{ before: symbol }} onValue={(v) => onChange({ hourlyValue: v ?? 0 })} />}
      </Field>
      <Field label="For every 1 you spend, how much must come back?" help="1 is break-even. 1.5 leaves room for being wrong.">
        {(p) => <NumberInput {...p} value={w.targetReturn} min={1} max={20} onValue={(v) => onChange({ targetReturn: v ?? 1.5 })} />}
      </Field>
    </div>
  );
}

export function StoryFields({ w, onChange, full }: { w: Workspace; onChange: Edit; full?: boolean }) {
  const [open, setOpen] = useState(!!full);
  const game = w.model === "steam" || w.model === "mobile";
  const area = (key: "offer" | "audience" | "proof" | "customerWords" | "avoid", label: string, help: string, max: number) => (
    <Field label={label} help={help} optional>
      {(p) => <Textarea {...p} maxLength={max} rows={2} value={w[key]} onChange={(e) => onChange({ [key]: e.target.value })} />}
    </Field>
  );
  return (
    <div className="grid gap-6">
      {area("offer", game ? "Describe the game in two sentences" : "What do you sell?", game ? "What does the player actually do?" : "As you would say it to a neighbour.", 600)}
      {!open ? <Button look="plain" small className="justify-self-start" onClick={() => setOpen(true)}>Add more for the Studio to work with</Button> : (
        <>
          {area("audience", "Who is it for?", game ? "Name the games they already finished." : "The person, and the moment they need you.", 600)}
          {area("proof", "What can you prove?", "Reviews, numbers, guarantees. Only things you could show someone.", 1000)}
          {area("customerWords", "Words customers actually use", "Copy lines straight from reviews and messages.", 1000)}
          {area("avoid", "Words to never use", "Separate them with commas.", 400)}
          <Field label="Website or store page" optional>
            {(p) => <Input {...p} maxLength={300} inputMode="url" value={w.site} onChange={(e) => onChange({ site: e.target.value })} />}
          </Field>
        </>
      )}
    </div>
  );
}
