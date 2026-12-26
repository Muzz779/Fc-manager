import { channelById, channelsFor, type ChannelDef, type ChannelId } from "./channels";
import { MODELS, businessPrior, type ModelId, type Prior, type StageDef, type StageKey } from "./models";
import {
  createRng, fromRange, hashSeed, quantile, sampleGamma, sampleNormal, samplePoisson, type Range,
} from "./stats";

/** What the owner told us about one stage. */
export interface OwnNumber {
  value: number;
  /** true: measured. false: a guess, so it gets a wider range. */
  sure: boolean;
}

export interface Business {
  model: ModelId;
  variant?: string;
  /** Units of the owner's currency per US dollar. */
  fx: number;
  numbers: Partial<Record<StageKey, OwnNumber>>;
  /** Money back per 1 spent that makes marketing worth it. 1 is break-even. */
  targetReturn: number;
}

export interface Stage extends Prior {
  def: StageDef;
  own: boolean;
}
export type Stages = Partial<Record<StageKey, Stage>>;

/** Evidence from bets already run on a channel: conversions seen and money spent. */
export interface Learned {
  conversions: number;
  cost: number;
}

const OWN_SPREAD = { sure: 1.15, guess: 1.6 };
const capRate = (v: number) => Math.min(0.98, v);

/**
 * People who arrive from an ad know you less than your usual visitors, so they enquire and buy less
 * often. There is no trustworthy public figure for how much less. These multipliers on
 * [low, middle, high] are our judgement, stated on /how-it-decides, and real results replace them.
 */
export const COLDNESS: Record<"searching" | "browsing", { convert: number[]; close: number[] }> = {
  searching: { convert: [0.6, 0.95, 1.3], close: [0.7, 0.95, 1.15] },
  browsing: { convert: [0.4, 0.7, 1.1], close: [0.4, 0.7, 1.1] },
};

export function resolveStages(b: Business, channel?: ChannelDef): Stages {
  const fromChannel = channel?.prior?.(b.model, b.variant) ?? {};
  const out: Stages = {};
  for (const def of MODELS[b.model].stages) {
    let prior: Prior | undefined = fromChannel[def.key];
    if (!prior && def.scope !== "traffic") prior = businessPrior(b.model, def.key, b.variant);
    if (!prior) {
      // No channel given: use the cheapest sourced way in, so the overview still has a cost.
      const fallback = channelsFor(b.model, b.variant).find((c) => c.kind === "paid")!;
      prior = fallback.prior!(b.model, b.variant)![def.key]!;
    }
    const rateOfExchange = def.kind === "money" ? b.fx : 1;
    const scaled: Prior = {
      ...prior,
      low: prior.low * rateOfExchange,
      mid: prior.mid * rateOfExchange,
      high: prior.high * rateOfExchange,
      good: prior.good * rateOfExchange,
    };
    // What a click costs depends on the channel, so one typed-in figure cannot stand for all of them.
    const own = def.scope === "traffic" ? undefined : b.numbers[def.key];
    if (own && own.value > 0) {
      const k = own.sure ? OWN_SPREAD.sure : OWN_SPREAD.guess;
      const cap = def.kind === "rate" ? capRate : (v: number) => v;
      const floor = def.key === "repeat" ? 1 : 0;
      // Economics have no meaningful benchmark, so "good" is a realistic step up from today.
      const good =
        def.scope === "economics"
          ? def.key === "margin"
            ? Math.min(0.95, own.value + (1 - own.value) * 0.15)
            : def.key === "repeat"
              ? own.value * 1.25
              : own.value * 1.1
          : scaled.good;
      out[def.key] = {
        def, own: true, source: "you", good,
        low: Math.max(floor, own.value / k), mid: own.value, high: cap(own.value * k),
      };
    } else {
      out[def.key] = { def, own: false, ...scaled };
    }
    const measuredOnAds = !own && !!fromChannel[def.key];
    if (channel?.mood && !measuredOnAds && (def.key === "convert" || def.key === "close")) {
      const s = out[def.key]!;
      const [low, mid, high] = COLDNESS[channel.mood][def.key];
      out[def.key] = { ...s, low: s.low * low, mid: s.mid * mid, high: capRate(s.high * high), good: s.good * mid };
    }
  }
  return out;
}

export type Values = Partial<Record<StageKey, number>>;
const v = (values: Values, key: StageKey) => values[key] ?? 1;

