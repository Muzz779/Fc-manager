import { addDays } from "./engine/launch";
import { blankWorkspace, today, type Bet, type Workspace } from "./workspace";

const entries = (start: string, rows: [day: number, cost: number, hours: number, clicks: number, conversions: number][]): Bet["entries"] =>
  rows.map(([d, cost, hours, clicks, conversions], i) => ({ id: `e${i}`, date: addDays(start, d), cost, hours, clicks, conversions }));

/** Two made-up businesses, dated from today so they always look alive. */
export function examples(day = today()): Workspace[] {
  const ago = (n: number) => addDays(day, -n);
  const plumber: Workspace = {
    ...blankWorkspace(), id: "example-plumber", name: "Tidewater Plumbing", example: true,
    model: "leads", variant: "home-home-improvement", currency: "GBP", fx: 0.75,
    offer: "Emergency and planned plumbing in Bristol. Fixed prices, agreed before we start.",
    audience: "Homeowners with a leak or no hot water, and landlords who need it sorted today.",
    proof: "212 Google reviews, 4.9 average. Gas Safe registered. Most call-outs reached within 90 minutes.",
    customerWords: "“Told me the price on the phone and stuck to it.” “Actually turned up when they said.”",
    avoid: "Cheapest, no. 1", site: "tidewater.example",
    monthlyBudget: 900, weeklyHours: 4, hourlyValue: 0, targetReturn: 1.5,
    numbers: {
      price: { value: 310, sure: true }, margin: { value: 0.55, sure: true },
      close: { value: 0.42, sure: true }, repeat: { value: 1.4, sure: false }, convert: { value: 0.06, sure: false },
    },
    bets: [
      { id: "ex-boiler", name: "Search ads for boiler repair", channel: "google-search", why: "People search the moment it breaks.", cap: 600, targetCost: 58, start: ago(13), status: "running",
        entries: entries(ago(13), [[0, 24, 0, 6, 0], [2, 51, 0, 12, 1], [4, 47, 0, 13, 3], [6, 55, 0, 11, 1], [8, 49, 0, 12, 2], [10, 52, 0, 14, 3], [12, 44, 0, 10, 1]]) },
      { id: "ex-refit", name: "Bathroom refit ads on Instagram", channel: "meta", why: "Bigger jobs. Photos should do the selling.", cap: 450, targetCost: 48, start: ago(10), status: "running",
        entries: entries(ago(10), [[1, 42, 0, 31, 0], [3, 48, 0, 36, 1], [5, 45, 0, 29, 0], [8, 60, 0, 41, 0]]) },
      { id: "ex-leaflet", name: "Posts in the neighbourhood group", channel: "short-video", why: "Free, and people ask for plumbers there.", cap: 150, targetCost: 58, start: ago(47), status: "ended", outcome: "unclear", endedOn: ago(26),
        lesson: "Before-and-after clips got replies. Tips got likes and nobody called.",
        entries: entries(ago(47), [[3, 20, 2, 0, 0], [9, 35, 2, 0, 1], [16, 40, 2, 0, 0], [21, 55, 1, 0, 1]]) },
    ],
    splits: [{ id: "ex-split", name: "Button wording on the boiler page", a: { label: "Contact us", trials: 412, wins: 19 }, b: { label: "Get a price in 2 minutes", trials: 398, wins: 34 } }],
    copy: {
      "google-rsa": { goal: "Call now for a fixed price", fields: {
        headline: ["Boiler Broken in Bristol?", "Fixed Price Before We Start", "At Your Door in 90 Minutes", "Rated 4.9 by 212 Locals", "Gas Safe Boiler Repair"],
        description: ["Tell us what it's doing. We give you a fixed price on the phone, then come and fix it.", "Most call-outs reached within 90 minutes. No fix, no call-out fee [check this is true]."],
        path: ["boiler", "bristol"] } },
    },
  };
  const game: Workspace = {
    ...blankWorkspace(), id: "example-game", name: "Lantern Tide", example: true,
    model: "steam", currency: "USD", fx: 1,
    offer: "A small fishing game where the sea floor changes every night. You haul up what the last tide buried.",
    audience: "People who finished Dredge and wanted more of the quiet parts. Cosy players who like a little dread.",
    proof: "Demo median playtime 24 minutes. 2,300 wishlists.",
    customerWords: "“I only meant to play for ten minutes.” “The bell noise is stuck in my head.”",
    avoid: "Relaxing, addictive", site: "lanterntide.example",
    monthlyBudget: 300, weeklyHours: 8, hourlyValue: 15, targetReturn: 1.5,
    numbers: { price: { value: 14.99, sure: true }, convert: { value: 0.09, sure: true } },
    launchDate: addDays(day, 26 * 7), doneTasks: ["st-page", "st-list"],
    bets: [
      { id: "ex-creators", name: "Demo keys to 40 small fishing-game channels", channel: "creators", why: "They already have the exact audience.", cap: 300, targetCost: 0.75, start: ago(24), status: "running",
        entries: entries(ago(24), [[2, 0, 4, 0, 11], [8, 0, 3, 0, 64], [15, 0, 2, 0, 131], [22, 0, 2, 0, 87]]) },
      { id: "ex-reddit", name: "Reddit ads in cosy gaming subs", channel: "reddit", why: "Wanted to see if cheap clicks turn into wishlists.", cap: 120, targetCost: 0.52, start: ago(39), status: "ended", outcome: "stop", endedOn: ago(31),
        lesson: "71 clicks, 3 wishlists. The trailer opens on a logo. Fix that before paying for clicks again.",
        entries: entries(ago(39), [[1, 22, 0, 30, 1], [4, 25, 0, 41, 2]]) },
    ],
  };
  return [plumber, game];
}
