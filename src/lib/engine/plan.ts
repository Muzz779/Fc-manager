import { channelsFor, type ChannelDef } from "./channels";
import { economics, forecast, levers, midValues, resolveStages, type Business, type Forecast, type Learned } from "./forecast";
import { tidy } from "../format";
import type { ModelId } from "./models";

/** Actions a first test should be able to buy at the target cost. Cheap actions need more of them. */
export const TEST_EVENTS: Record<ModelId, number> = {
  leads: 10, store: 10, saas: 15, steam: 40, mobile: 100,
};

/** In US dollars. Smaller paid tests are spent before the ad platform has worked out who to show you to. */
export const TEST_FLOOR_USD = 100;

/**
 * Most you can pay for one counted action and still hit your target return. Name the channel
 * and it allows for how well that channel's people buy: an enquiry from someone who was
 * browsing is worth less than one from someone who was searching.
 */
export function targetCost(b: Business, channel?: ChannelDef): number {
  return economics(b.model, midValues(resolveStages(b, channel))).valuePerEvent / b.targetReturn;
}

export const testBudget = (b: Business, channel?: ChannelDef): number =>
  Math.max(targetCost(b, channel) * TEST_EVENTS[b.model], TEST_FLOOR_USD * b.fx);

export interface PaidOption {
  channel: ChannelDef;
  /** Most one action from this channel may cost. */
  targetCost: number;
  /** A fair first test on this channel. The forecast below is for this much. */
  testBudget: number;
  forecast: Forecast;
}

export type Stance =
  /** At least one channel is more likely than not to hit the target. */
  | "test"
  /** Worth a small test, but the odds are against it. */
  | "careful"
  /** Ads lose money at today's numbers. Fix the business first. */
  | "fix-first";

export interface Plan {
  /** Both are for the best paid channel, the one every screen recommends. */
  targetCost: number;
  testBudget: number;
  paid: PaidOption[];
  effort: ChannelDef[];
  stance: Stance;
  /** Paid tests the monthly budget covers at once. */
  affordable: number;
  /** Months of saving before one paid test is affordable. */
  monthsToAfford: number;
}

export function buildPlan(
  b: Business,
  monthlyBudget: number,
  weeklyHours: number,
  learned: Partial<Record<string, Learned>> = {},
): Plan {
  const all = channelsFor(b.model, b.variant);
  const paid = all
    .filter((c) => c.kind === "paid")
    .map((channel) => {
      const budget = tidy(testBudget(b, channel));
      return { channel, targetCost: targetCost(b, channel), testBudget: budget, forecast: forecast(b, channel.id, budget, learned[channel.id])! };
    })
    .sort((x, y) => y.forecast.probTarget - x.forecast.probTarget || y.forecast.returnPerUnit.mid - x.forecast.returnPerUnit.mid);
  const best = paid[0]?.forecast;
  const budget = paid[0]?.testBudget ?? tidy(testBudget(b));
  const stance: Stance =
    !best || best.probProfit < 0.25 ? "fix-first" : best.probTarget >= 0.5 ? "test" : "careful";
  // Four weeks of the hours you have is the most a first test may ask for.
  const effort = all
    .filter((c) => c.kind === "effort")
    .sort((x, y) => Number(x.hours > weeklyHours * 4) - Number(y.hours > weeklyHours * 4) || x.hours - y.hours);
  return {
    targetCost: paid[0]?.targetCost ?? targetCost(b), testBudget: budget, paid, effort, stance,
    affordable: Math.floor(monthlyBudget / budget),
    monthsToAfford: monthlyBudget > 0 ? budget / monthlyBudget : Infinity,
  };
}

/** The one stage most worth improving, judged against the best paid channel. */
export function bottleneck(b: Business, plan: Plan) {
  return levers(b, plan.paid[0]?.channel)[0];
}
