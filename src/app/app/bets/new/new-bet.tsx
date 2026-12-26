"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { symbolOf } from "@/components/app/details";
import { useBusiness } from "@/components/app/use";
import { Button, ButtonLink, Field, Input, Note, NumberInput, PageHead, Select, Textarea } from "@/components/ui";
import { channelById, channelsFor, channelWhy, type ChannelId } from "@/lib/engine/channels";
import { addDays } from "@/lib/engine/launch";
import { testBudget } from "@/lib/engine/plan";
import { STOP_FLOOR } from "@/lib/engine/verdict";
import { count, tidy } from "@/lib/format";
import { edit } from "@/lib/store";
import { MAX_BETS, defaultTargetCost, newId, toBusiness, today } from "@/lib/workspace";

export function NewBet() {
  const { w, model, m } = useBusiness();
  const router = useRouter();
  const params = useSearchParams();
  const options = channelsFor(w.model, w.variant);
  const asked = params.get("channel");
  const [id, setId] = useState<ChannelId>((options.find((c) => c.id === asked) ?? options[0]).id);
  const channel = channelById(id);
  const target0 = tidy(defaultTargetCost(w, id));
  const capAsked = Number(params.get("cap"));
  const [name, setName] = useState("");
  const [why, setWhy] = useState("");
  const [start, setStart] = useState(today);
  const [target, setTarget] = useState<number | null>(null);
  const [cap, setCap] = useState<number | null>(capAsked > 0 && capAsked < 1e9 ? capAsked : null);
  const [hourly, setHourly] = useState<number | null>(w.hourlyValue || null);
  const [tried, setTried] = useState(false);

  const effort = channel.kind === "effort";
  const targetCost = target ?? target0;
  const enough = effort ? Math.max(STOP_FLOOR * targetCost, channel.hours * (hourly ?? 0)) : testBudget(toBusiness(w), channel);
  const limit = cap ?? tidy(enough);
  const symbol = symbolOf(w.currency);
  const latest = addDays(today(), 366);
  const errors = {
    name: name.trim() ? null : "Name it after the one thing you are testing",
    hourly: effort && !hourly ? "Without this, hours cost nothing and every free channel looks brilliant" : null,
    target: targetCost > 0 ? null : "Set a limit above zero",
    cap: limit > 0 ? null : "Set a cap above zero",
    start: start >= "2000-01-01" && start <= latest ? null : "Pick a date within the next year",
    full: w.bets.length < MAX_BETS ? null : `This business already has ${MAX_BETS} bets. Delete an old one first.`,
  };
  const tooSmall = limit < STOP_FLOOR * targetCost * 0.999;

  return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault();
      setTried(true);
      if (Object.values(errors).some(Boolean)) {
        const form = e.currentTarget;
        requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
        return;
      }
      const bet = newId();
      edit((x) => ({
        hourlyValue: effort ? hourly ?? 0 : x.hourlyValue,
        bets: [...x.bets, { id: bet, name: name.trim(), channel: id, why: why.trim(), cap: limit, targetCost, start, status: "running", entries: [] }],
      }));
      router.push(`/app/bets/${bet}`);
    }}>
      <PageHead title="Start a bet">Decide what losing looks like now, while you are calm. You cannot change the limits once it is running.</PageHead>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="panel grid gap-6 p-5 sm:p-8">
          <Field label="Where">
            {(p) => (
              <Select {...p} value={id} onChange={(e) => { setId(e.target.value as ChannelId); setTarget(null); setCap(null); }}>
                {(["paid", "effort"] as const).map((k) => (
                  <optgroup key={k} label={k === "paid" ? "Costs money" : "Costs hours"}>
                    {options.filter((c) => c.kind === k).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </optgroup>
                ))}
              </Select>
            )}
          </Field>
          <Field label="What exactly are you testing?" help="One idea. If two things change, you will not know which one worked." error={tried ? errors.name : null}>
            {(p) => <Input {...p} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder={effort ? "Referral message to last year's customers" : "Search ads for one service in one area"} />}
          </Field>
          <Field label="Why might it work?" optional>
            {(p) => <Textarea {...p} rows={2} maxLength={600} value={why} onChange={(e) => setWhy(e.target.value)} />}
          </Field>
          {effort && (
            <Field label="What is an hour of your time worth?" help={`This test takes about ${count(channel.hours, "hour", "hours")}. Time is what it costs you.`} error={tried ? errors.hourly : null}>
              {(p) => <NumberInput {...p} className="max-w-56" value={hourly} unit={{ before: symbol }} onValue={setHourly} />}
            </Field>
          )}
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label={`Most one ${model.event.one} may cost`} help={`${m(target0)} is what your numbers can carry from this channel.`} error={tried ? errors.target : null}>
              {(p) => <NumberInput {...p} value={targetCost} unit={{ before: symbol }} onValue={(v) => setTarget(v ?? 0)} />}
            </Field>
            <Field label="Most you will risk in total" help={effort ? "Money plus your hours." : "The bet stops here, whatever happens."} error={tried ? errors.cap : null}>
              {(p) => <NumberInput {...p} value={limit} unit={{ before: symbol }} onValue={(v) => setCap(v ?? 0)} />}
            </Field>
            <Field label="Start date" error={tried ? errors.start : null}>
              {(p) => <Input {...p} type="date" max={latest} value={start} onChange={(e) => setStart(e.target.value)} />}
            </Field>
          </div>
          {targetCost > target0 * 1.05 && target0 > 0 && <Note kind="warn">At {m(targetCost)} each you would miss your own target return. Only do this if your numbers page is out of date.</Note>}
          {tooSmall && <Note kind="warn">This cap is too small to give an answer. Below {m(STOP_FLOOR * targetCost)} the result is mostly luck.</Note>}
          {!effort && w.monthlyBudget > 0 && limit > w.monthlyBudget && <Note kind="warn">The cap is above your monthly budget of {m(w.monthlyBudget)}.</Note>}
          {tried && errors.full && <Note kind="bad">{errors.full}</Note>}
          <div className="flex flex-wrap gap-3"><Button type="submit">Start the bet</Button><ButtonLink look="plain" href="/app/bets">Cancel</ButtonLink></div>
        </div>
        <aside aria-labelledby="how">
          <h2 id="how" className="type-head">The smallest honest version</h2>
          <p className="mt-2 text-soft">{channelWhy(channel, w.model)}</p>
          <ol className="mt-4 list-decimal space-y-2 pl-5">{channel.setup.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="mt-4 text-soft">Give it at least {count(Math.round(channel.minDays / 7), "week", "weeks")}.</p>
        </aside>
      </div>
    </form>
  );
}
