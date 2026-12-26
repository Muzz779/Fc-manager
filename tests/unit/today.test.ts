import { describe, expect, it } from "vitest";
import { examples } from "@/lib/examples";
import { blankWorkspace, judgeBet, workspaceSchema } from "@/lib/workspace";
import { monthSpend, nextSteps, planFor, seenRate } from "@/lib/today";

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
  it("always has something to suggest", () => {
    for (const model of ["leads", "store", "saas", "steam", "mobile"] as const) {
      const w = { ...blankWorkspace(), model };
      expect(nextSteps(w, planFor(w), DAY).length).toBeGreaterThan(0);
    }
  });
  it("adds up this month's spend only", () => {
    expect(monthSpend(plumber, DAY)).toBeCloseTo(plumber.bets.flatMap((b) => b.entries).filter((e) => e.date >= "2026-12-01").reduce((s, e) => s + e.cost, 0));
  });
});
