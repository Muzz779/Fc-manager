import { describe, expect, it } from "vitest";
import { examples } from "@/lib/examples";
import { channelById, effortFor } from "@/lib/engine/channels";
import { forecast, goodGrains, likelyCost, resolveStages, type Business } from "@/lib/engine/forecast";
import { INDUSTRIES } from "@/lib/data/industries";
import { buildPlan, slowToPay, testBudget } from "@/lib/engine/plan";
import { judge } from "@/lib/engine/verdict";
import { blankWorkspace, defaultTargetCost, judgeBet, learnedByChannel, limitOf, stoppedChannels, toBusiness, workspaceSchema, type Bet, type Workspace } from "@/lib/workspace";
import { nextSteps, planFor } from "@/lib/today";

const DAY = "2026-12-26";
const biz = (more: Partial<Business> = {}): Business => ({ ...toBusiness(blankWorkspace()), ...more });
const own = (value: number) => ({ value, sure: true });
const bet = (more: Partial<Bet> = {}): Bet => ({ id: "b1", name: "Test", why: "", channel: "google-search", cap: 1000, targetCost: 50, start: "2026-12-01", status: "running", entries: [], ...more });
const shop = (more: Partial<Workspace> = {}): Workspace => ({ ...blankWorkspace(), monthlyBudget: 5000, ...more });
const log = (days: number, cost: number, conversions: number, from = 1) =>
  Array.from({ length: days }, (_, i) => ({ id: `e${i}`, date: `2026-12-${String(from + i).padStart(2, "0")}`, cost, hours: 0, clicks: 20, conversions }));

describe("the size of a first test", () => {
  const at = (price: number) => biz({ numbers: { price: own(price), margin: own(0.6) } });
  it("does not grow because customers are worth more", () => {
    const google = channelById("google-search");
    const budgets = [500, 1000, 5000, 50_000].map((p) => testBudget(at(p), google));
    expect(budgets[3]).toBeLessThanOrEqual(budgets[1] * 1.001);
    expect(budgets[2]).toBeCloseTo(likelyCost(at(5000), google) * 10, 6);
  });
  it("never turns a business down for being worth more", () => {
    let worst = Infinity;
    for (const price of [300, 600, 1200, 2400, 4800, 20_000]) {
      const plan = buildPlan(at(price), 1500, 5);
      if (plan.stance !== "test") continue;
      expect(plan.testBudget).toBeLessThanOrEqual(worst * 1.6);
      worst = Math.min(worst, plan.testBudget);
    }
    expect(worst).toBeLessThan(1500);
  });
});

