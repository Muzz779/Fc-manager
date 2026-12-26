import { describe, expect, it } from "vitest";
import { examples } from "@/lib/examples";
import { askFacts } from "@/lib/ask";
import { channelById } from "@/lib/engine/channels";
import { COLDNESS, goodGrains, resolveStages } from "@/lib/engine/forecast";
import { blankWorkspace, defaultTargetCost, judgeBet, needsPrice, toBusiness, workspaceSchema } from "@/lib/workspace";
import { carriedOn, monthSpend, nextSteps, planFor, seenRate } from "@/lib/today";

const DAY = "2026-12-26";
const [plumber, game] = examples(DAY);

describe("examples", () => {
  it("are valid saved workspaces", () => {
    for (const w of [plumber, game]) expect(workspaceSchema.safeParse(w).error).toBeUndefined();
  });
  it("show a winner, a loser and a close call", () => {
    expect(plumber.bets.map((b) => judgeBet(b, plumber).kind)).toEqual(["scale", "stop", "unclear"]);
    expect(game.bets.map((b) => judgeBet(b, game).kind)).toEqual(["scale", "stop"]);
  });
});
describe("next steps", () => {
  it("puts stopping a losing bet and scaling a winner ahead of everything else", () => {
    const s = nextSteps(plumber, planFor(plumber), DAY);
    expect(s.slice(0, 2).map((x) => x.id)).toEqual(["stop-ex-refit", "scale-ex-boiler"]);
  });
  it("nags about a bet nobody has updated", () => {
    const w = { ...plumber, bets: [{ ...plumber.bets[0], entries: plumber.bets[0].entries.slice(0, 2) }] };
    expect(nextSteps(w, planFor(w), DAY)[0].id).toBe("log-ex-boiler");
  });
  it("sends a new game to unpaid channels, not ads", () => {
    const w = { ...blankWorkspace(), model: "steam" as const };
    const first = nextSteps(w, planFor(w), DAY)[0];
    expect(first.id).toBe("first-bet");
    expect(first.why).toContain("lose money");
  });
  it("sends an owner with almost no budget to something that costs hours", () => {
    const w = { ...plumber, bets: [], monthlyBudget: 20 };
    expect(nextSteps(w, planFor(w), DAY)[0].why).toContain("more than your monthly budget");
  });
  it("notices when real clicks disagree with the figure in the forecast", () => {
    const entries = [{ id: "a", date: DAY, cost: 300, hours: 0, clicks: 200, conversions: 30 }];
    const w = { ...plumber, bets: [{ ...plumber.bets[0], entries }] };
    expect(seenRate(w)?.rate).toBeCloseTo(0.15);
    expect(nextSteps(w, planFor(w), DAY).map((s) => s.id)).not.toContain("leak-convert");
    expect(seenRate({ ...w, numbers: { ...w.numbers, convert: { value: 0.06, sure: true } } })).toBeNull();
    expect(seenRate({ ...plumber, bets: [] })).toBeNull();
  });
  it("compares seen rates with the figure used for that kind of ad, and does not discount them again", () => {
    const entries = [{ id: "a", date: DAY, cost: 300, hours: 0, clicks: 1000, conversions: 60 }];
    const w = { ...plumber, numbers: { ...plumber.numbers, convert: { value: 0.03, sure: false } }, bets: [{ ...plumber.bets[1], entries }] };
    const seen = seenRate(w)!;
    expect(seen.ads).toBe("browsing");
    expect(seen.assumed).toBeCloseTo(0.03 * COLDNESS.browsing.convert[1], 6);
    const used = { ...w, numbers: { ...w.numbers, convert: { value: seen.rate, sure: true, ads: seen.ads } } };
    expect(workspaceSchema.safeParse(used).success).toBe(true);
    expect(resolveStages(toBusiness(used), channelById("meta")).convert!.mid).toBeCloseTo(0.06, 6);
  });
  it("asks for a cost instead of claiming there are no results", () => {
    const entries = [{ id: "a", date: DAY, cost: 0, hours: 4, clicks: 0, conversions: 9 }];
    const w = { ...plumber, hourlyValue: 0, bets: [{ ...plumber.bets[2], status: "running" as const, outcome: undefined, entries }] };
    expect(needsPrice(judgeBet(w.bets[0], w).totals)).toBe(true);
    expect(nextSteps(w, planFor(w), DAY)[0].id).toBe("price-ex-leaflet");
  });
  it("sets example limits their own numbers can carry", () => {
    for (const w of [plumber, game]) for (const bet of w.bets) expect(bet.targetCost / defaultTargetCost(w, bet.channel), bet.name).toBeLessThan(1.05);
  });
  it("quotes one limit, one budget and one set of odds everywhere", () => {
    for (const w of [plumber, game]) {
      const plan = planFor(w);
      const best = plan.pick;
      expect(plan.targetCost).toBe(best.targetCost);
      expect(plan.targetCost).toBeCloseTo(defaultTargetCost(w, best.channel.id), 9);
      expect(best.forecast.budget).toBe(best.testBudget);
      expect(askFacts(w, plan, DAY)).toContain(`${goodGrains(best.forecast)} of 50 cases make money`);
    }
  });
  it("always has something to suggest", () => {
    for (const model of ["leads", "store", "saas", "steam", "mobile"] as const) {
      const w = { ...blankWorkspace(), model };
      expect(nextSteps(w, planFor(w), DAY).length).toBeGreaterThan(0);
    }
  });
  it("asks to end a promising bet once a newer one carries it on, and never to run it a second time", () => {
    const entries = [{ id: "a", date: DAY, cost: 40, hours: 0, clicks: 30, conversions: 4 }];
    const first = { ...plumber.bets[0], id: "first", name: "First try", status: "running" as const, outcome: undefined, cap: 40, entries };
    const alone = { ...plumber, bets: [first] };
    expect(judgeBet(first, alone, DAY).promising).toBe(true);
    expect(nextSteps(alone, planFor(alone), DAY)[0].id).toBe("extend-first");
    const second = { ...first, id: "second", name: "Second try", cap: 900, entries: [] };
    const both = { ...alone, bets: [first, second] };
    expect(carriedOn(both, first)?.id).toBe("second");
    expect(carriedOn(both, second)).toBeUndefined();
    const ids = nextSteps(both, planFor(both), DAY).map((x) => x.id);
    expect(ids).toContain("end-first");
    expect(ids).not.toContain("extend-first");
    // Somewhere else, or already over, does not count.
    expect(carriedOn({ ...both, bets: [first, { ...second, channel: "meta" as const }] }, first)).toBeUndefined();
    expect(carriedOn({ ...both, bets: [first, { ...second, status: "ended" as const }] }, first)).toBeUndefined();
  });
  it("never calls a cheaper stand-in the best paid option", () => {
    for (const w of [plumber, game]) for (let budget = 50; budget <= 2850; budget += 350) for (const bets of [[], w.bets.filter((b) => b.outcome === "stop" || judgeBet(b, w).kind === "stop").map((b) => ({ ...b, status: "ended" as const, outcome: "stop" as const, lesson: "x" }))]) {
      const x = { ...w, bets, monthlyBudget: budget }, plan = planFor(x);
      const step = nextSteps(x, plan, DAY).find((s) => s.id === "first-bet");
      if (!step?.title.startsWith("Test ") || step.title === `Test ${plan.pick.channel.name}`) continue;
      expect(step.why).toContain("would be better");
      expect(step.why).not.toContain("best paid option");
    }
  });
  it("adds up this month's spend only", () => {
    expect(monthSpend(plumber, DAY)).toBeCloseTo(plumber.bets.flatMap((b) => b.entries).filter((e) => e.date >= "2026-12-01").reduce((s, e) => s + e.cost, 0));
  });
});
