import { channelById, channelWhy } from "./engine/channels";
import { goodGrains, resolveStages, unknowns, type Mood } from "./engine/forecast";
import { STEAM_EVENTS, daysBetween, openTasks } from "./engine/launch";
import { MODELS } from "./engine/models";
import { bottleneck, buildPlan, stanceOf, type Plan } from "./engine/plan";
import { count, money, number, percent, shortDate } from "./format";
import { judgeBet, learnedByChannel, needsPrice, stoppedChannels, toBusiness, type Bet, type Judged, type Workspace } from "./workspace";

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
/** Logging once a week is what we ask for. Slow, unpaid work gets two. */
const staleAfter = (bet: Bet) => (channelById(bet.channel).minDays >= 28 ? 14 : 7);

/** Said wherever a bet is held to a lower limit than the one agreed. */
export const movedNote = (bet: Bet, v: Judged, one: string, currency: string) =>
  `Your numbers have changed since you started. One ${one} may now cost ${money(v.limit, currency)}, not ${money(bet.targetCost, currency)}.`;

export const planFor = (w: Workspace): Plan =>
  buildPlan(toBusiness(w), w.monthlyBudget, w.weeklyHours, learnedByChannel(w), stoppedChannels(w));

/**
 * What the owner's own paid bets say about clicks turning into enquiries, orders or sign-ups, when
 * that clearly disagrees with the figure the forecast is using for those same channels. People who
 * were searching and people who were scrolling behave differently, so the two are never mixed.
 */
export function seenRate(w: Workspace): { rate: number; assumed: number; clicks: number; ads: Mood } | null {
  if (w.numbers.convert?.sure) return null;
  const b = toBusiness(w);
  const by = new Map<Mood, { clicks: number; won: number; assumed: number }>();
  for (const bet of w.bets) {
    const channel = channelById(bet.channel);
    if (channel.kind !== "paid" || !channel.mood) continue;
    const assumed = resolveStages(b, channel).convert?.mid;
    if (!assumed) continue;
    const t = by.get(channel.mood) ?? { clicks: 0, won: 0, assumed: 0 };
    for (const e of bet.entries) if (e.clicks > 0) { t.clicks += e.clicks; t.won += e.conversions; t.assumed += e.clicks * assumed; }
    by.set(channel.mood, t);
  }
  const [ads, t] = [...by].sort((x, y) => y[1].clicks - x[1].clicks)[0] ?? [];
  if (!ads || !t || t.clicks < 100 || t.won < 5) return null;
  const rate = Math.min(0.98, t.won / t.clicks);
  const assumed = t.assumed / t.clicks;
  // Two standard errors away, and far enough to matter.
  const noise = (2 * Math.sqrt(t.won)) / t.clicks;
  return Math.abs(rate - assumed) > noise && (rate / assumed > 1.25 || assumed / rate > 1.25) ? { rate, assumed, clicks: t.clicks, ads } : null;
}

/** The bet that carries this one on: started later, on the same channel, and still running. */
export const carriedOn = (w: Workspace, bet: Bet) =>
  w.bets.slice(w.bets.findIndex((b) => b.id === bet.id) + 1).find((b) => b.channel === bet.channel && b.status === "running");

