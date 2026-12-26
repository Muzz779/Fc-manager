import { GOOGLE_ALL, INDUSTRIES, META_LEADS_ALL, META_TRAFFIC_ALL, industryById } from "../data/industries";
import type { Range } from "./stats";

export type ModelId = "leads" | "store" | "saas" | "steam" | "mobile";
export type StageKey =
  | "cpc" | "convert" | "close" | "price" | "margin" | "repeat"
  | "cpi" | "d1" | "d7" | "d30" | "arpdau";

export interface Prior extends Range {
  /** Where a strong performer sits. Used to find the stage worth fixing. */
  good: number;
  source: string;
  note?: string;
  /** Taken from other industries, because this one has no published figure. */
  borrowed?: boolean;
}

export interface StageDef {
  key: StageKey;
  label: string;
  /** Plain question asked during setup. */
  ask: string;
  help: string;
  kind: "money" | "rate" | "count";
  /** Costs and rates come from the channel; economics come from the business. */
  scope: "traffic" | "funnel" | "economics";
  /** What to do when this is the stage holding growth back. */
  fix: { title: string; steps: string[] };
}

export interface ModelDef {
  id: ModelId;
  name: string;
  examples: string;
  /** The action a bet counts. */
  event: { one: string; many: string };
  customer: { one: string; many: string };
  variantLabel?: string;
  variants?: { id: string; name: string }[];
  stages: StageDef[];
}

const priceFix = (third: string, second = "Bundle the thing people usually buy second.") => ({
  title: "Raise what a sale is worth",
  steps: ["Offer a better version at a higher price next to the current one. Some buyers will take it.", second, third],
});
const marginFix = (third: string) => ({
  title: "Keep more of each sale",
  steps: ["List the direct costs of one typical sale. Renegotiate the biggest.", "Drop or reprice the item with the thinnest margin, and stop advertising it.", third],
});

const stage = {
  cpc: {
    key: "cpc", label: "Cost of a click", kind: "money", scope: "traffic",
    ask: "What do you pay for a click now?",
    help: "Total ad spend divided by clicks.",
    fix: {
      title: "Pay less for each click",
      steps: [
        "Cut search terms or audiences that spent money and brought nobody.",
        "Write three ads with different opening lines. Keep the one people click.",
        "Say who it is for in the first line, so the wrong people scroll past without clicking.",
      ],
    },
  },
} satisfies Record<string, StageDef>;

