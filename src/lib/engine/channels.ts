import {
  cpiPrior, googlePrior, metaActionCpc, metaLeadsPrior, searchOrderRate,
  type FunnelPrior, type ModelId, type Prior,
} from "./models";

export type ChannelId =
  | "google-search" | "meta" | "tiktok" | "reddit" | "linkedin" | "app-networks"
  | "google-profile" | "referrals" | "outreach" | "email" | "short-video"
  | "search-content" | "communities" | "creators" | "steam-festival" | "store-listing" | "partners";

export interface ChannelDef {
  id: ChannelId;
  name: string;
  /** Paid channels cost money per click, so they can be forecast. The rest cost hours. */
  kind: "paid" | "effort";
  models: ModelId[];
  why: Partial<Record<ModelId, string>> & { all?: string };
  /** The smallest honest test. */
  setup: string[];
  minDays: number;
  /** Hours for the whole test. */
  hours: number;
  /** Used as utm_source / utm_medium. */
  utm: { source: string; medium: string };
  prior?: (model: ModelId, variant?: string) => FunnelPrior | undefined;
  /** Are these people looking for you, or did you interrupt them? */
  mood?: "searching" | "browsing";
  /**
   * How much less often these visitors act than Meta's, where nobody publishes a figure. Our own
   * judgement, stated on /how-it-decides. The price is in US dollars.
   */
  colder?: (model: ModelId, price: number) => number;
  /** Only offered to these variants, where the channel makes no sense for the rest. */
  only?: Partial<Record<ModelId, string[]>>;
  source?: string;
}

/** TikTok sells on impulse. Past this price, in US dollars, people stop and think. */
export const IMPULSE_PRICE = 50;
export const UNPROVEN = 0.75;

const guess = (low: number, mid: number, high: number): Prior => ({
  low, mid, high, good: mid * 0.7, source: "estimate",
});

