import type { Range } from "./stats";
import { gammaCdf, gammaQuantile } from "./stats";

/**
 * How a bet is judged.
 *
 * Conversions arrive at some unknown rate per unit of money. We hold a gamma belief about that
 * rate and ask one question: how likely is it that the true cost per conversion is at or under
 * the target?
 *
 * The starting belief is a coin flip on purpose. Industry benchmarks shape the forecast, never
 * the verdict: in simulation, a pessimistic benchmark made the rule stop up to 26% of campaigns
 * that were really excellent. tests/unit/calibration.test.ts measures the error rates we publish.
 */
export type VerdictKind = "waiting" | "scale" | "keep" | "stop" | "unclear";

/** Certainty needed before we say scale or stop. */
export const SURE = 0.9;
/** Below this many conversions a good streak is still luck. */
export const MIN_CONVERSIONS_TO_SCALE = 5;
/** A week covers weekday and weekend behaviour. */
export const MIN_DAYS_TO_SCALE = 7;
/** Never stop before spending this many target costs. */
export const STOP_FLOOR = 3;

/** One conversion's worth of evidence, placed so the chance of being good starts at 50%. */
const START = { shape: 1, rate: Math.LN2 };

export interface VerdictInput {
  /** Money plus priced-in hours so far. */
  cost: number;
  conversions: number;
  /** Most you can pay per conversion and still hit your target return. */
  targetCost: number;
  /** The spending cap agreed before the bet started. */
  cap: number;
  daysRunning: number;
  /** The owner has ended the bet. */
  over?: boolean;
  /** This kind of work has not had the time it needs yet, so silence proves nothing. */
  early?: boolean;
}

export interface Verdict {
  kind: VerdictKind;
  /** Probability that the true cost per conversion is at or under target. */
  probGood: number;
  /** Likely true cost per conversion. */
  costPerEvent: Range;
  observedCost: number | null;
  /** 50 equally likely values for the true cost per conversion, sorted low to high. */
  grains: number[];
  /** Further spend likely to settle it at the current pace. null if it probably never will. */
  moreSpend: number | null;
  /** Why there is no answer yet. "time" means poor results from work that needs longer to show. */
  holdUp: "conversions" | "days" | "time" | null;
  /** The cap ran out on a good streak too short to trust. Worth running again with more, not a no. */
  promising: boolean;
  /** It works, but on less than a week of results. Run it longer before putting more in. */
  short: boolean;
}

const belief = (i: Pick<VerdictInput, "cost" | "conversions" | "targetCost">) => ({
  shape: START.shape + i.conversions,
  rate: START.rate * i.targetCost + i.cost,
});
const probAtOrUnder = (shape: number, rate: number, targetCost: number) =>
  1 - gammaCdf(shape, rate / targetCost);

/** The decision alone. Cheap enough to simulate thousands of campaigns with. */
export function decide(input: VerdictInput): { kind: VerdictKind; probGood: number } {
  const { cost, conversions, targetCost } = input;
  if (cost <= 0 || !(targetCost > 0)) return { kind: "waiting", probGood: 0.5 };
  const { shape, rate } = belief(input);
  const probGood = probAtOrUnder(shape, rate, targetCost);
  const done = cost >= input.cap || !!input.over;
  let kind: VerdictKind = "keep";
  if (!input.early && probGood <= 1 - SURE && cost >= STOP_FLOOR * targetCost * 0.999) kind = "stop";
  // Once the cap is spent no more days are coming, so a clear win counts, marked as short.
  else if (
    probGood >= SURE &&
    conversions >= MIN_CONVERSIONS_TO_SCALE &&
    (input.daysRunning >= MIN_DAYS_TO_SCALE || done)
  ) kind = "scale";
  else if (input.over || (done && !input.early)) kind = "unclear";
  return { kind, probGood };
}

export function judge(input: VerdictInput): Verdict {
  const { cost, conversions } = input;
  const { shape, rate } = belief(input);
  const { kind, probGood } = decide(input);
  const costAt = (p: number) => 1 / gammaQuantile(shape, rate, 1 - p);
  return {
    kind,
    probGood,
    costPerEvent: { low: costAt(0.1), mid: costAt(0.5), high: costAt(0.9) },
    observedCost: conversions > 0 ? cost / conversions : null,
    grains: Array.from({ length: 50 }, (_, i) => costAt((i + 0.5) / 50)),
    moreSpend: kind === "keep" && !input.early ? spendToSettle(shape, rate, input) : null,
    holdUp:
      kind !== "keep" ? null
        : probGood >= SURE ? (conversions < MIN_CONVERSIONS_TO_SCALE ? "conversions" : "days")
          : input.early && (probGood <= 1 - SURE || cost >= input.cap) ? "time" : null,
    promising: kind === "unclear" && probGood >= SURE,
    short: kind === "scale" && input.daysRunning < MIN_DAYS_TO_SCALE,
  };
}

function spendToSettle(shape: number, rate: number, { cost, conversions, targetCost }: VerdictInput): number | null {
  // With nothing to show yet, the only pace we have seen is none at all.
  const pace = conversions > 0 ? shape / rate : 0;
  for (let k = 0.1; k <= 30; k += 0.1) {
    const extra = k * targetCost;
    const p = probAtOrUnder(shape + pace * extra, rate + extra, targetCost);
    if (p <= 1 - SURE && cost + extra >= STOP_FLOOR * targetCost * 0.999) return extra;
    if (p >= SURE && conversions + pace * extra >= MIN_CONVERSIONS_TO_SCALE) return extra;
  }
  return null;
}
