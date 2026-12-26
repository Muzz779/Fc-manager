import { channelById, channelsFor, channelWhy } from "./engine/channels";
import { resolveStages, unknowns } from "./engine/forecast";
import { LAUNCH, STEAM_EVENTS, daysBetween, taskDate } from "./engine/launch";
import { MODELS } from "./engine/models";
import { bottleneck, buildPlan, type Plan } from "./engine/plan";
import { count, money, number, percent, shortDate } from "./format";
import { judgeBet, learnedByChannel, toBusiness, type Workspace } from "./workspace";

export interface NextStep {
  id: string;
  title: string;
  why: string;
  href: string;
  cta: string;
  /** Things that are losing money or waiting on an answer come first. */
  urgent?: boolean;
}

/** Raise spend by a fifth at a time: larger jumps reset what the ad platform has learned. */
export const SCALE_STEP = 0.2;
const STALE_DAYS = 4;

export const planFor = (w: Workspace): Plan =>
  buildPlan(toBusiness(w), w.monthlyBudget, w.weeklyHours, learnedByChannel(w));

/**
 * What the owner's own paid bets say about clicks turning into enquiries, orders or sign-ups,
 * when that clearly disagrees with the figure the forecast is using.
 */
export function seenRate(w: Workspace): { rate: number; assumed: number; clicks: number } | null {
  const now = resolveStages(toBusiness(w)).convert;
  if (!now || (now.own && w.numbers.convert?.sure)) return null;
  let clicks = 0;
  let won = 0;
  for (const bet of w.bets) {
    if (channelById(bet.channel).kind !== "paid") continue;
    for (const e of bet.entries) if (e.clicks > 0) { clicks += e.clicks; won += e.conversions; }
  }
  if (clicks < 100 || won < 5) return null;
  const rate = Math.min(0.98, won / clicks);
  // Two standard errors away, and far enough to matter.
  const noise = (2 * Math.sqrt(won)) / clicks;
  return Math.abs(rate - now.mid) > noise && (rate / now.mid > 1.25 || now.mid / rate > 1.25) ? { rate, assumed: now.mid, clicks } : null;
}