describe("which channel comes first", () => {
  it("wants more from a channel that rests on a guess", () => {
    for (const variant of [undefined, ...INDUSTRIES.map((i) => i.id)]) {
      const { paid } = buildPlan(biz({ variant }), 1000, 5);
      const score = paid.map((p) => p.forecast.returnPerUnit.mid / (p.guessed ? 1.5 : 1));
      expect([...score].sort((a, b) => b - a), variant).toEqual(score);
    }
    const store = buildPlan(biz({ model: "store" }), 1000, 5);
    expect(store.paid.find((p) => p.channel.id === "tiktok")?.guessed).toBe(true);
    expect(store.pick.channel.id).not.toBe("tiktok");
  });
  it("expects less from TikTok the dearer the product", () => {
    const convert = (price: number) => resolveStages(biz({ model: "store", numbers: { price: own(price) } }), channelById("tiktok")).convert!.mid;
    expect(convert(500)).toBeLessThan(convert(50) * 0.4);
    expect(convert(20)).toBeCloseTo(convert(50), 9);
  });
  it("says when a Facebook figure is borrowed, and does not give a lawyer the price of the average lead", () => {
    const meta = (variant: string) => resolveStages(biz({ variant }), channelById("meta"));
    const cost = (variant: string) => meta(variant).cpc!.mid / meta(variant).convert!.mid;
    expect(meta("attorneys-legal-services").cpc!.borrowed).toBe(true);
    expect(cost("attorneys-legal-services")).toBeGreaterThan(cost("arts-entertainment") * 2);
    expect(meta("arts-entertainment").cpc!.borrowed).toBeUndefined();
  });
  it("starts a game with what moves games, and keeps long jobs for people with time", () => {
    expect(effortFor("steam", undefined, 20).slice(0, 3).map((c) => c.id)).toEqual(["store-listing", "steam-festival", "creators"]);
    const short = effortFor("steam", undefined, 1).map((c) => c.hours > 6);
    expect(short).toEqual([...short].sort());
  });
  it("never sends anyone back to the channel they just stopped", () => {
    const base = shop();
    const first = planFor(base).pick.channel.id;
    const w = { ...base, bets: [bet({ channel: first, status: "ended", outcome: "stop", endedOn: "2026-12-20" })] };
    expect([...stoppedChannels(w)]).toEqual([first]);
    expect(planFor(w).pick.channel.id).not.toBe(first);
    const again = { ...w, bets: [...w.bets, bet({ id: "b2", channel: first, status: "ended", outcome: "scale", endedOn: "2026-12-24" })] };
    expect(stoppedChannels(again).size).toBe(0);
    const all = { ...base, bets: planFor(base).paid.map((p, i) => bet({ id: `x${i}`, channel: p.channel.id, status: "ended", outcome: "stop", endedOn: "2026-12-20" })) };
    const step = nextSteps(all, planFor(all), DAY).find((s) => s.id === "first-bet")!;
    expect(step.why).toContain("Every paid channel");
    expect(channelById(new URLSearchParams(step.href.split("?")[1]).get("channel") as never).kind).toBe("effort");
  });
  it("gives the odds when they are against you, and looks at what is left of the month", () => {
    for (const price of [100, 150, 200, 260, 320, 400]) {
      const w = shop({ numbers: { price: own(price) } });
      const plan = planFor(w);
      if (plan.stance === "careful") expect(nextSteps(w, plan, DAY).find((s) => s.id === "first-bet")!.why).toContain(`${goodGrains(plan.pick.forecast)} of 50`);
    }
    const spent = shop({ monthlyBudget: 1000, numbers: { price: own(3000) }, bets: [bet({ status: "ended", outcome: "scale", endedOn: "2026-12-20", entries: log(1, 980, 5) })] });
    expect(planFor(spent).stance).toBe("test");
    expect(nextSteps(spent, planFor(spent), DAY).find((s) => s.id === "first-bet")!.why).toContain("left this month");
  });
  it("notices when good odds hide behind a test that is too short to pay", () => {
    const f = forecast(biz(), "google-search", 1000)!;
    expect(slowToPay({ ...f, probTarget: 0.6, grains: Array(50).fill(-1) })).toBe(true);
    expect(slowToPay({ ...f, probTarget: 0.6, grains: Array(50).fill(1) })).toBe(false);
    expect(slowToPay({ ...f, probTarget: 0.4, grains: Array(50).fill(-1) })).toBe(false);
  });
});

