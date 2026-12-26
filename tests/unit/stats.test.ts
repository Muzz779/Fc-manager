import { describe, expect, it } from "vitest";
import {
  compareSplit, createRng, fromRange, gammaCdf, gammaQuantile, lnGamma, quantile,
  sampleGamma, sampleNormal, samplePoisson, splitSampleSize,
} from "@/lib/engine/stats";

describe("distributions", () => {
  it("matches known gamma values", () => {
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 10);
    expect(lnGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 10);
    // Gamma(1) is exponential; Gamma(3) at 2 has the closed form 1 - e^-2 (1 + 2 + 2).
    expect(gammaCdf(1, 2)).toBeCloseTo(1 - Math.exp(-2), 12);
    expect(gammaCdf(3, 2)).toBeCloseTo(1 - Math.exp(-2) * 5, 12);
    // Gamma(0.5) at x is erf(sqrt(x)); erf(0.316228) = 0.34527915
    expect(gammaCdf(0.5, 0.1)).toBeCloseTo(0.3452791532, 8);
  });
  it("inverts its own quantile", () => {
    for (const shape of [0.5, 1, 4, 60, 400]) for (const p of [0.01, 0.1, 0.5, 0.9, 0.99]) {
      expect(gammaCdf(shape, gammaQuantile(shape, 3, p) * 3)).toBeCloseTo(p, 6);
    }
  });
  it("hits the stated low, middle and high exactly", () => {
    const z90 = 1.2815515655;
    for (const isRate of [true, false]) {
      const r = { low: 0.02, mid: 0.05, high: 0.4 };
      expect(fromRange(r, -z90, isRate)).toBeCloseTo(0.02, 6);
      expect(fromRange(r, 0, isRate)).toBeCloseTo(0.05, 6);
      expect(fromRange(r, z90, isRate)).toBeCloseTo(0.4, 6);
    }
    expect(fromRange({ low: 0.3, mid: 0.6, high: 0.95 }, 8, true)).toBeLessThan(1);
  });
  it("samples with the right mean and spread", () => {
    const rng = createRng(11);
    const draw = (f: () => number, n = 60000) => {
      const xs = Array.from({ length: n }, f);
      const m = xs.reduce((a, b) => a + b, 0) / n;
      return { m, sd: Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / n) };
    };
    const n = draw(() => sampleNormal(rng));
    expect(n.m).toBeCloseTo(0, 1);
    expect(n.sd).toBeCloseTo(1, 1);
    for (const mean of [0.4, 7, 200]) {
      const p = draw(() => samplePoisson(rng, mean));
      expect(p.m / mean).toBeCloseTo(1, 1);
      expect(p.sd / Math.sqrt(mean)).toBeCloseTo(1, 1);
    }
    const g = draw(() => sampleGamma(rng, 0.5, 2));
    expect(g.m).toBeCloseTo(0.25, 1);
  });
  it("interpolates quantiles", () => expect(quantile([0, 10], 0.25)).toBe(2.5));
});

describe("split test", () => {
  it("is a coin flip for equal results and symmetric otherwise", () => {
    expect(compareSplit({ trials: 500, wins: 25 }, { trials: 500, wins: 25 }).probBWins).toBeCloseTo(0.5, 6);
    const ab = compareSplit({ trials: 1000, wins: 40 }, { trials: 1000, wins: 58 }).probBWins;
    const ba = compareSplit({ trials: 1000, wins: 58 }, { trials: 1000, wins: 40 }).probBWins;
    expect(ab + ba).toBeCloseTo(1, 6);
    expect(ab).toBeGreaterThan(0.95);
    expect(ab).toBeLessThan(0.985);
  });
  it("matches the closed form for one trial each", () => {
    // P(B>A) with A~Beta(1,2), B~Beta(2,1) is 5/6.
    expect(compareSplit({ trials: 1, wins: 0 }, { trials: 1, wins: 1 }).probBWins).toBeCloseTo(5 / 6, 3);
  });
  it("gives the textbook sample size", () => {
    // 5% to 6%, 80% power, 5% two-sided: about 8,158 per arm.
    expect(splitSampleSize(0.05, 0.2)).toBeGreaterThan(8100);
    expect(splitSampleSize(0.05, 0.2)).toBeLessThan(8220);
    expect(splitSampleSize(0, 0.2)).toBe(Infinity);
  });
});