/** What to do now, most important first. */
export function nextSteps(w: Workspace, plan: Plan, day: string): NextStep[] {
  const steps: NextStep[] = [];
  const m = (v: number) => money(v, w.currency);
  const { event } = MODELS[w.model];
  const running = w.bets.filter((b) => b.status === "running");
  // Losing money comes before making more of it.
  const rank = { stop: 0, scale: 1, unclear: 2, keep: 3, waiting: 4 };
  const judged = running.map((bet) => ({ bet, v: judgeBet(bet, w, day) })).sort((a, b) => rank[a.v.kind] - rank[b.v.kind]);

  for (const { bet, v } of judged) {
    const href = `/app/bets/${bet.id}`;
    const so = `${count(v.totals.conversions, event.one, event.many)} for ${m(v.totals.cost)}`;
    const moved = v.moved ? ` ${movedNote(bet, v, event.one, w.currency)}` : "";
    const paid = channelById(bet.channel).kind === "paid";
    if (v.kind === "stop") {
      steps.push({ id: `stop-${bet.id}`, urgent: true, href, cta: "Review and stop", title: `Stop “${bet.name}”`,
        why: `${so}, against a limit of ${m(v.limit)} each.${moved} Stopping now keeps ${m(Math.max(0, bet.cap - v.totals.cost))} for something else.` });
    } else if ((v.promising || (v.kind === "scale" && v.short)) && carriedOn(w, bet)) {
      steps.push({ id: `end-${bet.id}`, urgent: true, href, cta: "Close it", title: `End the first “${bet.name}”`,
        why: "Its cap is spent, and a newer bet is running on this channel. End it and write down what you saw." });
    } else if (v.kind === "scale" && v.short) {
      steps.push({ id: `extend-${bet.id}`, urgent: true, href, cta: "Open the bet", title: `“${bet.name}” works. Run it for longer`,
        why: `${so}, well inside your limit of ${m(v.limit)}. But the cap was used up in ${count(v.totals.days, "day", "days")}, so you have not seen a whole week. Run it again at the same daily budget before you raise it.` });
    } else if (v.kind === "scale") {
      steps.push({ id: `scale-${bet.id}`, urgent: true, href, cta: "Open the bet", title: `Put more into “${bet.name}”`,
        why: `${so}. It beats your limit of ${m(v.limit)} with at least 90% certainty. ${paid ? "Raise the daily budget by a fifth." : "Give it about a fifth more time each week."}` });
    } else if (v.promising) {
      steps.push({ id: `extend-${bet.id}`, urgent: true, href, cta: "Open the bet", title: `“${bet.name}” looks good. Give it a bigger cap`,
        why: `${so}, well inside your limit of ${m(v.limit)}. But ${count(v.totals.conversions, event.one, event.many)} can be luck, and the cap ran out before we could tell. Run it again with more room.${moved}` });
    } else if (v.kind === "unclear") {
      steps.push({ id: `decide-${bet.id}`, urgent: true, href, cta: "Close it", title: `“${bet.name}” has reached its cap`,
        why: `${so}. That is not enough to call it. End it, write down what you saw, and only repeat it if you change something.${moved}` });
    }
  }
  for (const { bet, v } of judged) {
    if (v.kind !== "keep" && v.kind !== "waiting") continue;
    if (needsPrice(v.totals)) {
      const hours = v.totals.hours > 0;
      steps.push({ id: `price-${bet.id}`, urgent: true, href: hours ? "/app/numbers#means" : `/app/bets/${bet.id}`, cta: hours ? "Price your time" : "Add the cost",
        title: `Say what “${bet.name}” cost`,
        why: hours ? "You logged hours, but an hour of your time is priced at zero. Until it has a price, this bet cannot get a verdict." : `You logged ${event.many} and no cost. Add the money or hours behind them and the verdict appears.` });
      continue;
    }
    const since = daysBetween(v.totals.last ?? bet.start, day);
    // Slow work is allowed to be quiet. Asking for news every week would only nag.
    if (since > (v.holdUp === "time" ? 28 : staleAfter(bet))) {
      steps.push({ id: `log-${bet.id}`, urgent: true, href: `/app/bets/${bet.id}`, cta: "Add results", title: `Add results for “${bet.name}”`,
        why: `Nothing logged for ${count(since, "day", "days")}. ${channelById(bet.channel).kind === "paid" ? "A bet nobody checks is just spending." : "Add the hours and what came back. If you have stopped, end it and say why."}` });
    }
  }
  const noLesson = w.bets.find((b) => b.status === "ended" && !b.lesson?.trim());
  if (noLesson) {
    steps.push({ id: `lesson-${noLesson.id}`, href: `/app/bets/${noLesson.id}`, cta: "Write it down", title: `What did “${noLesson.name}” teach you?`,
      why: "One line is enough. It is the only part of a losing bet you get to keep." });
  }

  if (!running.length) {
    // If the best option costs too much this month, a cheaper one with fair odds will do.
    const purse = w.monthlyBudget - monthSpend(w, day);
    const fits = plan.paid.find((p) => !p.stopped && p.testBudget <= purse && stanceOf(p.forecast) !== "fix-first");
    const pick = !plan.pick.stopped && plan.testBudget > purse && fits ? fits : plan.pick;
    const stance = stanceOf(pick.forecast);
    const tried = new Set(w.bets.map((b) => b.channel));
    const easy = plan.effort.find((c) => !tried.has(c.id)) ?? plan.effort.find((c) => !stoppedChannels(w).has(c.id)) ?? plan.effort[0];
    const left = purse;
    const instead = `Start with something that costs hours. ${channelWhy(easy, w.model)}`;
    const hours = (why: string) => steps.push({ id: "first-bet", href: `/app/bets/new?channel=${easy.id}`, cta: "Set it up", title: easy.name, why: `${why} ${instead}` });
    if (pick.stopped) hours("Every paid channel that fits you has been tried, and your last bet on each one did not work.");
    else if (stance === "fix-first") hours("At today's numbers ads would probably lose money.");
    else if (pick.testBudget > w.monthlyBudget) hours(`A fair ad test would cost about ${m(pick.testBudget)}, more than your monthly budget.`);
    else if (pick.testBudget > left) hours(`A fair ad test costs about ${m(pick.testBudget)}, and you have ${m(Math.max(0, left))} left this month. Keep that for next month.`);
    else {
      const gave = plan.paid.filter((p) => p.stopped).map((p) => p.channel.name);
      const odds = goodGrains(pick.forecast);
      steps.push({ id: "first-bet", href: `/app/bets/new?channel=${pick.channel.id}`, cta: "Set up the bet", title: `Test ${pick.channel.name}`,
        why: `${pick !== plan.pick ? `${plan.pick.channel.name} would be better, but a fair test there costs ${m(plan.testBudget)}.` : gave.length ? `You stopped ${gave.join(" and ")}, so this is the best paid option left.` : "It is the best of the paid options."} A fair test costs about ${m(pick.testBudget)}.${stance === "careful" ? ` Go in with your eyes open: ${odds < 25 ? "only " : ""}${odds} of 50 such tests make money.` : ""} ${channelWhy(pick.channel, w.model)}` });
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
  // Nobody can say how many wishlists turn into sales before the game is out.
  const out = !!w.launchDate && w.launchDate < day;
  const gap = unknowns(toBusiness(w), plan.pick.channel, learnedByChannel(w)[plan.pick.channel.id])
    .find((u) => u.def.scope !== "traffic" && !w.numbers[u.key]?.sure && !(w.model === "steam" && u.key === "close" && !out));
  if (gap && !(seen && gap.key === "convert") && gap.share > 0.15) {
    steps.push({ id: `find-${gap.key}`, href: "/app/numbers", cta: "Add the number", title: `Find out: ${gap.def.ask.charAt(0).toLowerCase()}${gap.def.ask.slice(1)}`,
      why: `${w.numbers[gap.key] ? "You marked this as a guess" : "You have not told us this"}, and it causes ${Math.round(gap.share * 100)}% of the doubt in your forecast. ${gap.def.help}` });
  }

  if (w.launchDate) {
    const due = openTasks(w.model, w.launchDate, w.doneTasks, day)
      .map(({ task: t, date }) => ({ t, date }))
      .filter(({ date }) => daysBetween(day, date) <= 7);
    if (due.length) {
      const [{ t, date }] = due;
      const late = daysBetween(date, day);
      steps.push({ id: `task-${t.id}`, href: "/app/launch", cta: "Open the plan", title: t.title,
        why: `${late > 0 ? `Was due ${shortDate(date)}` : late === 0 ? "Due today" : `Due ${shortDate(date)}`} for your launch.${due.length > 1 ? ` ${count(due.length - 1, "other task is", "other tasks are")} also due.` : ""}` });
    }
  } else if (w.model === "steam") {
    const next = STEAM_EVENTS.find((e) => e.id === "fest-reg-27" && e.start >= day);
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