describe("the verdict", () => {
  const win = { cost: 1000, conversions: 40, targetCost: 50, cap: 1000 };
  it("does not call a clear win unclear because the cap ran out early", () => {
    expect(judge({ ...win, daysRunning: 3 })).toMatchObject({ kind: "scale", short: true });
    expect(judge({ ...win, daysRunning: 3, cap: 5000 })).toMatchObject({ kind: "keep", holdUp: "days" });
    expect(judge({ ...win, daysRunning: 3, cap: 5000, over: true })).toMatchObject({ kind: "scale", short: true });
    expect(judge({ ...win, daysRunning: 9 })).toMatchObject({ kind: "scale", short: false });
  });
  it("gives slow work the weeks it needs before calling it a failure", () => {
    const seo = (start: string, more: Partial<Bet> = {}) => bet({ channel: "email", start, targetCost: 50, cap: 400, entries: [{ id: "a", date: "2026-12-25", cost: 400, hours: 0, clicks: 0, conversions: 0 }], ...more });
    const w = shop();
    const wait = channelById("email").minDays;
    expect(wait).toBeGreaterThan(5);
    expect(judgeBet(seo("2026-12-24"), w, DAY)).toMatchObject({ kind: "keep", holdUp: "time" });
    expect(judgeBet(seo("2026-06-01"), w, DAY).kind).toBe("stop");
    expect(judgeBet(seo("2026-12-24", { status: "ended", endedOn: DAY }), w, DAY).kind).toBe("unclear");
    expect(judgeBet(seo("2026-12-24", { channel: "google-search" }), w, DAY).kind).toBe("stop");
  });
});

describe("numbers corrected while a bet is running", () => {
  const rich = shop({ numbers: { price: own(1000), margin: own(0.5) } });
  const poor = { ...rich, numbers: { price: own(200), margin: own(0.5) } };
  const agreed = defaultTargetCost(rich, "google-search");
  const running = bet({ targetCost: agreed, supports: agreed });
  it("brings the limit down, never up", () => {
    expect(limitOf(running, rich)).toBe(agreed);
    expect(limitOf(running, poor)).toBeCloseTo(defaultTargetCost(poor, "google-search"), 0);
    expect(judgeBet(running, poor)).toMatchObject({ moved: true });
    const low = defaultTargetCost(poor, "google-search");
    expect(limitOf(bet({ targetCost: low, supports: low }), rich)).toBe(low);
  });
  it("keeps the share an owner chose, and leaves finished bets as they were judged", () => {
    expect(limitOf({ ...running, targetCost: agreed / 10 }, poor)).toBeCloseTo(agreed / 10, 6);
    expect(limitOf({ ...running, targetCost: agreed * 2 }, poor) / limitOf(running, poor)).toBeCloseTo(2, 0);
    expect(limitOf({ ...running, status: "ended", outcome: "scale" }, poor)).toBe(agreed);
  });
  it("tells the owner", () => {
    const w = { ...poor, bets: [{ ...running, entries: log(8, agreed * 1.2, 1) }] };
    expect(nextSteps(w, planFor(w), DAY).map((s) => s.why).join(" ")).toContain("Your numbers have changed");
  });
});

describe("reminders", () => {
  const [plumber] = examples(DAY);
  const at = (last: string, channel: Bet["channel"]) => {
    const w = { ...plumber, bets: [bet({ channel, targetCost: 100, start: "2026-11-01", entries: [{ id: "a", date: last, cost: 50, hours: 1, clicks: 9, conversions: 1 }] })] };
    return nextSteps(w, planFor(w), DAY).find((s) => s.id === "log-b1");
  };
  it("waits for the week it asked for", () => {
    expect(at("2026-12-20", "google-search")).toBeUndefined();
    expect(at("2026-12-17", "google-search")?.why).toContain("spending");
  });
  it("does not talk about ads to someone doing unpaid work", () => {
    expect(at("2026-12-01", "email")?.why).not.toMatch(/\bads?\b|spending/);
  });
  it("does not ask an unreleased game how many wishlists became sales", () => {
    const w = { ...blankWorkspace(), model: "steam" as const, launchDate: "2027-06-01" };
    expect(nextSteps(w, planFor(w), DAY).map((s) => s.id)).not.toContain("find-close");
  });
});

describe("text", () => {
  it("drops what a database would refuse", () => {
    const got = workspaceSchema.parse({ ...blankWorkspace(), name: "Half \ud83d and nul \u0000 end" });
    expect(got.name).toBe("Half \ufffd and nul  end");
    expect(() => encodeURIComponent(got.name)).not.toThrow();
  });
});

