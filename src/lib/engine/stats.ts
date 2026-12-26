/** Small, dependency-free statistics kit. Everything here is deterministic given a seed. */

export type Rng = () => number;

/** mulberry32: fast seeded generator, good enough for Monte Carlo at this scale. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function sampleNormal(rng: Rng): number {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** A range as people give it: "1 in 10 times lower than low, 1 in 10 higher than high". */
export interface Range {
  low: number;
  mid: number;
  high: number;
}

/** z-score of the 90th percentile. */
const Z90 = 1.2815515655446004;
const logit = (p: number) => Math.log(p / (1 - p));
const expit = (x: number) => 1 / (1 + Math.exp(-x));
const clampRate = (p: number) => Math.min(0.9999, Math.max(1e-6, p));

/**
 * Turns a standard-normal draw into a value whose P10/P50/P90 are exactly low/mid/high.
 * Amounts use a split log-normal; rates use a split logit-normal so they stay inside 0–1.
 */
export function fromRange(range: Range, z: number, isRate: boolean): number {
  if (isRate) {
    const mid = logit(clampRate(range.mid));
    const side = z < 0 ? mid - logit(clampRate(range.low)) : logit(clampRate(range.high)) - mid;
    return expit(mid + (z * Math.max(0, side)) / Z90);
  }
  if (range.mid <= 0) return 0;
  const mid = Math.log(range.mid);
  const side =
    z < 0
      ? mid - Math.log(Math.max(1e-12, range.low))
      : Math.log(Math.max(1e-12, range.high)) - mid;
  return Math.exp(mid + (z * Math.max(0, side)) / Z90);
}

export function samplePoisson(rng: Rng, mean: number): number {
  if (!(mean > 0)) return 0;
  if (mean > 60) return Math.max(0, Math.round(mean + Math.sqrt(mean) * sampleNormal(rng)));
  const limit = Math.exp(-mean);
  let k = 0;
  let p = rng();
  while (p > limit) {
    k++;
    p *= rng();
  }
  return k;
}

/** Marsaglia–Tsang. */
export function sampleGamma(rng: Rng, shape: number, rate: number): number {
  if (shape < 1) {
    return sampleGamma(rng, shape + 1, rate) * Math.pow(Math.max(rng(), 1e-300), 1 / shape);
  }
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = sampleNormal(rng);
    const v = Math.pow(1 + c * x, 3);
    if (v <= 0) continue;
    const u = Math.max(rng(), 1e-300);
    if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return (d * v) / rate;
  }
}

export function quantile(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const i = (n - 1) * Math.min(1, Math.max(0, p));
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

const LANCZOS = [
  676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  const y = x - 1;
  let sum = 0.99999999999980993;
  for (let i = 0; i < LANCZOS.length; i++) sum += LANCZOS[i] / (y + i + 1);
  const t = y + LANCZOS.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (y + 0.5) * Math.log(t) - t + Math.log(sum);
}

/** Regularised lower incomplete gamma P(a, x), i.e. the CDF of Gamma(shape=a, rate=1). */
export function gammaCdf(a: number, x: number): number {
  if (x <= 0) return 0;
  const front = Math.exp(a * Math.log(x) - x - lnGamma(a));
  if (x < a + 1) {
    let term = 1 / a;
    let sum = term;
    for (let n = 1; n < 2000; n++) {
      term *= x / (a + n);
      sum += term;
      if (term < sum * 1e-15) break;
    }
    return Math.min(1, sum * front);
  }
  let b = x + 1 - a;
  let c = 1 / 1e-300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 2000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) break;
  }
  return Math.max(0, 1 - front * h);
}

/** Share of a bell curve below z. */
export const normalCdf = (z: number): number => (1 + Math.sign(z) * gammaCdf(0.5, (z * z) / 2)) / 2;

