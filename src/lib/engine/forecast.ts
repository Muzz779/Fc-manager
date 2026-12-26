import { channelById, channelsFor, type ChannelDef, type ChannelId } from "./channels";
import { MODELS, businessPrior, type ModelId, type Prior, type StageDef, type StageKey } from "./models";
import {
  createRng, fromRange, hashSeed, normalCdf, quantile, sampleGamma, sampleNormal, samplePoisson, type Range,
} from "./stats";

export type Mood = "searching" | "browsing";

/** What the owner told us about one stage. */
export interface OwnNumber {
  value: number;
  /** true: measured. false: a guess, so it gets a wider range. */
  sure: boolean;
  /** Set when it was measured on people from ads, and which kind. It needs no discount for that kind. */
  ads?: Mood;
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
export const COLDNESS: Record<Mood, { convert: number[]; close: number[] }> = {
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
      if (own?.ads === channel.mood) continue;
      // Measured on the other kind of ad: undo that kind's usual discount before applying this one.
      const undo = own?.ads ? COLDNESS[own.ads][def.key][1] : 1;
      const price = (b.numbers.price?.value ?? businessPrior(b.model, "price", b.variant).mid * b.fx) / b.fx;
      const less = def.key === "convert" ? channel.colder?.(b.model, price) ?? 1 : 1;
      const [low, mid, high] = COLDNESS[channel.mood][def.key].map((x) => (x * less) / undo);
      out[def.key] = { ...s, low: s.low * low, mid: capRate(s.mid * mid), high: capRate(s.high * high), good: capRate(s.good * mid) };
    }
  }
  return out;
}

export type Values = Partial<Record<StageKey, number>>;
const v = (values: Values, key: StageKey) => values[key] ?? 1;

/**
 * How fast retention keeps falling after day 30: twice the days, half the players. Between day 7
 * and day 30 the published median falls a little faster (-1.14) and the top quarter a little
 * slower (-0.92). Fixed, because a slope taken from the owner's own figures would make a better
 * day 7 look like a worse business.
 */
export const TAIL_SLOPE = -1;

/** Days an average install is active over 180 days, through D1, D7 and D30 exactly. */
export function activeDays(d1: number, d7: number, d30: number, horizon = 180): number {
  // Retention cannot rise with time, whatever the inputs say.
  const c1 = Math.max(1e-9, d1);
  const c7 = Math.max(1e-9, Math.min(c1, d7));
  const c30 = Math.max(1e-9, Math.min(c7, d30));
  const early = Math.log(c7 / c1) / Math.log(7);
  const late = Math.log(c30 / c7) / Math.log(30 / 7);
  let days = 1; // the day of install
  for (let d = 1; d <= horizon; d++) {
    days += d <= 7 ? c1 * Math.pow(d, early) : d <= 30 ? c7 * Math.pow(d / 7, late) : c30 * Math.pow(d / 30, TAIL_SLOPE);
  }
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
/** How many of the 50 make money. Every screen quotes this figure, so they always agree. */
export const goodGrains = (f: Pick<Forecast, "grains">) => f.grains.filter((g) => g > 0).length;
const RUNS = 4000;

const spreadOf = (sorted: Float64Array): Range => ({
  low: quantile(sorted, 0.1), mid: quantile(sorted, 0.5), high: quantile(sorted, 0.9),
});

/** Knots at these many standard deviations from the middle describe the starting belief. */
const KNOTS = Array.from({ length: 23 }, (_, i) => (i - 11) / 5);

/**
 * What we believe one counted action costs on a channel, as a curve: standard deviations from the
 * middle (z) against log cost. In z the starting belief is a plain bell curve, so results can be
 * folded in exactly, and no results means no change.
 */
interface CostCurve { toLog: (z: number) => number; toZ: (log: number) => number }

function startingCost(model: ModelId, stages: Stages, seed: string): CostCurve {
  const defs = MODELS[model].stages;
  const rng = createRng(hashSeed(seed));
  const logs = new Float64Array(RUNS);
  for (let i = 0; i < RUNS; i++) {
    const values: Values = {};
    for (const def of defs) if (def.scope === "traffic" || def.key === "convert") values[def.key] = fromRange(stages[def.key]!, sampleNormal(rng), def.kind === "rate");
    logs[i] = Math.log(economics(model, values).costPerEvent);
  }
  logs.sort();
  const at = KNOTS.map((z) => quantile(logs, normalCdf(z)));
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + 1e-6);
  // Beyond the last knots, carry on along the average slope of the outer half.
  const n = at.length - 1;
  const left = (at[5] - at[0]) / (KNOTS[5] - KNOTS[0]);
  const right = (at[n] - at[n - 5]) / (KNOTS[n] - KNOTS[n - 5]);
  const along = (x: number, xs: number[], ys: number[], before: number, after: number) => {
    if (x <= xs[0]) return ys[0] + (x - xs[0]) * before;
    if (x >= xs[n]) return ys[n] + (x - xs[n]) * after;
    let i = 1;
    while (xs[i] < x) i++;
    return ys[i - 1] + ((x - xs[i - 1]) / (xs[i] - xs[i - 1])) * (ys[i] - ys[i - 1]);
  };
  return {
    toLog: (z) => along(z, KNOTS, at, left, right),
    toZ: (log) => along(log, at, KNOTS, 1 / left, 1 / right),
  };
}

/**
 * Folds logged results into the starting belief. Returns a function from "how lucky a draw was" to
 * the cost it now stands for. Counts of actions follow a Poisson law at a rate of 1 per cost.
 */