it("learns nothing odd from a channel with results", () => {
  const w = shop({ bets: [bet({ entries: log(10, 100, 4) })] });
  const known = learnedByChannel(w)["google-search"];
  expect(likelyCost(toBusiness(w), channelById("google-search"), known)).toBeGreaterThan(20);
  expect(likelyCost(toBusiness(w), channelById("google-search"), known)).toBeLessThan(40);
});

describe("what the third audit found", () => {
  const firm = shop({ numbers: { price: own(1000), margin: own(0.6) } });
  const one = (b: Partial<Bet>) => { const x = bet(b); return { x, w: { ...firm, bets: [x] } }; };

  it("does not turn a winner away because its cap ran out early", () => {
    const { x, w } = one({ cap: 100, targetCost: 100, entries: log(1, 100, 4) });
    const v = judgeBet(x, w, DAY);
    expect(v.probGood).toBeGreaterThan(0.9);
    expect(v.kind).toBe("unclear");
    expect(v.promising).toBe(true);
    expect(nextSteps(w, planFor(w), DAY)[0].title).toContain("bigger cap");
    // A middling result is still just unclear.
    const dull = one({ cap: 100, targetCost: 100, entries: log(1, 100, 1) });
    expect(judgeBet(dull.x, dull.w, DAY).promising).toBe(false);
  });
  it("remembers the limit an ended bet was judged by", () => {
    const { x, w } = one({ status: "ended", outcome: "stop", endedOn: "2026-12-10", targetCost: 100, endedLimit: 40 });
    expect(limitOf(x, w)).toBe(40);
    expect(judgeBet(x, w, DAY).moved).toBe(true);
  });
  it("gives a channel another chance once a customer is worth more, or a new bet is running", () => {
    const stop = bet({ status: "ended", outcome: "stop", endedOn: "2026-12-10", targetCost: 20, entries: log(5, 40, 1) });
    const poor = shop({ numbers: { price: own(60), margin: own(0.5) }, bets: [stop] });
    expect(stoppedChannels(poor).has("google-search")).toBe(true);
    expect(stoppedChannels({ ...poor, numbers: { price: own(5000), margin: own(0.8) } }).has("google-search")).toBe(false);
    expect(stoppedChannels({ ...poor, bets: [stop, bet({ id: "b2", start: "2026-12-12" })] }).has("google-search")).toBe(false);
  });
  it("leaves slow unpaid work in peace", () => {
    const x = bet({ channel: "search-content", start: "2026-12-01", targetCost: 20, cap: 5000, entries: [{ id: "a", date: "2026-12-05", cost: 200, hours: 4, clicks: 0, conversions: 0 }] });
    const w = { ...firm, bets: [x] };
    expect(judgeBet(x, w, DAY).holdUp).toBe("time");
    expect(nextSteps(w, planFor(w), DAY).some((s) => s.id === "log-b1")).toBe(false);
  });
  it("does not call a guess proven after a few dollars", () => {
    const b = toBusiness(shop({ model: "store" }));
    const guess = buildPlan(b, 5000, 5).paid.find((p) => p.guessed)!;
    const after = (cost: number) => buildPlan(b, 5000, 5, { [guess.channel.id]: { conversions: 0, cost } }).paid.find((p) => p.channel.id === guess.channel.id)!;
    expect(after(5).guessed).toBe(true);
    expect(after(guess.targetCost * 4).guessed).toBe(false);
  });
  it("offers a cheaper test when the best one costs more than is left", () => {
    const b = toBusiness(firm);
    const plan = buildPlan(b, 5000, 5);
    const cheaper = plan.paid.find((p) => p.testBudget < plan.testBudget && p.forecast.probProfit >= 0.25);
    if (!cheaper) return;
    const w = { ...firm, monthlyBudget: cheaper.testBudget + 1 };
    expect(nextSteps(w, planFor(w), DAY)[0].href).toContain("channel=");
    expect(nextSteps(w, planFor(w), DAY)[0].title).toMatch(/^Test /);
  });
});