export const MODELS: Record<ModelId, ModelDef> = {
  leads: {
    id: "leads",
    name: "Services and leads",
    examples: "Plumber, clinic, agency, law firm, B2B",
    event: { one: "enquiry", many: "enquiries" },
    customer: { one: "customer", many: "customers" },
    variantLabel: "Industry",
    variants: INDUSTRIES.map(({ id, name }) => ({ id, name })),
    stages: [
      stage.cpc,
      {
        key: "convert", label: "Clicks that enquire", kind: "rate", scope: "funnel",
        ask: "Out of 100 visitors, how many get in touch?",
        help: "Calls, forms and messages divided by visits.",
        fix: {
          title: "Turn more visitors into enquiries",
          steps: [
            "Put your phone or WhatsApp button at the top of the page, visible without scrolling.",
            "Show a starting price. People leave when they have to ask.",
            "Send each ad to a page about that one service, not your home page.",
            "Put two recent reviews, with names, next to the contact button.",
          ],
        },
      },
      {
        key: "close", label: "Enquiries you win", kind: "rate", scope: "funnel",
        ask: "Out of 100 enquiries, how many become customers?",
        help: "New customers divided by enquiries over the last two or three months.",
        fix: {
          title: "Win more of the enquiries you already get",
          steps: [
            "Time your replies for a week. Aim to answer every enquiry within five minutes in working hours.",
            "Follow up every quote after two days, then again after a week.",
            "Ask the last five people who said no why. Write down their exact words.",
          ],
        },
      },
      {
        key: "price", label: "First job value", kind: "money", scope: "economics",
        ask: "What does a typical new customer pay you for the first job?",
        help: "The middle of the range, not your best job.",
        fix: priceFix("Quote the next ten buyers 10% more and count how many say no."),
      },
      {
        key: "margin", label: "Share you keep", kind: "rate", scope: "economics",
        ask: "How much of each sale is left after direct costs?",
        help: "After materials, stock, delivery and payment fees. Before rent and your own pay.",
        fix: marginFix("Quote travel and materials as separate lines, so a long job cannot eat the profit."),
      },
      {
        key: "repeat", label: "Jobs per customer", kind: "count", scope: "economics",
        ask: "How many jobs does a customer give you in a year?",
        help: "Count referrals they send you as well, if you track them.",
        fix: {
          title: "Get the second job",
          steps: [
            "Book the next visit before you leave the first one.",
            "Message every customer from the past year with one specific, useful offer.",
            "Ask for a referral the day the customer thanks you.",
          ],
        },
      },
    ],
  },
  store: {
    id: "store",
    name: "Online store",
    examples: "Shopify, WooCommerce, Etsy, own site",
    event: { one: "order", many: "orders" },
    customer: { one: "customer", many: "customers" },
    variantLabel: "What you sell",
    variants: INDUSTRIES.filter((i) =>
      ["animals-pets", "apparel-fashion-jewelry", "arts-entertainment", "beauty-personal-care",
        "furniture", "health-fitness", "home-home-improvement", "restaurants-food",
        "shopping-collectibles-gifts", "sports-recreation"].includes(i.id),
    ).map(({ id, name }) => ({ id, name })),
    stages: [
      stage.cpc,
      {
        key: "convert", label: "Visitors who buy", kind: "rate", scope: "funnel",
        ask: "Out of 100 visitors, how many buy?",
        help: "Your shop dashboard calls this conversion rate.",
        fix: {
          title: "Turn more visitors into buyers",
          steps: [
            "Buy something from your own shop on a phone. Remove every step that annoyed you.",
            "Show the full delivery cost and date on the product page.",
            "Put photos of the product in use, and real reviews, above the fold.",
            "Turn on an abandoned-basket email. Klaviyo sees automated emails earn about 18 times more per person than newsletters.",
          ],
        },
      },
      {
        key: "price", label: "Average order", kind: "money", scope: "economics",
        ask: "What does a typical order come to?",
        help: "Revenue divided by orders.",
        fix: priceFix("Raise the price of your best seller by 5% for two weeks and compare the profit, not the orders."),
      },
      {
        key: "margin", label: "Share you keep", kind: "rate", scope: "economics",
        ask: "How much of each sale is left after direct costs?",
        help: "After materials, stock, delivery and payment fees. Before rent and your own pay.",
        fix: marginFix("Set a minimum order for free delivery just above your average order."),
      },
      {
        key: "repeat", label: "Orders per customer", kind: "count", scope: "economics",
        ask: "How many times does a customer order in a year?",
        help: "Orders divided by unique customers over 12 months.",
        fix: {
          title: "Bring buyers back",
          steps: [
            "Email buyers when the product is likely to run out or need replacing.",
            "Put a reason to return inside the parcel: a refill price, or a next-order credit with an end date.",
            "Email your 20 best customers personally and ask what they would buy next.",
          ],
        },
      },
    ],
  },
  saas: {
    id: "saas",
    name: "Software or subscription",
    examples: "SaaS, app, membership, newsletter",
    event: { one: "sign-up", many: "sign-ups" },
    customer: { one: "subscriber", many: "subscribers" },
    variantLabel: "How people start",
    variants: [
      { id: "trial", name: "Free trial, no card" },
      { id: "card", name: "Free trial, card needed" },
      { id: "freemium", name: "Free plan" },
    ],
    stages: [
      stage.cpc,
      {
        key: "convert", label: "Visitors who sign up", kind: "rate", scope: "funnel",
        ask: "Out of 100 visitors, how many sign up?",
        help: "New accounts divided by unique visitors.",
        fix: {
          title: "Get more visitors to sign up",
          steps: [
            "Say what the product does in one sentence a stranger can repeat back to you.",
            "Let people try it before they create an account.",
            "Cut the sign-up form to an email address.",
          ],
        },
      },
      {
        key: "close", label: "Sign-ups who pay", kind: "rate", scope: "funnel",
        ask: "Out of 100 sign-ups, how many end up paying?",
        help: "Within six months of signing up.",
        fix: {
          title: "Get more sign-ups to pay",
          steps: [
            "Find the action that paying users took in week one and others did not. Put it first.",
            "Watch five new users set up without helping them. Fix where they stop.",
            "Email everyone on the day their trial ends and ask what was missing.",
          ],
        },
      },
      {
        key: "price", label: "Price per month", kind: "money", scope: "economics",
        ask: "What does a typical subscriber pay each month?",
        help: "Monthly revenue divided by subscribers.",
        fix: priceFix("Show new visitors a price 20% higher for a month. Leave existing subscribers on what they pay now.", "Put the feature your heaviest users rely on in a higher plan."),
      },
      {
        key: "margin", label: "Share you keep", kind: "rate", scope: "economics",
        ask: "How much of each sale is left after direct costs?",
        help: "After hosting, payment fees and support. Before salaries.",
        fix: {
          title: "Keep more of each payment",
          steps: [
            "List what one customer costs you a month: hosting, paid services, support time. Cut the biggest.",
            "Put a fair-use limit on the feature that costs you most to run.",
            "Move people to yearly billing. One card fee replaces twelve.",
          ],
        },
      },
      {
        key: "repeat", label: "Months they stay", kind: "count", scope: "economics",
        ask: "How many months does a subscriber stay?",
        help: "About 1 divided by monthly churn: 5% churn is 20 months. Keep it under 24 if you are new.",
        fix: {
          title: "Keep subscribers longer",
          steps: [
            "Ask everyone who cancels one question: what were you hoping it would do?",
            "Offer a yearly plan at the moment someone first gets value.",
            "Retry failed cards automatically. Some of your churn is expired cards.",
          ],
        },
      },
    ],
  },
  steam: {
    id: "steam",
    name: "PC game on Steam",
    examples: "Indie or studio, before or after launch",
    event: { one: "wishlist", many: "wishlists" },
    customer: { one: "buyer", many: "buyers" },
    stages: [
      stage.cpc,
      {
        key: "convert", label: "Visits that wishlist", kind: "rate", scope: "funnel",
        ask: "Out of 100 Steam page visits, how many wishlist?",
        help: "In Steamworks: wishlist additions divided by page visits.",
        fix: {
          title: "Make the Steam page earn its visits",
          steps: [
            "Open the trailer on gameplay. No logos, no slow pan.",
            "Make the first four screenshots show four different things you do in the game.",
            "Redraw the small capsule until the genre is obvious at 120 pixels wide.",
            "Rewrite the short description to say what you do, not the backstory.",
          ],
        },
      },
      {
        key: "close", label: "Wishlists that buy", kind: "rate", scope: "funnel",
        ask: "First-month sales as a share of launch wishlists?",
        help: "If you have not launched, leave this on the benchmark.",
        fix: {
          title: "Turn more wishlists into sales",
          steps: [
            "Put a demo out early and watch median playtime. Gold-tier games reach about 38 minutes.",
            "Release with a live wishlist: Steam emails everyone on it that day, with or without a discount. Later sales only trigger an email at 20% off or more.",
            "Fix the top three complaints from demo players before launch. Over-performing games had a median score of 91%, under-performing ones 67%.",
          ],
        },
      },
      {
        key: "price", label: "Launch price", kind: "money", scope: "economics",
        ask: "What will the game cost?",
        help: "The full price, before discounts.",
        fix: {
          title: "Raise what a copy is worth",
          steps: [
            "Compare your price with ten games of the same length and genre. Most first games are priced too low.",
            "Sell a supporter edition with the soundtrack or an art book.",
            "Set the price before launch. Raising it later annoys everyone who waited.",
          ],
        },
      },
      {
        key: "margin", label: "Share you keep", kind: "rate", scope: "economics",
        ask: "How much of the price reaches you?",
        help: "After Steam's 30%, refunds, sales tax, discounts and cheaper regions. Often about half.",
        fix: {
          title: "Keep more of each copy",
          steps: [
            "Launch at 10 to 15% off. Deeper cuts train people to wait.",
            "Check your regional prices against Valve's suggested ones.",
            "Read refund notes weekly. Crashes and black screens are the cheapest to fix.",
          ],
        },
      },
    ],
  },
  mobile: {
    id: "mobile",
    name: "Mobile game or app",
    examples: "Free to play, ads, in-app purchases",
    event: { one: "install", many: "installs" },
    customer: { one: "install", many: "installs" },
    variantLabel: "Genre and platform",
    variants: [
      { id: "hyper-android", name: "Hypercasual, Android" },
      { id: "hyper-ios", name: "Hypercasual, iOS" },
      { id: "puzzle-android", name: "Casual puzzle, Android" },
      { id: "puzzle-ios", name: "Casual puzzle, iOS" },
      { id: "match3-android", name: "Match-3, Android" },
      { id: "match3-ios", name: "Match-3, iOS" },
      { id: "rpg-android", name: "Midcore RPG, Android" },
      { id: "rpg-ios", name: "Midcore RPG, iOS" },
      { id: "strategy-android", name: "Strategy, Android" },
      { id: "strategy-ios", name: "Strategy, iOS" },
    ],
    stages: [
      {
        key: "cpi", label: "Cost of an install", kind: "money", scope: "traffic",
        ask: "What do you pay for an install now?",
        help: "Ad spend divided by installs.",
        fix: {
          title: "Pay less for each install",
          steps: [
            "Test new video openings every week. The first two seconds decide the price.",
            "Show real gameplay. Fake ads bring installs that leave the same day.",
            "Test the store icon and first screenshot, which every ad click passes through.",
          ],
        },
      },
      {
        key: "d1", label: "Back the next day", kind: "rate", scope: "funnel",
        ask: "Out of 100 installs, how many play again the next day?",
        help: "Day 1 retention.",
        fix: {
          title: "Get players back on day one",
          steps: [
            "Get the player to a win within 60 seconds of opening the game.",
            "Move any sign-up, consent or shop screen to after the first session.",
            "End the first session on something unfinished that is ready tomorrow.",
          ],
        },
      },
      {
        key: "d7", label: "Back after a week", kind: "rate", scope: "funnel",
        ask: "Out of 100 installs, how many play on day 7?",
        help: "Day 7 retention.",
        fix: {
          title: "Give players a reason to stay the week",
          steps: [
            "Find the level where most players quit. Make it easier today.",
            "Unlock one new mechanic between days three and five.",
            "Add a goal that takes about a week and shows its progress.",
          ],
        },
      },
      {
        key: "d30", label: "Back after a month", kind: "rate", scope: "funnel",
        ask: "Out of 100 installs, how many play on day 30?",
        help: "Day 30 retention.",
        fix: {
          title: "Keep your best players for a month",
          steps: [
            "Run one limited-time event each week and compare return rates.",
            "Give long-term players something to show others: a rank, a collection, a base.",
            "Survey players who reached day 30. Build more of what they name.",
          ],
        },
      },
      {
        key: "arpdau", label: "Earned per player per day", kind: "money", scope: "economics",
        ask: "What do you earn per active player per day?",
        help: "Ads plus purchases, divided by daily active players.",
        fix: {
          title: "Earn more from each day played",
          steps: [
            "Add one rewarded video at the moment players most want help.",
            "Offer a small starter pack once, after the first real win.",
            "Bring in more ad networks through mediation so they bid against each other.",
          ],
        },
      },
      {
        key: "margin", label: "Share you keep", kind: "rate", scope: "economics",
        ask: "How much reaches you after store fees?",
        help: "Stores take 15 to 30% of purchases. They take nothing from ad revenue.",
        fix: {
          title: "Keep more of what players spend",
          steps: [
            "Enrol in the small-business fee tier on both stores if you qualify.",
            "Look at a web shop for your biggest spenders, where store rules allow it.",
            "Move the mix towards rewarded ads, which carry no store fee.",
          ],
        },
      },
    ],
  },
};

