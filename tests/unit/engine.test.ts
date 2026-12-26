import { describe, expect, it } from "vitest";
import { CHANNELS, channelById, channelsFor } from "@/lib/engine/channels";
import { TAIL_SLOPE, activeDays, economics, goodGrains, forecast, levers, resolveStages, unknowns, type Business } from "@/lib/engine/forecast";
import { MODEL_LIST, googlePrior } from "@/lib/engine/models";
import { buildPlan, targetCost, testBudget } from "@/lib/engine/plan";
import { createRng, fromRange, sampleNormal } from "@/lib/engine/stats";
import { INDUSTRIES } from "@/lib/data/industries";
import { SOURCES } from "@/lib/data/sources";
import { LAUNCH, toIcs } from "@/lib/engine/launch";

const biz = (over: Partial<Business> = {}): Business => ({ model: "leads", fx: 1, numbers: {}, targetReturn: 1, ...over });

describe("economics", () => {
  it("does the sum an owner would do on paper", () => {
    // 5 per click, 1 in 10 enquire, 1 in 4 buy, 800 a job, keep half, 1.5 jobs.
    const e = economics("leads", { cpc: 5, convert: 0.1, close: 0.25, price: 800, margin: 0.5, repeat: 1.5 });
    expect(e.costPerEvent).toBeCloseTo(50);
    expect(e.costPerCustomer).toBeCloseTo(200);
    expect(e.valuePerCustomer).toBeCloseTo(600);
    expect(e.returnPerUnit).toBeCloseTo(3);
  });
  it("ignores close rate for shops", () => {
    const e = economics("store", { cpc: 1, convert: 0.02, price: 60, margin: 0.5, repeat: 1 });
    expect(e.returnPerUnit).toBeCloseTo(0.6);
  });
  it("adds up active days through the three measured points", () => {
    const r = (d: number) => (d <= 30 ? 0.4 * Math.pow(d, -0.5) : 0.4 * Math.pow(30, -0.5) * Math.pow(d / 30, TAIL_SLOPE));
    let want = 1;
    for (let d = 1; d <= 180; d++) want += r(d);
    expect(activeDays(r(1), r(7), r(30))).toBeCloseTo(want, 6);
  });
  it("never values better retention lower", () => {
    const at = [0.01, 0.05, 0.1, 0.2, 0.35, 0.5, 0.8];
    for (const a of at) for (const b of at) for (const c of at) {
      if (b > a || c > b) continue;
      const days = activeDays(a, b, c);
      expect(activeDays(a * 1.2, b, c)).toBeGreaterThan(days);
      if (b * 1.1 <= a) expect(activeDays(a, b * 1.1, c)).toBeGreaterThan(days);
      if (c * 1.1 <= b) expect(activeDays(a, b, c * 1.1)).toBeGreaterThan(days);
    }
  });
  it("never lets retention rise with time", () => {
    expect(activeDays(0.2, 0.9, 0.9)).toBeLessThanOrEqual(activeDays(0.2, 0.2, 0.2) + 1e-9);
  });
});

describe("priors", () => {
  it("keeps every range in order, inside bounds, and sourced", () => {
    for (const model of MODEL_LIST) {
      for (const variant of [undefined, ...(model.variants ?? []).map((v) => v.id)]) {
        for (const channel of channelsFor(model.id).filter((c) => c.kind === "paid")) {
          const stages = resolveStages(biz({ model: model.id, variant }), channel);
          for (const def of model.stages) {
            const s = stages[def.key]!;
            const at = `${model.id}/${variant}/${channel.id}/${def.key}`;
            expect(s, at).toBeDefined();
            expect(s.low, at).toBeGreaterThan(0);
            expect(s.low, at).toBeLessThanOrEqual(s.mid);
            expect(s.mid, at).toBeLessThanOrEqual(s.high);
            if (def.kind === "rate") expect(s.high, at).toBeLessThan(1);
            expect(SOURCES[s.source], at).toBeDefined();
          }
        }
      }
    }
  });
  it("reproduces the published cost per lead for every industry", () => {
    for (const i of INDUSTRIES) {
      const p = googlePrior(i.id);
      expect(p.cpc!.mid / p.convert!.mid).toBeCloseTo(i.google.cpl, 6);
    }
  });
  it("covers every model with paid and unpaid channels", () => {
    for (const m of MODEL_LIST) {
      expect(channelsFor(m.id).some((c) => c.kind === "paid")).toBe(true);
      expect(channelsFor(m.id).some((c) => c.kind === "effort")).toBe(true);
    }
    for (const c of CHANNELS) if (c.source) expect(SOURCES[c.source]).toBeDefined();
    for (const l of Object.values(LAUNCH)) for (const t of l.tasks) if (t.source) expect(SOURCES[t.source]).toBeDefined();
  });
});