export const CHANNELS: ChannelDef[] = [
  {
    id: "google-search", name: "Google Search ads", kind: "paid", mood: "searching", models: ["leads", "store", "saas"],
    why: {
      leads: "People type in what they need the moment they need it. Dear per click, but they are ready.",
      store: "Works when people already search for your kind of product by name.",
      saas: "Best for buyers already comparing tools. Start with 'alternative to' searches.",
    },
    setup: [
      "Pick five searches a buyer would type, not a browser. 'Emergency plumber near me', not 'plumbing tips'.",
      "Use phrase match only. Turn off Search Partners and Display.",
      "Send clicks to a page about that one thing.",
      "Check the search terms report on day two and block the irrelevant ones.",
    ],
    minDays: 7, hours: 5, utm: { source: "google", medium: "cpc" },
    prior: (model, variant) => {
      if (model === "saas") {
        // The visitor-to-sign-up rate comes from how the product is sold, not from the ad channel.
        return { cpc: googlePrior("business-services").cpc };
      }
      if (model === "store") return { cpc: googlePrior(variant).cpc, convert: searchOrderRate };
      return googlePrior(variant);
    },
  },
  {
    id: "meta", name: "Facebook and Instagram ads", kind: "paid", mood: "browsing", models: ["leads", "store", "saas", "steam", "mobile"],
    why: {
      leads: "Cheaper enquiries than Google, but colder. You need to reply within minutes.",
      store: "Strong for products that explain themselves in one picture or a short clip.",
      saas: "Cheap clicks from people who were not looking. Works best with a free tool or template.",
      steam: "Lets you target fans of similar games. Use gameplay clips, never key art.",
      mobile: "The deepest pool of players, if your creative holds up.",
    },
    setup: [
      "One campaign, one audience, three different ads. Do not split a small budget further.",
      "Optimise for the action you count, not for clicks or reach.",
      "Leave it alone for four days. Every edit restarts learning.",
      "Replace the worst ad on day five.",
    ],
    minDays: 7, hours: 6, utm: { source: "facebook", medium: "paid_social" },
    prior: (model, variant) => {
      if (model === "leads") return metaLeadsPrior(variant);
      if (model === "mobile") return { cpi: cpiPrior(variant) };
      if (model === "steam") return { cpc: metaActionCpc("arts-entertainment") };
      return { cpc: metaActionCpc(model === "saas" ? "business-services" : variant) };
    },
  },
  {
    id: "tiktok", name: "TikTok ads", kind: "paid", mood: "browsing", models: ["store", "steam", "mobile"],
    why: {
      store: "Good for visual, impulse-priced products under about $50.",
      steam: "Good for games with one funny or shocking moment that reads in two seconds.",
      mobile: "Often the cheapest installs. Watch whether they come back on day one.",
    },
    setup: [
      "Post five clips for free first. Only pay to promote the one that did best.",
      "Put the most surprising second at the very start.",
      "Film on a phone. Polished ads get skipped.",
    ],
    minDays: 7, hours: 8, utm: { source: "tiktok", medium: "paid_social" },
    colder: (model, price) => UNPROVEN * (model === "store" ? Math.sqrt(Math.min(1, IMPULSE_PRICE / price)) : 1),
    prior: (model, variant) =>
      model === "mobile"
        ? { cpi: { ...cpiPrior(variant), low: cpiPrior(variant).low * 0.8, high: cpiPrior(variant).high * 1.2 } }
        : { cpc: guess(0.35, 1, 2.8) },
  },
  {
    id: "reddit", name: "Reddit ads", kind: "paid", mood: "browsing", models: ["steam", "saas"],
    why: {
      steam: "Target the subreddits of games like yours. Comments tell you what is wrong with the pitch.",
      saas: "Reaches people discussing the exact problem, if a subreddit for it exists.",
    },
    setup: [
      "Choose three subreddits where your buyer already spends time.",
      "Write the ad like a post by a person. Leave comments on and answer them.",
      "Run one ad per subreddit so you can see which works.",
    ],
    minDays: 7, hours: 4, utm: { source: "reddit", medium: "paid_social" },
    colder: () => UNPROVEN,
    prior: () => ({ cpc: guess(0.35, 1, 3) }),
  },
  {
    id: "linkedin", name: "LinkedIn ads", kind: "paid", mood: "browsing", models: ["leads", "saas"],
    why: {
      leads: "Only worth it when one customer is worth thousands and you sell to a job title.",
      saas: "Only worth it for contracts in the thousands per year.",
    },
    setup: [
      "Target one job title in companies of one size.",
      "Offer something useful, like a benchmark or template, not a demo.",
      "Use lead forms, and call within a day.",
    ],
    minDays: 14, hours: 5, utm: { source: "linkedin", medium: "paid_social" },
    only: { leads: ["business-services", "industrial-commercial", "career-employment", "finance-insurance", "education-instruction"] },
    prior: (model) => ({
      cpc: guess(4, 8.5, 18),
      ...(model === "leads" ? { convert: { low: 0.015, mid: 0.045, high: 0.11, good: 0.08, source: "estimate" } } : {}),
    }),
  },
  {
    id: "app-networks", name: "Google app campaigns", kind: "paid", models: ["mobile"],
    why: { mobile: "Google picks the placement. You control the creative, the bid and the event it hunts for." },
    setup: [
      "Upload at least four videos and four images in different shapes.",
      "Aim for installs first. Switch to in-app actions after about 100 of them.",
      "Start with one or two countries like your main market, not worldwide.",
    ],
    minDays: 10, hours: 5, utm: { source: "google", medium: "app_campaign" },
    prior: (_model, variant) => ({ cpi: cpiPrior(variant) }),
  },
  {
    id: "google-profile", name: "Google Business Profile", kind: "effort", models: ["leads"],
    why: { leads: "The map results are free and sit above most websites. Reviews decide who gets the call." },
    setup: [
      "Fill in every field: services, prices, hours, photos of real work.",
      "Ask your last ten happy customers for a review, by message, with the direct link.",
      "Reply to every review. Post one photo of finished work a week.",
    ],
    minDays: 28, hours: 6, utm: { source: "google", medium: "business_profile" },
  },
  {
    id: "referrals", name: "Ask for referrals", kind: "effort", models: ["leads", "saas"],
    why: { all: "Referred people already trust you. Most owners never ask." },
    setup: [
      "List 20 customers who thanked you this year.",
      "Message each one by name. Ask who they know with the same problem.",
      "Give both sides something: a discount for the friend, a credit for the customer.",
    ],
    minDays: 14, hours: 4, utm: { source: "referral", medium: "word_of_mouth" },
  },
  {
    id: "outreach", name: "Direct messages and email outreach", kind: "effort", models: ["leads", "saas"],
    why: { all: "Slow and personal, and it teaches you how buyers talk. Do it before you pay for ads." },
    setup: [
      "Write down 40 people who fit exactly. Names, not a bought list.",
      "Send 10 a day. Mention something true about their business in the first line.",
      "Follow up once after three days. Then stop.",
      "Check the rules where they live. Many countries require consent or an opt-out.",
    ],
    minDays: 14, hours: 10, utm: { source: "outreach", medium: "direct" },
  },
  {
    id: "email", name: "Email your own list", kind: "effort", models: ["leads", "store", "saas", "steam", "mobile"],
    why: {
      store: "Automated emails were 5% of sends and 41% of email revenue in Klaviyo's data. Set up welcome and abandoned-basket first.",
      steam: "The only audience Steam cannot take away. Collect addresses from your demo and site.",
      all: "You already paid to win these people. Reaching them again is nearly free.",
    },
    setup: [
      "Set up two automatic emails first: a welcome, and a nudge for people who nearly bought.",
      "Then send one useful email to everyone. One idea, one link.",
      "Judge it on clicks and sales. Open rates are inflated by Apple Mail.",
    ],
    minDays: 14, hours: 6, utm: { source: "newsletter", medium: "email" }, source: "klaviyo-2026",
  },
  {
    id: "short-video", name: "Short videos, unpaid", kind: "effort", models: ["leads", "store", "saas", "steam", "mobile"],
    why: {
      steam: "One clip can beat months of posting. Expect most to do nothing.",
      leads: "Show the work itself. Before-and-after clips travel furthest.",
      all: "Free reach, unpredictable results. Judge the batch, never one post.",
    },
    setup: [
      "Make 12 clips in one sitting. Use the same subject with different first seconds.",
      "Post one a day to TikTok, Reels and Shorts.",
      "After two weeks, remake the best one three ways.",
    ],
    minDays: 14, hours: 14, utm: { source: "tiktok", medium: "organic_social" },
  },
  {
    id: "search-content", name: "Pages that answer searches", kind: "effort", models: ["leads", "store", "saas"],
    why: { all: "Takes three to six months to pay. Start it now, but do not rely on it this quarter." },
    setup: [
      "Write down the ten questions customers ask before they buy.",
      "Answer each on its own page, with real prices and photos.",
      "Put the short answer first. Search engines and AI assistants both quote it.",
    ],
    minDays: 90, hours: 20, utm: { source: "google", medium: "organic" },
  },
  {
    id: "communities", name: "Communities you belong to", kind: "effort", models: ["saas", "steam", "mobile"],
    why: {
      steam: "A small Discord of people who replay your demo beats 10,000 followers who do not.",
      all: "Works if you are useful there for weeks before you mention your product.",
    },
    setup: [
      "Pick two places. Read each one's self-promotion rules first.",
      "Answer ten questions before you post anything of your own.",
      "Then show the work: a problem you hit and how you solved it.",
    ],
    minDays: 28, hours: 12, utm: { source: "community", medium: "organic_social" },
  },
  {
    id: "creators", name: "Send it to creators", kind: "effort", models: ["store", "steam", "mobile"],
    why: {
      steam: "Creators who already play your genre bring players who buy it. Pitch many, expect few.",
      all: "Small creators in your niche often say yes to a free product.",
    },
    setup: [
      "List 50 creators who covered something like yours in the last 60 days.",
      "Email a key or sample in the first message, with one clip and one sentence.",
      "Follow up once, on the day of an update or sale.",
    ],
    minDays: 21, hours: 12, utm: { source: "creator", medium: "influencer" },
  },
  {
    id: "steam-festival", name: "Steam festivals and Next Fest", kind: "effort", models: ["steam"],
    why: { steam: "One Next Fest per game, so enter with momentum. Typical results run from under 1,000 wishlists to over 10,000." },
    setup: [
      "Release your demo weeks before, not on the day. Fix what players trip over.",
      "Enter themed festivals that fit your genre first.",
      "Next Fest runs 14 to 21 June 2027. Registration closes 25 April. February's was cancelled.",
    ],
    minDays: 7, hours: 25, utm: { source: "steam", medium: "festival" }, source: "htmag",
  },
  {
    id: "store-listing", name: "Your store page", kind: "effort", models: ["steam", "mobile"],
    why: { all: "Every other channel sends people here. A better page makes all of them cheaper." },
    setup: [
      "Show the page to five strangers for five seconds. Ask what kind of game it is.",
      "Change one thing at a time: capsule or icon first, then trailer, then screenshots.",
      "Compare the two weeks before with the two weeks after.",
    ],
    minDays: 14, hours: 8, utm: { source: "store", medium: "listing" },
  },
  {
    id: "partners", name: "Partner with a neighbour", kind: "effort", models: ["leads", "store", "saas"],
    why: { all: "Someone already sells to your customers without competing with you. Swap introductions." },
    setup: [
      "Name five businesses your customers use just before or after you.",
      "Offer to send them a customer first.",
      "Agree one simple swap: a flyer, an email mention, a joint offer. Give each a link of its own.",
    ],
    minDays: 21, hours: 5, utm: { source: "partner", medium: "referral" },
  },
];