export function gammaQuantile(shape: number, rate: number, p: number): number {
  let lo = 0;
  let hi = shape + 10 * Math.sqrt(shape) + 20;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (gammaCdf(shape, mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2 / rate;
}

export interface SplitResult {
  /** Probability that B's true rate is higher than A's. */
  probBWins: number;
  rateA: number;
  rateB: number;
  /** 80% interval for B relative to A, e.g. 0.12 = B is 12% better. */
  liftLow: number;
  liftMid: number;
  liftHigh: number;
}

/** Where a Beta belief puts its weight, on a grid fitted to that belief alone. */
function betaGrid({ alpha, beta }: { alpha: number; beta: number }) {
  const N = 4000;
  const n = alpha + beta;
  const mean = alpha / n;
  const sd = Math.sqrt((mean * (1 - mean)) / (n + 1));
  const lo = Math.max(0, mean - 9 * sd);
  const hi = Math.min(1, mean + 14 * sd);
  const step = (hi - lo) / N;
  const logs = new Float64Array(N);
  let top = -Infinity;
  for (let i = 0; i < N; i++) {
    const x = lo + (i + 0.5) * step;
    logs[i] = (alpha - 1) * Math.log(x) + (beta - 1) * Math.log1p(-x);
    if (logs[i] > top) top = logs[i];
  }
  const mass = logs.map((l) => Math.exp(l - top));
  const total = mass.reduce((t, m) => t + m, 0);
  const below = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) below[i + 1] = below[i] + mass[i] / total;
  return {
    each: (fn: (x: number, weight: number) => void) => { for (let i = 0; i < N; i++) fn(lo + (i + 0.5) * step, mass[i] / total); },
    cdf: (x: number) => {
      const at = Math.min(N, Math.max(0, (x - lo) / step));
      const i = Math.min(N - 1, Math.floor(at));
      return below[i] + (below[i + 1] - below[i]) * (at - i);
    },
  };
}

export interface Arm { trials: number; wins: number }
const beliefIn = (v: Arm) => ({ alpha: 1 + v.wins, beta: 1 + v.trials - v.wins });

/** Chance that B's true rate beats A's. Flat Beta(1,1) priors, numerical integration, no sampling noise. */
export function probBetter(a: Arm, b: Arm): number {
  const ga = betaGrid(beliefIn(a));
  let win = 0;
  betaGrid(beliefIn(b)).each((x, weight) => { win += weight * ga.cdf(x); });
  return win;
}

/** Bayesian split test: who is ahead, and by how much. */
export function compareSplit(a: Arm, b: Arm): SplitResult {
  const params = [a, b].map(beliefIn);
  const rng = createRng(7);
  const lifts = new Float64Array(6000);
  for (let i = 0; i < lifts.length; i++) {
    const draw = params.map(({ alpha, beta }) => {
      const x = sampleGamma(rng, alpha, 1);
      return x / (x + sampleGamma(rng, beta, 1));
    });
    lifts[i] = draw[1] / draw[0] - 1;
  }
  lifts.sort();
  return {
    probBWins: probBetter(a, b),
    rateA: a.trials ? a.wins / a.trials : 0,
    rateB: b.trials ? b.wins / b.trials : 0,
    liftLow: quantile(lifts, 0.1),
    liftMid: quantile(lifts, 0.5),
    liftHigh: quantile(lifts, 0.9),
  };
}

/** Visitors needed per version to detect a relative lift (two-sided 5% error, 80% power). */
export function splitSampleSize(baseRate: number, relativeLift: number): number {
  const p1 = baseRate;
  const p2 = Math.min(0.9999, baseRate * (1 + relativeLift));
  if (!(p1 > 0) || p1 >= 1 || p1 === p2) return Infinity;
  const bar = (p1 + p2) / 2;
  const n =
    Math.pow(
      1.959964 * Math.sqrt(2 * bar * (1 - bar)) +
        0.841621 * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)),
      2,
    ) / Math.pow(p2 - p1, 2);
  return Math.ceil(n);
}

/** How sure we must be before naming a winner once enough people have seen both. */
export const SPLIT_SURE = 0.99;
/** Before that, only a gap this obvious counts. */
export const SPLIT_SURE_EARLY = 0.999;

/**
 * Names a winner between two versions. "Enough people" means enough to detect a gap of a quarter.
 * Looking every day at a plain 90% rule calls a winner between identical versions more than half
 * the time. tests/unit/stats.test.ts measures the rate we publish for this one.
 */
export function judgeSplit(a: Arm, b: Arm) {
  const rate = (a.wins + b.wins) / Math.max(1, a.trials + b.trials);
  const need = splitSampleSize(Math.max(0.001, rate), 0.25);
  const more = Math.max(0, need - Math.min(a.trials, b.trials));
  const p = probBetter(a, b);
  const sure = more > 0 ? SPLIT_SURE_EARLY : SPLIT_SURE;
  const few = a.wins + b.wins < 10;
  const winner = few ? null : p >= sure ? "b" as const : p <= 1 - sure ? "a" as const : null;
  return { winner, need, more, few };
}