/** Days an average install is active over 180 days, from a power curve through D1, D7 and D30. */
export function activeDays(d1: number, d7: number, d30: number, horizon = 180): number {
  const xs = [0, Math.log(7), Math.log(30)];
  // Retention cannot rise with time, whatever the inputs say.
  const c7 = Math.min(d1, d7);
  const c30 = Math.min(c7, d30);
  const ys = [d1, c7, c30].map((r) => Math.log(Math.max(1e-6, r)));
  const mx = (xs[0] + xs[1] + xs[2]) / 3;
  const my = (ys[0] + ys[1] + ys[2]) / 3;
  let num = 0;
  let den = 0;
  for (let i = 0; i < 3; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const slope = num / den;
  const a = Math.exp(my - slope * mx);
  let days = 1; // the day of install
  for (let d = 1; d <= horizon; d++) days += Math.min(1, a * Math.pow(d, slope));
  return days;
}

export interface Economics {
  /** Cost of one counted action: enquiry, order, sign-up, wishlist, install. */
  costPerEvent: number;
  /** Counted actions that become customers. */
  customersPerEvent: number;
  /** What one customer leaves you after direct costs. */
  valuePerCustomer: number;
  valuePerEvent: number;
  costPerCustomer: number;
  /** Money back for each 1 spent. */
  returnPerUnit: number;
}

export function economics(model: ModelId, values: Values): Economics {
  let costPerEvent: number;
  let customersPerEvent = 1;
  let valuePerCustomer: number;
  if (model === "mobile") {
    costPerEvent = v(values, "cpi");
    valuePerCustomer =
      activeDays(v(values, "d1"), v(values, "d7"), v(values, "d30")) * v(values, "arpdau") * v(values, "margin");
  } else {
    costPerEvent = v(values, "cpc") / v(values, "convert");
    if (model !== "store") customersPerEvent = v(values, "close");
    valuePerCustomer = v(values, "price") * v(values, "margin") * v(values, "repeat");
  }
  const valuePerEvent = customersPerEvent * valuePerCustomer;
  return {
    costPerEvent, customersPerEvent, valuePerCustomer, valuePerEvent,
    costPerCustomer: costPerEvent / customersPerEvent,
    returnPerUnit: valuePerEvent / costPerEvent,
  };
}

export function midValues(stages: Stages): Values {
  return Object.fromEntries(Object.entries(stages).map(([k, s]) => [k, s.mid]));
}

export interface Forecast {
  budget: number;
  profit: Range;
  customers: Range;
  events: Range;
  costPerEvent: Range;
  costPerCustomer: Range;
  returnPerUnit: Range;
  probProfit: number;
  probTarget: number;
  /** 50 equally likely outcomes, sorted: money back minus money spent. */
  grains: number[];
  /** True when bets already run on this channel shaped the forecast. */
  learned: boolean;
}

export const GRAINS = 50;
const RUNS = 4000;

const spreadOf = (sorted: Float64Array): Range => ({
  low: quantile(sorted, 0.1), mid: quantile(sorted, 0.5), high: quantile(sorted, 0.9),
});

/**
 * Gamma belief about "conversions per unit of money" on a channel before any spending.
 * Matches the spread of the starting ranges, then is capped at two conversions' worth of
 * evidence so a handful of real results outweighs any benchmark.
 */
export function rateBelief(stages: Stages, model: ModelId): { shape: number; rate: number } {
  const mid = economics(model, midValues(stages)).costPerEvent;
  const keys: StageKey[] = model === "mobile" ? ["cpi"] : ["cpc", "convert"];
  let variance = 0;
  for (const key of keys) {
    const s = stages[key]!;
    variance += Math.pow(Math.log(s.high / s.low) / (2 * 1.2815515655), 2);
  }
  const shape = Math.min(2, 1 / (Math.exp(variance) - 1));
  return { shape, rate: shape * mid };
}

export function forecast(b: Business, channelId: ChannelId, budget: number, learned?: Learned): Forecast | null {
  const channel = channelById(channelId);
  const hasEvidence = !!learned && learned.cost > 0;
  if (channel.kind !== "paid" && !(hasEvidence && learned.conversions > 0)) return null;
  const stages = resolveStages(b, channel);
  const defs = MODELS[b.model].stages;
  const rng = createRng(hashSeed(`${b.model}|${b.variant}|${channelId}`));
  const belief =
    channel.kind === "paid"
      ? rateBelief(stages, b.model)
      : { shape: 0.5, rate: 0.5 * (learned!.cost / learned!.conversions) };

  const cols = {
    profit: new Float64Array(RUNS), customers: new Float64Array(RUNS), events: new Float64Array(RUNS),
    cpe: new Float64Array(RUNS), cpc: new Float64Array(RUNS), ret: new Float64Array(RUNS),
  };
  let wins = 0;
  let targets = 0;
  for (let i = 0; i < RUNS; i++) {
    const values: Values = {};
    for (const def of defs) values[def.key] = fromRange(stages[def.key]!, sampleNormal(rng), def.kind === "rate");
    const e = economics(b.model, values);
    const cpe = hasEvidence
      ? 1 / sampleGamma(rng, belief.shape + learned!.conversions, belief.rate + learned!.cost)
      : e.costPerEvent;
    const events = samplePoisson(rng, budget / cpe);
    // Counting customers one by one keeps small tests honest about luck.
    let customers = events;
    if (e.customersPerEvent < 1) {
      if (events > 80) {
        const mean = events * e.customersPerEvent;
        const sd = Math.sqrt(mean * (1 - e.customersPerEvent));
        customers = Math.min(events, Math.max(0, Math.round(mean + sd * sampleNormal(rng))));
      } else {
        customers = 0;
        for (let k = 0; k < events; k++) if (rng() < e.customersPerEvent) customers++;
      }
    }
    const money = customers * e.valuePerCustomer;
    cols.profit[i] = money - budget;
    cols.customers[i] = customers;
    cols.events[i] = events;
    cols.cpe[i] = cpe;
    cols.cpc[i] = cpe / e.customersPerEvent;
    // The long-run return, without the luck of a small test.
    cols.ret[i] = e.valuePerEvent / cpe;
    if (cols.ret[i] > 1) wins++;
    if (cols.ret[i] >= b.targetReturn) targets++;
  }
  Object.values(cols).forEach((c) => c.sort());
  return {
    budget,
    profit: spreadOf(cols.profit),
    customers: spreadOf(cols.customers),
    events: spreadOf(cols.events),
    costPerEvent: spreadOf(cols.cpe),
    costPerCustomer: spreadOf(cols.cpc),
    returnPerUnit: spreadOf(cols.ret),
    probProfit: wins / RUNS,
    probTarget: targets / RUNS,
    grains: Array.from({ length: GRAINS }, (_, i) => quantile(cols.profit, (i + 0.5) / GRAINS)),
    learned: hasEvidence,
  };
}

export interface Lever {
  key: StageKey;
  def: StageDef;
  now: number;
  good: number;
  /** Money back per 1 spent today, and if this stage alone reached "good". */
  before: number;
  after: number;
  /** after ÷ before. 1.4 means 40% more back from the same spend. */
  gain: number;
  source: string;
  own: boolean;
}

/** Which single stage, brought up to "good", would return the most from the same spend? */
export function levers(b: Business, channel?: ChannelDef): Lever[] {
  const stages = resolveStages(b, channel);
  // Compare like with like: the owner's own rates against what is good for a business like theirs.
  const plain = resolveStages(b);
  for (const key of ["convert", "close"] as const) {
    if (stages[key]?.own || (stages[key] && channel?.mood && !channel.prior?.(b.model, b.variant)?.[key])) stages[key] = plain[key];
  }
  const now = midValues(stages);
  const before = economics(b.model, now).returnPerUnit;
  return MODELS[b.model].stages
    .map((def) => {
      const s = stages[def.key]!;
      const cost = def.scope === "traffic";
      const good = cost ? Math.min(s.good, s.mid) : Math.max(s.good, s.mid);
      const after = economics(b.model, { ...now, [def.key]: good }).returnPerUnit;
      return { key: def.key, def, now: s.mid, good, before, after, gain: after / before, source: s.source, own: s.own };
    })
    .sort((x, y) => y.gain - x.gain);
}

export interface Unknown {
  key: StageKey;
  def: StageDef;
  /** Share of the forecast's total uncertainty that comes from this stage, 0–1. */
  share: number;
  own: boolean;
}

/** Which unknown is doing most to widen the forecast? That is the number to go and find. */
export function unknowns(b: Business, channel?: ChannelDef): Unknown[] {
  const stages = resolveStages(b, channel);
  const mid = midValues(stages);
  const swing = MODELS[b.model].stages.map((def) => {
    const s = stages[def.key]!;
    const at = (x: number) => Math.log(economics(b.model, { ...mid, [def.key]: x }).returnPerUnit);
    return { key: def.key, def, own: s.own, share: Math.pow(at(s.high) - at(s.low), 2) };
  });
  const total = swing.reduce((t, s) => t + s.share, 0) || 1;
  return swing.map((s) => ({ ...s, share: s.share / total })).sort((x, y) => y.share - x.share);
}
