import { z } from "zod";
import { CHANNELS, channelById, type ChannelId } from "./engine/channels";
import type { Business, Learned } from "./engine/forecast";
import { targetCost } from "./engine/plan";
import { decide, judge, type Verdict } from "./engine/verdict";
import { daysBetween } from "./engine/launch";
import { tidy } from "./format";

/** About two years of daily results. */
export const MAX_ENTRIES = 800;
export const MAX_BETS = 300;

const money = z.number().finite().min(0).max(1e12);
/** Half an emoji or a null character is legal in a browser and refused by the database. */
export const clean = (s: string) => (s.toWellFormed?.() ?? s).replaceAll("\0", "");
const text = (max: number) => z.string().max(max).transform(clean);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)));
const id = z.string().regex(/^[A-Za-z0-9-]{1,40}$/);

const stageKey = z.enum(["cpc", "convert", "close", "price", "margin", "repeat", "cpi", "d1", "d7", "d30", "arpdau"]);
const channelId = z.enum(CHANNELS.map((c) => c.id) as [ChannelId, ...ChannelId[]]);

export const entrySchema = z.object({
  id, date: day, cost: money, hours: z.number().finite().min(0).max(1e4),
  clicks: money, conversions: money,
});
export const betSchema = z.object({
  id, name: text(120), channel: channelId, why: text(600),
  /** Agreed at the start and never edited, so a losing bet cannot move its own goalposts. */
  cap: money, targetCost: money,
  /** What the owner's numbers could carry on the day it started. Shows when they have since been corrected. */
  supports: money.optional(),
  start: day,
  status: z.enum(["running", "ended"]),
  outcome: z.enum(["scale", "stop", "unclear"]).optional(),
  endedOn: day.optional(),
  /** The limit it was held to on the day it ended, after any correction. */
  endedLimit: money.optional(),
  lesson: text(1000).optional(),
  entries: z.array(entrySchema).max(MAX_ENTRIES),
});
const variant = z.object({ label: text(80), trials: money, wins: money });
export const workspaceSchema = z.object({
  id, name: text(80), example: z.boolean().optional(),
  model: z.enum(["leads", "store", "saas", "steam", "mobile"]),
  variant: text(60).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  fx: z.number().finite().positive().max(1e6),
  offer: text(600), audience: text(600), proof: text(1000), customerWords: text(1000), avoid: text(400),
  site: text(300),
  monthlyBudget: money, weeklyHours: z.number().finite().min(0).max(168), hourlyValue: money,
  targetReturn: z.number().finite().min(1).max(20),
  numbers: z.partialRecord(stageKey, z.object({
    value: z.number().finite().positive().max(1e12), sure: z.boolean(), ads: z.enum(["searching", "browsing"]).optional(),
  })),
  launchDate: day.optional(),
  doneTasks: z.array(text(60)).max(200),
  bets: z.array(betSchema).max(MAX_BETS),
  splits: z.array(z.object({ id, name: text(120), a: variant, b: variant })).max(100),
  links: z.array(z.object({ id, label: text(120), url: text(2500), created: day })).max(500),
  copy: z.record(text(40), z.object({ goal: text(300), fields: z.record(text(40), z.array(text(4000)).max(20)) })),
  createdAt: z.number(), updatedAt: z.number(),
});

export type Workspace = z.infer<typeof workspaceSchema>;
export type Bet = z.infer<typeof betSchema>;
export type BetEntry = z.infer<typeof entrySchema>;
export type Split = Workspace["splits"][number];

export const backupSchema = z.object({ app: z.literal("thresh"), version: z.literal(1), workspaces: z.array(workspaceSchema) });

export const toBusiness = (w: Workspace): Business => ({
  model: w.model, variant: w.variant, fx: w.fx, numbers: w.numbers, targetReturn: w.targetReturn,
});

export interface BetTotals {
  spend: number;
  hours: number;
  /** Spend plus hours at the owner's hourly value. */
  cost: number;
  clicks: number;
  conversions: number;
  days: number;
  last?: string;
}