describe("forecast", () => {
  it("is repeatable, sorted and 50 grains long", () => {
    const f = forecast(biz(), "google-search", 1000)!;
    expect(forecast(biz(), "google-search", 1000)).toEqual(f);
    expect(f.grains).toHaveLength(50);
    expect([...f.grains].sort((a, b) => a - b)).toEqual(f.grains);
    expect(Math.min(...f.grains)).toBeGreaterThanOrEqual(-1000);
  });
  it("does not depend on currency", () => {
    const usd = forecast(biz(), "google-search", 1000)!;
    const zar = forecast(biz({ fx: 17.75 }), "google-search", 17750)!;
    expect(zar.probProfit).toBeCloseTo(usd.probProfit, 6);
    expect(zar.profit.mid / usd.profit.mid).toBeCloseTo(17.75, 3);
  });
  it("centres near the plain sum, less the discount for people who don't know you yet", () => {
    const n = { convert: 0.1, close: 0.25, price: 800, margin: 0.5, repeat: 1.5 };
    const numbers = Object.fromEntries(Object.entries(n).map(([k, value]) => [k, { value, sure: true }]));
    const b = biz({ numbers });
    const cpc = resolveStages(b, channelById("google-search")).cpc!.mid;
    const plain = (0.1 * 0.95 * 0.25 * 0.95 * 800 * 0.5 * 1.5) / cpc;
    const f = forecast(b, "google-search", 20000)!;
    expect(f.returnPerUnit.mid / plain).toBeGreaterThan(0.85);
    expect(f.returnPerUnit.mid / plain).toBeLessThan(1.15);
  });
  it("ignores one typed-in click price, because every channel charges differently", () => {
    const a = forecast(biz(), "google-search", 1000)!;
    const b = forecast(biz({ numbers: { cpc: { value: 0.01, sure: true } } }), "google-search", 1000)!;
    expect(b.returnPerUnit.mid).toBe(a.returnPerUnit.mid);
  });
  it("expects less from people who were browsing than from people who were searching", () => {
    const numbers = { convert: { value: 0.05, sure: true }, close: { value: 0.4, sure: true } };
    const b = biz({ numbers });
    const search = resolveStages(b, channelById("google-search"));
    const social = resolveStages(b, channelById("tiktok"));
    expect(social.close!.mid).toBeLessThan(search.close!.mid);
    expect(targetCost(b, channelById("tiktok"))).toBeLessThan(targetCost(b, channelById("google-search")));
  });
  it("does not treat tracked ad actions as shop orders", () => {
    const s = resolveStages({ model: "store", variant: "animals-pets", fx: 1, numbers: {}, targetReturn: 1.5 }, channelById("google-search"));
    expect(s.convert!.mid).toBeLessThan(0.035);
  });
  it("keeps every test big enough to teach something", () => {
    for (const model of ["leads", "store", "saas", "steam", "mobile"] as const) {
      expect(testBudget({ model, fx: 18, numbers: {}, targetReturn: 1.5 })).toBeGreaterThanOrEqual(1800);
    }
  });
  it("lets real results outweigh the benchmark", () => {
    const before = forecast(biz(), "google-search", 1000)!;
    const after = forecast(biz(), "google-search", 1000, { conversions: 60, cost: 1200 })!;
    expect(after.costPerEvent.mid).toBeGreaterThan(18);
    expect(after.costPerEvent.mid).toBeLessThan(26);
    expect(after.costPerEvent.high - after.costPerEvent.low).toBeLessThan(before.costPerEvent.high - before.costPerEvent.low);
    expect(after.learned).toBe(true);
  });
  it("barely moves on a trivial amount of evidence", () => {
    const paid = (["leads", "store", "saas", "steam", "mobile"] as const).flatMap((model) => channelsFor(model).filter((c) => c.kind === "paid").map((c) => ({ model, c })));
    for (const { model, c } of paid) {
      const none = forecast(biz({ model }), c.id, 1000)!;
      const penny = forecast(biz({ model }), c.id, 1000, { conversions: 0, cost: 0.01 })!;
      for (const k of ["low", "mid", "high"] as const) {
        expect(penny.costPerEvent[k] / none.costPerEvent[k], `${model}/${c.id}/${k}`).toBeGreaterThan(0.98);
        expect(penny.costPerEvent[k] / none.costPerEvent[k], `${model}/${c.id}/${k}`).toBeLessThan(1.02);
      }
      expect(Math.abs(goodGrains(penny) - goodGrains(none))).toBeLessThanOrEqual(1);
    }
  });
  it("moves smoothly and the right way as results come in", () => {
    const mid = (conversions: number, cost: number) => forecast(biz(), "google-search", 1000, { conversions, cost })!.costPerEvent.mid;
    const start = forecast(biz(), "google-search", 1000)!.costPerEvent.mid;
    let last = start;
    for (const cost of [10, 50, 200, 1000, 5000]) { const now = mid(0, cost); expect(now).toBeGreaterThan(last); last = now; }
    expect(mid(3, start * 0.5)).toBeLessThan(start);
    // Mountains of evidence, far from the benchmark, still land on the evidence.
    expect(mid(5000, 5000 * start * 8) / (start * 8)).toBeCloseTo(1, 1);
    expect(mid(1e6, 1e6 * 0.01) / 0.01).toBeCloseTo(1, 1);
  });
  it("matches an exact calculation when the starting belief is a bell curve in log cost", () => {
    // Same sums done the slow way: weigh a million prior draws by how well they explain the results.
    const b = biz();
    const learned = { conversions: 4, cost: 700 };
    const got = forecast(b, "google-search", 1000, learned)!.costPerEvent.mid;
    const s = resolveStages(b, channelById("google-search"));
    const rng = createRng(3);
    const draws = Array.from({ length: 200_000 }, () => {
      const cost = fromRange(s.cpc!, sampleNormal(rng), false) / fromRange(s.convert!, sampleNormal(rng), true);
      return { cost, w: Math.exp(-learned.conversions * Math.log(cost / 175) - learned.cost / cost) };
    }).sort((x, y) => x.cost - y.cost);
    const total = draws.reduce((t, d) => t + d.w, 0);
    let run = 0;
    const want = draws.find((d) => (run += d.w) >= total / 2)!.cost;
    expect(got / want).toBeGreaterThan(0.96);
    expect(got / want).toBeLessThan(1.04);
  });
  it("does not discount a rate twice when it was measured on ads", () => {
    const rate = (ads?: "searching" | "browsing", channel = "meta") =>
      resolveStages(biz({ model: "store", numbers: { convert: { value: 0.03, sure: true, ads } } }), channelById(channel as "meta")).convert!.mid;
    expect(rate("browsing")).toBeCloseTo(0.03, 10);
    expect(rate("searching", "google-search")).toBeCloseTo(0.03, 10);
    expect(rate()).toBeLessThan(0.03);
    // A rate from people who were searching still drops for people who were scrolling.
    expect(rate("searching")).toBeLessThan(0.03);
    expect(rate("browsing", "google-search")).toBeGreaterThan(0.03);
  });
  it("refuses to invent a forecast for unpaid channels with no results", () => {
    expect(forecast(biz(), "referrals", 500)).toBeNull();
    expect(forecast(biz(), "referrals", 500, { conversions: 0, cost: 80 })).toBeNull();
    expect(forecast(biz(), "referrals", 500, { conversions: 4, cost: 80 })).not.toBeNull();
  });
});

