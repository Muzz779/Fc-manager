"use client";
import { useMemo, useState } from "react";
import { Grains, GrainTable } from "@/components/grains";
import { ButtonLink } from "@/components/ui";
import { channelsFor, type ChannelId } from "@/lib/engine/channels";
import { forecast, type Business } from "@/lib/engine/forecast";
import { money } from "@/lib/format";

const own = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, sure: false }]));
interface Preset { id: string; name: string; sale: string; b: Business; budget: number; prices: number[]; channel: ChannelId }
const P = (id: string, name: string, sale: string, price: number, prices: number[], budget: number, channel: ChannelId, b: Omit<Business, "fx" | "targetReturn" | "numbers">, numbers: Record<string, number>): Preset =>
  ({ id, name, sale, budget, prices, channel, b: { ...b, fx: 1, targetReturn: 1.5, numbers: own({ price, ...numbers }) } });

const PRESETS: Preset[] = [
  P("plumber", "a plumbing business", "A first job brings in", 450, [150, 300, 450, 800, 1500], 900, "google-search", { model: "leads", variant: "home-home-improvement" }, { margin: 0.55, repeat: 1.4, close: 0.4 }),
  P("clinic", "a dental practice", "A new patient's first visit brings in", 220, [90, 150, 220, 400, 900], 1200, "meta", { model: "leads", variant: "dentists-dental-services" }, { margin: 0.6, repeat: 2, close: 0.35 }),
  P("shop", "an online candle shop", "A typical order is", 45, [25, 45, 70, 110, 180], 600, "meta", { model: "store", variant: "shopping-collectibles-gifts" }, { margin: 0.5, repeat: 1.4 }),
  P("app", "a booking app for salons", "A customer pays, each month,", 49, [12, 29, 49, 99, 199], 1500, "google-search", { model: "saas", variant: "trial" }, { margin: 0.85, repeat: 14 }),
  P("game", "a small game on Steam", "The game costs", 15, [5, 10, 15, 25, 40], 500, "meta", { model: "steam" }, { margin: 0.5 }),
];
const BUDGETS = [200, 300, 500, 600, 900, 1200, 1500, 2500, 4000, 7000];

const pick =
  "max-w-full [field-sizing:content] cursor-pointer appearance-none truncate rounded-ctl border-b-2 border-blue bg-inset px-2 py-0.5 font-[720] text-blue hover:bg-sky";

export function Demo() {
  const [id, setId] = useState("plumber");
  const preset = PRESETS.find((p) => p.id === id)!;
  const [price, setPrice] = useState(preset.b.numbers.price!.value);
  const [budget, setBudget] = useState(preset.budget);
  const [channel, setChannel] = useState<ChannelId>(preset.channel);
  const channels = channelsFor(preset.b.model, preset.b.variant).filter((c) => c.kind === "paid");
  const f = useMemo(
    () => {
      const { b } = PRESETS.find((p) => p.id === id)!;
      return forecast({ ...b, numbers: { ...b.numbers, price: { value: price, sure: false } } }, channel, budget)!;
    },
    [id, price, budget, channel],
  );
  const wins = f.grains.filter((g) => g > 0).length;
  const middle = f.profit.mid;
  const m = (v: number) => money(v, "USD");

  return (
    <div className="panel px-5 py-6 sm:px-9 sm:py-9">
      <p className="max-w-[64ch] text-[1.2rem] leading-[1.9] sm:text-[1.45rem]">
        I run{" "}
        <select aria-label="Your business" className={pick} value={id} onChange={(e) => {
          const p = PRESETS.find((x) => x.id === e.target.value)!;
          setId(p.id); setPrice(p.b.numbers.price!.value); setBudget(p.budget); setChannel(p.channel);
        }}>
          {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        . {preset.sale}{" "}
        <select aria-label="What a sale brings in" className={pick} value={price} onChange={(e) => setPrice(Number(e.target.value))}>
          {preset.prices.map((v) => <option key={v} value={v}>{m(v)}</option>)}
        </select>
        . What happens if I put{" "}
        <select aria-label="How much to spend" className={pick} value={budget} onChange={(e) => setBudget(Number(e.target.value))}>
          {BUDGETS.map((v) => <option key={v} value={v}>{m(v)}</option>)}
        </select>{" "}
        into{" "}
        <select aria-label="Where to spend it" className={pick} value={channel} onChange={(e) => setChannel(e.target.value as ChannelId)}>
          {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        ?
      </p>

      <div className="mt-7 grid gap-x-12 gap-y-7 lg:grid-cols-[1fr_17rem]">
        <Grains
          pour values={f.grains} mark={0} good="above" floor={-budget} format={m} markLabel="Break even"
          goodLabel="futures make money" badLabel="lose money"
          summary={`Fifty equally likely results of spending ${m(budget)}. ${wins} make money and ${50 - wins} lose money. The middle result is ${m(middle)}.`}
        />
        <div aria-live="polite" className="self-end lg:pb-9">
          <p className="type-head">
            {wins === 0 ? "None of 50 futures make money." : `${wins} of 50 futures make money.`}
          </p>
          <p className="mt-2 text-soft">
            {middle < 0 ? `The middle one loses ${m(-middle)}.` : `The middle one makes ${m(middle)}.`}{" "}
            {f.customers.low === 0
              ? "At the unlucky end you get no customers at all."
              : `At the unlucky end you get ${Math.round(f.customers.low)} customer${Math.round(f.customers.low) === 1 ? "" : "s"}.`}
          </p>
          <p className="type-small mt-3 text-soft">Uses US ad prices. Your own numbers narrow it down.</p>
          <ButtonLink href="/app/setup" className="mt-5">Use my own numbers</ButtonLink>
        </div>
      </div>
      <GrainTable values={f.grains} format={m} what="Money made or lost in fifty equally likely results" />
    </div>
  );
}
