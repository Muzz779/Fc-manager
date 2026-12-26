import { createRng, samplePoisson } from "@/lib/engine/stats";
import { decide } from "@/lib/engine/verdict";

export const TEST_MULTIPLE_FOR_TESTS = 10;

export function simulateRule(truth: number, runs: number, seed: number, multiple = TEST_MULTIPLE_FOR_TESTS) {
  const rng = createRng(seed);
  const cap = multiple;
  const days = 28;
  let scale = 0;
  let stop = 0;
  let spent = 0;
  for (let i = 0; i < runs; i++) {
    let cost = 0;
    let conversions = 0;
    for (let d = 1; d <= days; d++) {
      cost += cap / days;
      conversions += samplePoisson(rng, cap / days / truth);
      const { kind } = decide({ cost, conversions, targetCost: 1, cap: cap * 2, daysRunning: d });
      if (kind === "scale") { scale++; break; }
      if (kind === "stop") { stop++; break; }
    }
    spent += cost;
  }
  return { scale: scale / runs, stop: stop / runs, spent: spent / runs };
}