export const MODEL_LIST = Object.values(MODELS);

const spread = (mid: number, lowX: number, highX: number) => ({
  low: mid * lowX, mid, high: mid * highX,
});

export const SPREAD_NOTE =
  "Reports publish one average. Single campaigns vary a lot, so we widen it into a range.";

/** Starting ranges for everything that does not depend on the channel. Money is in USD. */
export function businessPrior(model: ModelId, key: StageKey, variant?: string): Prior {
  switch (model) {
    case "leads":
      if (key === "convert") return { ...spread(0.0813, 0.45, 1.9), good: 0.13, source: "wordstream-google-2026", note: SPREAD_NOTE };
      if (key === "close") return { low: 0.08, mid: 0.17, high: 0.4, good: 0.3, source: "focus-digital-2026" };
      if (key === "price") return { low: 150, mid: 400, high: 1200, good: 480, source: "estimate" };
      if (key === "margin") return { low: 0.25, mid: 0.45, high: 0.7, good: 0.55, source: "estimate" };
      if (key === "repeat") return { low: 1, mid: 1.3, high: 3, good: 1.8, source: "estimate" };
      break;
    case "store":
      if (key === "convert") return { low: 0.007, mid: 0.017, high: 0.032, good: 0.0272, source: "store-cvr-2026" };
      if (key === "price") return { low: 25, mid: 60, high: 140, good: 72, source: "estimate" };
      if (key === "margin") return { low: 0.25, mid: 0.45, high: 0.7, good: 0.55, source: "estimate" };
      if (key === "repeat") return { low: 1, mid: 1.3, high: 2.5, good: 1.7, source: "estimate" };
      break;
    case "saas":
      if (key === "convert") {
        const mid = variant === "freemium" ? 0.09 : variant === "card" ? 0.035 : 0.045;
        return { ...spread(mid, 0.35, 1.7), good: mid * 1.5, source: "chartmogul-2026", note: "The report covers all visitors. Ad visitors sign up less, so the low end is stretched." };
      }
      if (key === "close") {
        if (variant === "card") return { low: 0.15, mid: 0.3, high: 0.5, good: 0.5, source: "chartmogul-2026" };
        if (variant === "freemium") return { low: 0.015, mid: 0.04, high: 0.1, good: 0.08, source: "chartmogul-2026" };
        return { low: 0.02, mid: 0.05, high: 0.15, good: 0.1, source: "chartmogul-2026" };
      }
      if (key === "price") return { low: 12, mid: 35, high: 120, good: 42, source: "estimate" };
      if (key === "margin") return { low: 0.65, mid: 0.8, high: 0.9, good: 0.85, source: "estimate" };
      if (key === "repeat") return { low: 5, mid: 12, high: 24, good: 18, source: "estimate" };
      break;
    case "steam":
      if (key === "convert") return { low: 0.03, mid: 0.065, high: 0.13, good: 0.12, source: "steam-page" };
      if (key === "close") return { low: 0.05, mid: 0.15, high: 0.4, good: 0.27, source: "gdco-2025", note: "Median 0.15 in week one for games with 25,000+ wishlists, 0.10 above $10. Good is the 0.27 first-month median of games that sold 500+ copies." };
      if (key === "price") return { low: 6, mid: 12, high: 20, good: 14.4, source: "estimate" };
      if (key === "margin") return { low: 0.38, mid: 0.5, high: 0.6, good: 0.55, source: "estimate", note: "Steam's standard share is 30%. The rest is refunds, tax, discounts and regional prices." };
      break;
    case "mobile":
      if (key === "d1") return { low: 0.12, mid: 0.22, high: 0.4, good: 0.3, source: "gameanalytics-2026" };
      if (key === "d7") return { low: 0.015, mid: 0.039, high: 0.115, good: 0.065, source: "gameanalytics-2026" };
      if (key === "d30") return { low: 0.002, mid: 0.0074, high: 0.045, good: 0.017, source: "gameanalytics-2026", note: "Median, top quarter and top 1% are published. The high end sits between them." };
      if (key === "arpdau") return { low: 0.02, mid: 0.07, high: 0.25, good: 0.1, source: "estimate" };
      if (key === "margin") return { low: 0.7, mid: 0.8, high: 0.92, good: 0.85, source: "estimate" };
      break;
  }
  return { low: 1, mid: 1, high: 1, good: 1, source: "estimate" };
}

