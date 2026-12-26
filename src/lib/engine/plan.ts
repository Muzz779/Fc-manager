import { effortFor, channelsFor, type ChannelDef, type ChannelId } from "./channels";
import { economics, forecast, goodGrains, levers, likelyCost, midValues, resolveStages, type Business, type Forecast, type Learned } from "./forecast";
import { tidy } from "../format";
import type { ModelId } from "./models";
import { MIN_CONVERSIONS_TO_SCALE, STOP_FLOOR } from "./verdict";

/** Actions a first test should be able to buy. Cheap actions need more of them. */
export const TEST_EVENTS: Record<ModelId, number> = {
  leads: 10, store: 10, saas: 15, steam: 40, mobile: 100,
};

/** In US dollars. Smaller paid tests are spent before the ad platform has worked out who to show you to. */
export const TEST_FLOOR_USD = 100;

/** A channel that rests on our own guess has to look this much better before it is put first. */
export const GUESS_MARGIN = 1.5;

/**
 * Most you can pay for one counted action and still hit your target return. Name the channel
 * and it allows for how well that channel's people buy: an enquiry from someone who was
 * browsing is worth less than one from someone who was searching.
 */
export function targetCost(b: Business, channel?: ChannelDef): number {
  return economics(b.model, midValues(resolveStages(b, channel))).valuePerEvent / b.targetReturn;
}

/**
 * What a fair first test costs. It buys a set number of actions at the price they are likely to
 * cost, never at the most you could stand to pay: a firm whose customers are worth more does not
 * need a dearer test.
 */
export const testBudget = (b: Business, channel?: ChannelDef, learned?: Learned): number =>
  Math.max(Math.min(targetCost(b, channel), likelyCost(b, channel, learned)) * TEST_EVENTS[b.model], TEST_FLOOR_USD * b.fx);

export interface PaidOption {
  channel: ChannelDef;
  /** Most one action from this channel may cost. */
  targetCost: number;
  /** A fair first test on this channel. The forecast below is for this much. */
  testBudget: number;
  forecast: Forecast;
  /** Its price or its response rate is our guess, or comes from other industries. */
  guessed: boolean;
  /** The owner's last bet here ended with "stop". */
  stopped: boolean;
}

export type Stance =
  /** At least one channel is more likely than not to hit the target. */
  | "test"
  /** Worth a small test, but the odds are against it. */
  | "careful"
  /** Ads lose money at today's numbers. Fix the business first. */
  | "fix-first";

export const stanceOf = (f: Forecast | undefined): Stance =>
  !f || f.probProfit < 0.25 ? "fix-first" : f.probTarget >= 0.5 ? "test" : "careful";

/**
 * Good odds in the long run, but customers come so seldom that a first test usually ends before
 * the money is back. True means: judge it on what each action costs, not on profit.
 */
export const slowToPay = (f: Forecast) => f.probTarget >= 0.5 && goodGrains(f) < 25;

export interface Plan {
  /** The paid channel every screen recommends: the best one the owner has not just stopped. */
  pick: PaidOption;
  /** Both are for the pick. */
  targetCost: number;
  testBudget: number;
  /** Best first. */
  paid: PaidOption[];
  effort: ChannelDef[];
  stance: Stance;
  /** Paid tests the monthly budget covers at once. */
  affordable: number;
}

export function buildPlan(
  b: Business,
  monthlyBudget: number,
  weeklyHours: number,
  learned: Partial<Record<string, Learned>> = {},
  stopped: ReadonlySet<ChannelId> = new Set(),
): Plan {
  const score = (o: PaidOption) => o.forecast.returnPerUnit.mid / (o.guessed ? GUESS_MARGIN : 1);
  const paid = channelsFor(b.model, b.variant)
    .filter((c) => c.kind === "paid")
    .map((channel): PaidOption => {
      const known = learned[channel.id];
      const budget = tidy(testBudget(b, channel, known));
      const f = forecast(b, channel.id, budget, known)!;
      // A few dollars with nothing to show says little, so our guess is still a guess.
      const proven = !!known && (known.conversions >= MIN_CONVERSIONS_TO_SCALE || known.cost >= STOP_FLOOR * targetCost(b, channel));
      return {
        channel, targetCost: targetCost(b, channel), testBudget: budget, forecast: f, stopped: stopped.has(channel.id),
        guessed: !proven && Object.values(channel.prior?.(b.model, b.variant) ?? {}).some((p) => p.source === "estimate" || p.borrowed),
      };
    })
    .sort((x, y) => score(y) - score(x));
  const pick = paid.find((p) => !p.stopped) ?? paid[0];
  return {
    pick, targetCost: pick.targetCost, testBudget: pick.testBudget, paid, stance: stanceOf(pick.forecast),
    effort: effortFor(b.model, b.variant, weeklyHours),
    affordable: Math.floor(monthlyBudget / pick.testBudget),
  };
}

/** The one stage most worth improving, judged against the best paid channel. */
export const bottleneck = (b: Business, plan: Plan) => levers(b, plan.pick.channel)[0];