function learnCost(curve: CostCurve, { conversions, cost }: Learned): (z: number) => number {
  const score = (z: number) => {
    const log = curve.toLog(z);
    return -z * z / 2 - conversions * log - cost * Math.exp(-log);
  };
  // The score has one peak. Close in on it until the grid is fine enough to describe it.
  const N = 800;
  let lo = -40;
  let hi = 40;
  let zs: number[] = [];
  let scores: number[] = [];
  for (let round = 0; round < 6; round++) {
    const step = (hi - lo) / N;
    zs = Array.from({ length: N + 1 }, (_, i) => lo + i * step);
    scores = zs.map(score);
    const top = Math.max(...scores);
    const inside = zs.filter((_, i) => scores[i] > top - 25);
    const from = inside[0] - step;
    const to = inside[inside.length - 1] + step;
    if ((to - from) > (hi - lo) * 0.5) break;
    lo = from;
    hi = to;
  }
  const top = Math.max(...scores);
  const mass = scores.map((s) => Math.exp(s - top));
  const cdf = new Float64Array(zs.length);
  for (let i = 1; i < zs.length; i++) cdf[i] = cdf[i - 1] + (mass[i] + mass[i - 1]) / 2;
  const total = cdf[cdf.length - 1];
  return (z) => {
    const want = normalCdf(z) * total;
    let a = 0;
    let b = cdf.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (cdf[m] < want) a = m;
      else b = m;
    }
    const share = cdf[b] > cdf[a] ? (want - cdf[a]) / (cdf[b] - cdf[a]) : 0;
    return Math.exp(curve.toLog(zs[a] + Math.min(1, Math.max(0, share)) * (zs[b] - zs[a])));
  };
}

const seedFor = (b: Business, channelId: string) => `${b.model}|${b.variant}|${channelId}`;

/** The middle of what we expect one counted action to cost on a channel, results so far included. */
export function likelyCost(b: Business, channel?: ChannelDef, learned?: Learned): number {
  const stages = resolveStages(b, channel);
  if (channel?.kind === "paid" && learned && learned.cost > 0) return learnCost(startingCost(b.model, stages, seedFor(b, channel.id)), learned)(0);
  return economics(b.model, midValues(stages)).costPerEvent;
}

export function forecast(b: Business, channelId: ChannelId, budget: number, learned?: Learned): Forecast | null {
  const channel = channelById(channelId);
  const hasEvidence = !!learned && learned.cost > 0;
  if (channel.kind !== "paid" && !(hasEvidence && learned.conversions > 0)) return null;
  const stages = resolveStages(b, channel);
  const defs = MODELS[b.model].stages;
  // Two streams: what is true, and luck. Sharing one would reshuffle the truth whenever luck changed.
  const truth = createRng(hashSeed(seedFor(b, channelId)));
  const luck = createRng(hashSeed(`${seedFor(b, channelId)}|luck`));
  // Paid channels start from published figures. Free ones have none, so only their own results count.
  const start = hasEvidence && channel.kind === "paid" ? startingCost(b.model, stages, seedFor(b, channelId)) : null;
  const update = start && learnCost(start, learned!);

  const cols = {
    profit: new Float64Array(RUNS), customers: new Float64Array(RUNS), events: new Float64Array(RUNS),
    cpe: new Float64Array(RUNS), cpc: new Float64Array(RUNS), ret: new Float64Array(RUNS),
  };
  let wins = 0;
  let targets = 0;
  for (let i = 0; i < RUNS; i++) {
    const values: Values = {};
    for (const def of defs) values[def.key] = fromRange(stages[def.key]!, sampleNormal(truth), def.kind === "rate");
    const e = economics(b.model, values);
    const cpe = update
      ? update(start!.toZ(Math.log(e.costPerEvent)))
      : hasEvidence ? 1 / sampleGamma(truth, 0.5 + learned!.conversions, learned!.cost) : e.costPerEvent;
    const events = samplePoisson(luck, budget / cpe);
    // Counting customers one by one keeps small tests honest about luck.
    let customers = events;
    if (e.customersPerEvent < 1) {
      if (events > 80) {
        const mean = events * e.customersPerEvent;
        const sd = Math.sqrt(mean * (1 - e.customersPerEvent));
        customers = Math.min(events, Math.max(0, Math.round(mean + sd * sampleNormal(luck))));
      } else {
        customers = 0;
        for (let k = 0; k < events; k++) if (luck() < e.customersPerEvent) customers++;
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
  /** True when this stands for the whole cost of one action, narrowed by the owner's own bets. */
  learned: boolean;
}

/**
 * Which unknown is doing most to widen the forecast? That is the number to go and find. Once a
 * channel has results, its click price and conversion rate stop mattering on their own: what is
 * left is how sure those results make us of the cost.
 */
export function unknowns(b: Business, channel?: ChannelDef, learned?: Learned): Unknown[] {
  const stages = resolveStages(b, channel);
  const mid = midValues(stages);
  const known = !!channel && channel.kind === "paid" && !!learned && learned.cost > 0;
  const swing = MODELS[b.model].stages
    .filter((def) => !(known && def.key === "convert"))
    .map((def) => {
      const s = stages[def.key]!;
      if (known && def.scope === "traffic") {
        const cost = learnCost(startingCost(b.model, stages, seedFor(b, channel.id)), learned);
        return { key: def.key, def, own: s.own, learned: true, share: Math.pow(Math.log(cost(1.2815515655) / cost(-1.2815515655)), 2) };
      }
      const at = (x: number) => Math.log(economics(b.model, { ...mid, [def.key]: x }).returnPerUnit);
      return { key: def.key, def, own: s.own, learned: false, share: Math.pow(at(s.high) - at(s.low), 2) };
    });
  const total = swing.reduce((t, s) => t + s.share, 0) || 1;
  return swing.map((s) => ({ ...s, share: s.share / total })).sort((x, y) => y.share - x.share);
}