export type FunnelPrior = Partial<Record<StageKey, Prior>>;

/** CPI ranges from Admiral Media, USD: [best quarter, median]. */
const CPI: Record<string, [number, number]> = {
  "hyper-android": [0.25, 0.8], "hyper-ios": [0.5, 1.5],
  "puzzle-android": [0.8, 2], "puzzle-ios": [1.5, 3.5],
  "match3-android": [1, 2.5], "match3-ios": [2, 5],
  "rpg-android": [2.5, 6], "rpg-ios": [4, 12],
  "strategy-android": [2, 5], "strategy-ios": [3.5, 10],
};

export function cpiPrior(variant?: string): Prior {
  const [best, typical] = CPI[variant ?? ""] ?? CPI["puzzle-android"];
  return { low: best * 0.8, mid: typical, high: typical * 2.2, good: best, source: "admiral-2025" };
}

/**
 * Published click cost ÷ published conversion rate does not equal the published cost per
 * lead (averages do not multiply). Cost per lead is what decides profit, so we anchor on it
 * and back out the conversion rate that makes the chain agree.
 */
export function googlePrior(variant?: string): FunnelPrior {
  const g = industryById(variant)?.google ?? GOOGLE_ALL;
  const cvr = g.cpc / g.cpl;
  return {
    cpc: { ...spread(g.cpc, 0.55, 1.8), good: g.cpc * 0.7, source: "wordstream-google-2026", note: SPREAD_NOTE },
    convert: { ...spread(cvr, 0.45, 1.9), good: cvr * 1.6, source: "wordstream-google-2026", note: "Worked back from the reported cost per lead, which is stricter than the headline conversion rate in most industries." },
  };
}