export function totals(bet: Bet, hourlyValue: number): BetTotals {
  const t = bet.entries.reduce(
    (a, e) => ({ spend: a.spend + e.cost, hours: a.hours + e.hours, clicks: a.clicks + e.clicks, conversions: a.conversions + e.conversions }),
    { spend: 0, hours: 0, clicks: 0, conversions: 0 },
  );
  const dates = bet.entries.map((e) => e.date).sort();
  const last = dates.at(-1);
  // Results may be typed in for days before the official start.
  const first = dates[0] && dates[0] < bet.start ? dates[0] : bet.start;
  // Ad accounts share one sale between several clicks, so results can be fractions. Hide the float dust.
  t.conversions = Math.round(t.conversions * 100) / 100;
  return { ...t, cost: t.spend + t.hours * hourlyValue, last, days: last ? Math.max(1, daysBetween(first, last) + 1) : 0 };
}

/** Something came back, but nothing says what it cost, so there is no verdict to give. */
export const needsPrice = (t: BetTotals) => t.cost <= 0 && (t.hours > 0 || t.conversions > 0);

/** A correction smaller than this is noise, and the agreed limit stands. */
const MOVED = 0.8;
/**
 * The limit a bet is held to. It was agreed before the start, and no owner can raise it since. But
 * once they learn a customer is worth less than they thought, the old limit would lose them money.
 */
export function limitOf(bet: Bet, w: Workspace): number {
  if (bet.status === "ended") return bet.endedLimit ?? bet.targetCost;
  const now = targetCost(toBusiness(w), channelById(bet.channel));
  const then = bet.supports ?? bet.targetCost;
  if (!(then > 0) || now >= then * MOVED) return bet.targetCost;
  return Math.min(bet.targetCost, tidy(bet.targetCost > then ? (bet.targetCost * now) / then : now));
}

export interface Judged extends Verdict {
  totals: BetTotals;
  limit: number;
  /** The owner's numbers were corrected downwards since it started, so the limit is lower than agreed. */
  moved: boolean;
}

export function judgeBet(bet: Bet, w: Workspace, on = today()): Judged {
  const t = totals(bet, w.hourlyValue);
  const channel = channelById(bet.channel);
  const limit = limitOf(bet, w);
  const over = bet.status === "ended";
  return {
    totals: t, limit, moved: limit < bet.targetCost,
    ...judge({
      cost: t.cost, conversions: t.conversions, targetCost: limit, cap: bet.cap, daysRunning: t.days, over,
      early: channel.kind === "effort" && daysBetween(bet.start, (over && bet.endedOn) || on) < channel.minDays,
    }),
  };
}

/** Channels whose latest bet did not work, and would still fail at what a customer is worth today. */
export function stoppedChannels(w: Workspace): Set<ChannelId> {
  const last = new Map<ChannelId, Bet>();
  for (const b of w.bets) if (b.status === "ended" && (b.endedOn ?? "") >= (last.get(b.channel)?.endedOn ?? "")) last.set(b.channel, b);
  return new Set([...last].filter(([id, b]) => {
    if (b.outcome !== "stop" || w.bets.some((x) => x.channel === id && x.status === "running" && x.start >= b.start)) return false;
    const now = targetCost(toBusiness(w), channelById(id));
    if (now <= limitOf(b, w)) return true;
    const t = totals(b, w.hourlyValue);
    return decide({ cost: t.cost, conversions: t.conversions, targetCost: now, cap: b.cap, daysRunning: t.days, over: true }).kind === "stop";
  }).map(([id]) => id));
}

/** What finished and running bets have taught us, by channel. Feeds back into the forecast. */
export function learnedByChannel(w: Workspace): Partial<Record<ChannelId, Learned>> {
  const out: Partial<Record<ChannelId, Learned>> = {};
  for (const bet of w.bets) {
    const t = totals(bet, w.hourlyValue);
    if (t.cost <= 0) continue;
    const now = (out[bet.channel] ??= { conversions: 0, cost: 0 });
    now.conversions += t.conversions;
    now.cost += t.cost;
  }
  return out;
}

export const defaultTargetCost = (w: Workspace, channel?: ChannelId) =>
  targetCost(toBusiness(w), channel && channelById(channel));

export const newId = () => crypto.randomUUID().slice(0, 13);

export function today(d = new Date()): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
}

export function blankWorkspace(): Workspace {
  const now = Date.now();
  return {
    id: newId(), name: "", model: "leads", currency: "USD", fx: 1,
    offer: "", audience: "", proof: "", customerWords: "", avoid: "", site: "",
    monthlyBudget: 500, weeklyHours: 5, hourlyValue: 0, targetReturn: 1.5,
    numbers: {}, doneTasks: [], bets: [], splits: [], links: [], copy: {},
    createdAt: now, updatedAt: now,
  };
}