const byId = new Map(CHANNELS.map((c) => [c.id, c]));
export const channelById = (id: ChannelId): ChannelDef => byId.get(id) ?? CHANNELS[0];
export const channelsFor = (model: ModelId, variant?: string) =>
  CHANNELS.filter((c) => {
    const only = c.only?.[model];
    return c.models.includes(model) && (!only || (!!variant && only.includes(variant)));
  });
/** What usually moves a game, most useful first. Other businesses start with whatever takes least time. */
const ORDER: Partial<Record<ModelId, ChannelId[]>> = {
  steam: ["store-listing", "steam-festival", "creators", "communities", "short-video", "email"],
  mobile: ["store-listing", "short-video", "creators", "communities", "email"],
};
/** Unpaid channels in the order to try them. Tests that need more than six weeks of the owner's hours go last. */
export function effortFor(model: ModelId, variant: string | undefined, weeklyHours: number): ChannelDef[] {
  const order = ORDER[model] ?? [];
  const rank = (c: ChannelDef) => { const i = order.indexOf(c.id); return i < 0 ? order.length : i; };
  const long = (c: ChannelDef) => Number(c.hours > weeklyHours * 6);
  return channelsFor(model, variant).filter((c) => c.kind === "effort").sort((x, y) => long(x) - long(y) || rank(x) - rank(y) || x.hours - y.hours);
}
export const channelWhy = (c: ChannelDef, model: ModelId) => c.why[model] ?? c.why.all ?? "";