export function metaLeadsPrior(variant?: string): FunnelPrior {
  const industry = industryById(variant);
  const own = industry?.metaLeads;
  if (own || !industry) {
    const m = own ?? META_LEADS_ALL;
    const cvr = m.cpc / m.cpl;
    return {
      cpc: { ...spread(m.cpc, 0.55, 1.8), good: m.cpc * 0.7, source: "wordstream-meta-2026", note: SPREAD_NOTE },
      convert: { ...spread(cvr, 0.4, 1.9), good: cvr * 1.6, source: "wordstream-meta-2026", note: "Worked back from the reported cost per lead." },
    };
  }
  // A lawyer's enquiry is dear on Google and will be dear here too, so scale the average the same way.
  const cpl = META_LEADS_ALL.cpl * (industry.google.cpl / GOOGLE_ALL.cpl);
  const cvr = Math.min(0.5, META_LEADS_ALL.cpc / cpl);
  return {
    cpc: { ...spread(META_LEADS_ALL.cpc, 0.45, 2.2), good: META_LEADS_ALL.cpc * 0.7, source: "wordstream-meta-2026", borrowed: true, note: "The report had too few campaigns in your industry. This is the average of all industries." },
    convert: { ...spread(cvr, 0.33, 2.2), good: Math.min(0.6, cvr * 1.6), source: "wordstream-meta-2026", borrowed: true, note: "No figure for your industry. This is the average of all industries, adjusted by how dear an enquiry is in yours on Google." },
  };
}

/**
 * Meta reports two click prices. Traffic campaigns are cheap ($0.60) because they find people who
 * click. Campaigns that hunt for an action cost about three times more ($1.80). A test should pay
 * for actions, so the dearer price is the typical case and the cheap one is the best case.
 */
export function metaActionCpc(variant?: string): Prior {
  const i = industryById(variant);
  const mid = i?.metaLeads?.cpc ?? META_LEADS_ALL.cpc;
  const low = Math.min(i?.metaTrafficCpc ?? META_TRAFFIC_ALL.cpc, mid * 0.6);
  return { low, mid, high: mid * 1.9, good: mid * 0.65, source: "wordstream-meta-2026", note: "Click price for campaigns that aim for an action. Traffic campaigns look cheaper, but fewer of those people buy." };
}

/** Shops: the ad reports count any tracked action, not only orders, so orders use store figures. */
export const searchOrderRate: Prior = {
  low: 0.01, mid: 0.0272, high: 0.05, good: 0.04, source: "store-cvr-2026",
  note: "People searching are closer to buying, so this leans on the highest of the three published figures.",
};