/** What to do now, most important first. */
export function nextSteps(w: Workspace, plan: Plan, day: string): NextStep[] {
  const steps: NextStep[] = [];
  const m = (v: number) => money(v, w.currency);
  const { event } = MODELS[w.model];
  const running = w.bets.filter((b) => b.status === "running");
  // Losing money comes before making more of it.
  const rank = { stop: 0, scale: 1, unclear: 2, keep: 3, waiting: 4 };
  const judged = running.map((bet) => ({ bet, v: judgeBet(bet, w) })).sort((a, b) => rank[a.v.kind] - rank[b.v.kind]);

  for (const { bet, v } of judged) {
    const href = `/app/bets/${bet.id}`;
    const so = `${count(v.totals.conversions, event.one, event.many)} for ${m(v.totals.cost)}`;
    if (v.kind === "stop") {
      steps.push({ id: `stop-${bet.id}`, urgent: true, href, cta: "Review and stop", title: `Stop “${bet.name}”`,
        why: `${so}, against a limit of ${m(bet.targetCost)} each. Stopping now keeps ${m(Math.max(0, bet.cap - v.totals.cost))} for something else.` });
    } else if (v.kind === "scale") {
      steps.push({ id: `scale-${bet.id}`, urgent: true, href, cta: "Open the bet", title: `Put more into “${bet.name}”`,
        why: `${so}. It beats your limit of ${m(bet.targetCost)} with at least 90% certainty. ${channelById(bet.channel).kind === "paid" ? "Raise the daily budget by a fifth." : "Give it about a fifth more time each week."}` });
    } else if (v.kind === "unclear") {
      steps.push({ id: `decide-${bet.id}`, urgent: true, href, cta: "Close it", title: `“${bet.name}” has reached its cap`,
        why: `${so}. That is not enough to call it. End it, write down what you saw, and only repeat it if you change something.` });
    }
  }
  for (const { bet, v } of judged) {
    if (v.kind !== "keep" && v.kind !== "waiting") continue;
    const since = daysBetween(v.totals.last ?? bet.start, day);
    if (since >= STALE_DAYS) {
      steps.push({ id: `log-${bet.id}`, urgent: true, href: `/app/bets/${bet.id}`, cta: "Add results", title: `Add results for “${bet.name}”`,
        why: `Nothing logged for ${count(since, "day", "days")}. A bet nobody checks is just spending.` });
    }
  }
  const noLesson = w.bets.find((b) => b.status === "ended" && !b.lesson?.trim());
  if (noLesson) {
    steps.push({ id: `lesson-${noLesson.id}`, href: `/app/bets/${noLesson.id}`, cta: "Write it down", title: `What did “${noLesson.name}” teach you?`,
      why: "One line is enough. It is the only part of a losing bet you get to keep." });
  }

  if (!running.length) {
    const best = plan.paid[0];
    const tried = new Set(w.bets.map((b) => b.channel));
    const easy = plan.effort.find((c) => !tried.has(c.id)) ?? channelsFor(w.model, w.variant).find((c) => c.kind === "effort")!;
    if (plan.stance === "fix-first" || !best || plan.affordable < 1) {
      steps.push({ id: "first-bet", href: `/app/bets/new?channel=${easy.id}`, cta: "Set it up", title: easy.name,
        why: plan.stance === "fix-first"
          ? `At today's numbers ads would probably lose money, so start with something that costs hours. ${channelWhy(easy, w.model)}`
          : `A fair ad test would cost about ${m(plan.testBudget)}, more than your monthly budget. Start with something that costs hours. ${channelWhy(easy, w.model)}` });
    } else {
      steps.push({ id: "first-bet", href: `/app/bets/new?channel=${best.channel.id}`, cta: "Set up the bet", title: `Test ${best.channel.name}`,
        why: `It has the best odds of the paid options. A fair test costs about ${m(plan.testBudget)}. ${channelWhy(best.channel, w.model)}` });
    }
  }

  const seen = seenRate(w);
  if (seen) {
    steps.push({ id: "seen-rate", href: "/app/numbers", cta: "Update it", title: `Your results say ${percent(seen.rate)}, not ${percent(seen.assumed)}`,
      why: `Across ${number(seen.clicks)} clicks on your own bets, ${percent(seen.rate)} turned into ${event.many}. Your forecast still assumes ${percent(seen.assumed)}.` });
  }
  const leak = bottleneck(toBusiness(w), plan);
  // Fixing a number you have just seen disproved would be bad advice.
  if (leak && !(seen && leak.key === "convert") && leak.def.scope !== "traffic" && leak.gain > 1.15) {
    steps.push({ id: `leak-${leak.key}`, href: "/app/forecast#leaks", cta: "See how", title: leak.def.fix.title,
      why: `Getting “${leak.def.label.toLowerCase()}” to a good level would bring back ${Math.round((leak.gain - 1) * 100)}% more from the same spend. Nothing else on your list does as much.` });
  }
  const gap = unknowns(toBusiness(w), plan.paid[0]?.channel).find((u) => u.def.scope !== "traffic" && !w.numbers[u.key]?.sure);
  if (gap && !(seen && gap.key === "convert") && gap.share > 0.15) {
    steps.push({ id: `find-${gap.key}`, href: "/app/numbers", cta: "Add the number", title: `Find out: ${gap.def.ask.charAt(0).toLowerCase()}${gap.def.ask.slice(1)}`,
      why: `${w.numbers[gap.key] ? "You marked this as a guess" : "You have not told us this"}, and it causes ${Math.round(gap.share * 100)}% of the doubt in your forecast. ${gap.def.help}` });
  }

  if (w.launchDate) {
    const due = LAUNCH[w.model].tasks
      .filter((t) => !w.doneTasks.includes(t.id))
      .map((t) => ({ t, date: taskDate(t, w.launchDate!) }))
      .filter(({ date }) => daysBetween(day, date) <= 7)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (due.length) {
      const [{ t, date }] = due;
      const late = daysBetween(date, day);
      steps.push({ id: `task-${t.id}`, href: "/app/launch", cta: "Open the plan", title: t.title,
        why: `${late > 0 ? `Was due ${shortDate(date)}` : late === 0 ? "Due today" : `Due ${shortDate(date)}`} for your launch.${due.length > 1 ? ` ${count(due.length - 1, "other task is", "other tasks are")} also due.` : ""}` });
    }
  } else if (w.model === "steam") {
    const next = STEAM_EVENTS.find((e) => e.id === "next-reg-27" && e.start >= day);
    if (next) {
      steps.push({ id: "steam-dates", href: "/app/launch", cta: "Set a date", title: "Pick a release date",
        why: `Next Fest registration closes ${shortDate(next.start, true)}. Setting a date shows whether you can make it.` });
    }
  }
  return steps;
}

/** Spending logged in the calendar month of `day`. */
export function monthSpend(w: Workspace, day: string): number {
  const month = day.slice(0, 7);
  return w.bets.reduce((t, b) => t + b.entries.reduce((s, e) => s + (e.date.startsWith(month) ? e.cost : 0), 0), 0);
}

export const channelName = (id: Parameters<typeof channelById>[0]) => channelById(id).name;
