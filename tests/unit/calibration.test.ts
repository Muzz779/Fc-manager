import { describe, expect, it } from "vitest";
import { createRng, samplePoisson } from "@/lib/engine/stats";
import { TEST_MULTIPLE_FOR_TESTS, simulateRule } from "./simulate";
import { decide, judge, STOP_FLOOR } from "@/lib/engine/verdict";
import { CALIBRATION } from "@/lib/engine/calibration";

/**
 * The claims on /how-it-decides are checked here. Each row runs thousands of fake campaigns with a
 * known true cost, looked at every day for four weeks, and counts how often the rule is wrong.
 */
describe("the verdict rule, checked daily for 28 days", () => {
  for (const row of CALIBRATION) {
    it(`true cost ${row.truth}x target`, () => {
      const r = simulateRule(row.truth, 5000, 42);
      expect(r.scale * 100).toBeGreaterThan(row.scale - 3);
      expect(r.scale * 100).toBeLessThan(row.scale + 3);
      expect(r.stop * 100).toBeGreaterThan(row.stop - 3);
      expect(r.stop * 100).toBeLessThan(row.stop + 3);
    });
  }
  it("almost never backs a campaign twice as dear as target, or kills one twice as good", () => {
    expect(simulateRule(2, 8000, 9).scale).toBeLessThan(0.02);
    expect(simulateRule(0.5, 8000, 9).stop).toBeLessThan(0.025);
  });
});

describe("verdict edges", () => {
  const base = { targetCost: 100, cap: 100 * TEST_MULTIPLE_FOR_TESTS, daysRunning: 10 };
  it("waits when nothing is spent", () => expect(decide({ ...base, cost: 0, conversions: 0 }).kind).toBe("waiting"));
  it("does not stop before three target costs, even with nothing to show", () => {
    expect(decide({ ...base, cost: 290, conversions: 0 }).kind).toBe("keep");
    expect(decide({ ...base, cost: STOP_FLOOR * 100, conversions: 0 }).kind).toBe("stop");
  });
  it("does not scale on a lucky start", () => {
    const v = judge({ ...base, cost: 60, conversions: 4 });
    expect(v.kind).toBe("keep");
    expect(v.holdUp).toBe("conversions");
    expect(judge({ ...base, cost: 100, conversions: 9, daysRunning: 3 }).holdUp).toBe("days");
  });
  it("scales on steady proof", () => expect(decide({ ...base, cost: 500, conversions: 11 }).kind).toBe("scale"));
  it("calls it unclear at the cap", () => expect(decide({ ...base, cost: 1000, conversions: 10 }).kind).toBe("unclear"));
  it("survives a zero target", () => expect(decide({ ...base, targetCost: 0, cost: 50, conversions: 1 }).kind).toBe("waiting"));
  it("reports a cost range that contains the truth about 80% of the time", () => {
    const rng = createRng(5);
    let inside = 0;
    const N = 1500;
    for (let i = 0; i < N; i++) {
      const conversions = samplePoisson(rng, 2000 / 110);
      const c = judge({ ...base, cap: 1e9, cost: 2000, conversions }).costPerEvent;
      if (c.low <= 110 && 110 <= c.high) inside++;
    }
    expect(inside / N).toBeGreaterThan(0.76);
    expect(inside / N).toBeLessThan(0.86);
  });
});