describe("advice", () => {
  it("shares of uncertainty add to one", () => {
    const total = unknowns(biz(), channelById("google-search")).reduce((a, u) => a + u.share, 0);
    expect(total).toBeCloseTo(1, 10);
  });
  it("stops asking about a click price the owner's bets have already answered", () => {
    const g = channelById("google-search");
    const before = unknowns(biz(), g);
    const after = unknowns(biz(), g, { conversions: 80, cost: 4000 });
    expect(after.some((u) => u.key === "convert")).toBe(false);
    const cost = (l: typeof before) => l.filter((u) => u.key === "cpc" || u.key === "convert").reduce((t, u) => t + u.share, 0);
    expect(cost(after)).toBeLessThan(cost(before) / 3);
    expect(after.reduce((t, u) => t + u.share, 0)).toBeCloseTo(1, 10);
  });
  it("points at the stage that is furthest behind", () => {
    const b = biz({ numbers: { close: { value: 0.03, sure: true } } });
    expect(levers(b, channelById("google-search"))[0].key).toBe("close");
  });
  it("never suggests making a good number worse", () => {
    const b = biz({ numbers: { close: { value: 0.9, sure: true }, convert: { value: 0.5, sure: true } } });
    for (const l of levers(b, channelById("google-search"))) expect(l.gain).toBeGreaterThanOrEqual(1);
  });
  it("tells a business that loses money on every ad to fix itself first", () => {
    const numbers = { price: { value: 20, sure: true }, margin: { value: 0.2, sure: true }, repeat: { value: 1, sure: true } };
    expect(buildPlan(biz({ numbers }), 500, 5).stance).toBe("fix-first");
  });
  it("sets the target cost from the target return", () => {
    expect(targetCost(biz({ targetReturn: 1 })) / targetCost(biz({ targetReturn: 2 }))).toBeCloseTo(2);
  });
});

it("writes a calendar file other apps accept", () => {
  const ics = toIcs("Plan", "w1", [{ id: "a", date: "2027-06-14", title: "Next Fest, day one; go", notes: "é".repeat(90) }], new Date(0));
  expect(ics).toContain("DTSTART;VALUE=DATE:20270614");
  expect(ics).toContain("DTEND;VALUE=DATE:20270615");
  expect(ics).toContain("Next Fest\\, day one\\; go");
  for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});
