import type { ModelId } from "./models";

export interface LaunchTask {
  id: string;
  /** Weeks relative to launch day. Negative is before. */
  week: number;
  title: string;
  why: string;
  source?: string;
}

const T = (id: string, week: number, title: string, why: string, source?: string): LaunchTask => ({ id, week, title, why, source });

/** Dated by Valve, so it is placed by calendar and not by weeks. See schedule. */
const NEXT_FEST_TASK = "st-next";
/** Weeks before Next Fest that these must be finished, whatever the release date. */
const BEFORE_FEST: Record<string, number> = { "st-page": 14, "st-list": 12, "st-creators": 8, "st-demo": 6, "st-keys": 4 };

export const LAUNCH: Record<ModelId, { event: string; tasks: LaunchTask[] }> = {
  steam: {
    event: "Release day",
    tasks: [
      T("st-page", -30, "Put the Steam page up with a gameplay trailer", "Wishlists only start once the page exists. Games that beat expectations were on Steam about 214 days before release. Those that fell short, 411.", "gdco-2025"),
      T("st-list", -28, "Start an email list and a small Discord", "You own the list. Steam owns the wishlists."),
      T("st-creators", -24, "List 100 creators who play your genre", "Look at who covered similar games in the last 60 days, not who is famous."),
      T("st-demo", -20, "Release a demo and watch median playtime", "Around 18 minutes is typical of silver-tier games, 38 of gold-tier. Under 7 means the start needs work, not marketing.", "htmag"),
      T("st-keys", -18, "Send the demo to those creators", "A playable demo gets more replies than a trailer."),
      T("st-fest", -16, "Enter the themed Steam festivals that fit your genre", "Smaller than Next Fest, and the visitors already like your kind of game.", "steamworks"),
      T("st-next", -8, "Take part in Next Fest", "You get one. Go in with your best demo and wishlists already rising.", "htmag"),
      T("st-count", -4, "Count your wishlists and decide whether to hold the date", "Silver-tier games launched with about 8,000, gold-tier with about 50,000. Well short? Moving is cheaper than launching quietly.", "htmag"),
      T("st-review", -3, "Send the store page and build to Valve for review", "Leave time for them to reject something."),
      T("st-brief", -2, "Send creators the full game under embargo", "Two weeks lets them schedule a video for release day."),
      T("st-launch", 0, "Release, and be there all day", "Steam emails everyone who wishlisted when the game comes out, discount or not. A 10 to 15% launch discount is common, and gives people who are unsure a reason to buy now.", "steam-wishlist"),
      T("st-reviews", 0, "Ask demo players to leave a review", "Reviews in the first days shape how many people Steam shows you to."),
      T("st-patch", 1, "Ship a patch for the three loudest complaints", "Reply to those reviews saying it is fixed. Some will change their score."),
      T("st-update", 6, "Release a real update and send it to creators again", "It is a second reason for everyone who skipped you to look. If you run a sale with it, go to 20% or more: below that, Steam does not email people who wishlisted.", "steam-wishlist"),
    ],
  },
  mobile: {
    event: "Worldwide launch",
    tasks: [
      T("mo-fake", -20, "Test three themes as video ads before you build more", "Compare the cost of a click for each. Cheap interest now predicts cheap installs later."),
      T("mo-events", -16, "Measure day 1, 7 and 30 retention in the game", "You cannot decide anything without these three."),
      T("mo-soft", -14, "Soft launch in one or two smaller countries", "Pick places that play like your main market."),
      T("mo-d1", -11, "Get day 1 retention to 30% before anything else", "That is the top quarter of mobile games. The median is about 22%.", "gameanalytics-2026"),
      T("mo-money", -8, "Switch on ads and purchases, and measure earnings per player", "It changes retention too, so do it well before launch."),
      T("mo-aso", -5, "Test two icons and two first screenshots", "Every ad click passes through this page."),
      T("mo-creative", -4, "Make ten video ads from real play", "Expect one or two to work."),
      T("mo-stores", -3, "Pitch Apple and Google for a feature", "Both take submissions. Send yours at least three weeks ahead."),
      T("mo-launch", 0, "Open worldwide and spend only where installs pay back", "Raise spend about 20% at a time and watch the cost of an install."),
      T("mo-review", 1, "Ask for ratings right after a win", "Never after a loss or on the first session."),
      T("mo-live", 4, "Run the first weekly event", "Compare the return rate with a week that had no event."),
    ],
  },
  saas: {
    event: "Launch day",
    tasks: [
      T("sa-talk", -12, "Talk to 15 people who have the problem", "Write down the words they use. Those words are your headlines."),
      T("sa-page", -10, "Put up a one-page site with a waiting list", "Say what it does, who it is for and what it costs."),
      T("sa-list", -9, "Invite 40 people by name", "If nobody you pick yourself wants it, ads will not fix that."),
      T("sa-beta", -7, "Let ten of them in and watch them use it", "Sit on your hands. Fix where they stop."),
      T("sa-aha", -5, "Find the moment it clicks and move it into the first session", "Median free-to-paid is 8%, but products bunch well above or below it. This is much of the reason.", "chartmogul-2026"),
      T("sa-price", -4, "Charge five of them", "A polite yes and a payment are different answers."),
      T("sa-proof", -3, "Collect three results with names and numbers", "Ask permission in writing."),
      T("sa-prep", -1, "Prepare launch posts, a demo video and replies to objections", "You will not have time on the day."),
      T("sa-launch", 0, "Launch in the two places your buyers already read", "Be there all day to answer."),
      T("sa-email", 0, "Email the waiting list with a founder's price and an end date", "Only offer a deadline you will keep."),
      T("sa-follow", 1, "Ask every sign-up who went quiet what stopped them", "Ten replies will tell you what to build next."),
      T("sa-first-bet", 2, "Start your first paid bet", "Now you know what a sign-up is worth."),
    ],
  },
  store: {
    event: "Opening day or big sale",
    tasks: [
      T("so-margin", -8, "Work out what you keep on each product", "Never advertise the thin ones."),
      T("so-stock", -7, "Order stock for the best case you could survive", "Then plan what to say if it runs out."),
      T("so-photos", -6, "Photograph the product being used", "On a phone, in daylight, by a person."),
      T("so-flows", -5, "Set up welcome and abandoned-basket emails", "Automated emails were 5% of sends and 41% of email revenue.", "klaviyo-2026"),
      T("so-samples", -5, "Send samples to 20 small creators", "Post is slow and so are they. Allow five weeks."),
      T("so-list", -4, "Open an early-access list", "Give them the first day to themselves."),
      T("so-phone", -2, "Buy from your own shop on a phone", "Fix everything that annoyed you."),
      T("so-ads", -2, "Start a small ad bet", "You want the learning done before the big day."),
      T("so-early", -1, "Open to the early list", "They find the problems, and leave the first reviews."),
      T("so-launch", 0, "Open to everyone", "Answer messages within the hour all day."),
      T("so-reviews", 2, "Ask buyers for a photo and a review", "Once it has arrived and been used."),
      T("so-again", 4, "Email buyers a reason to come back", "The second order is the profitable one."),
    ],
  },
  leads: {
    event: "Opening, or start of busy season",
    tasks: [
      T("le-profile", -6, "Complete your Google Business Profile", "Verification can take a while, so start here."),
      T("le-track", -5, "Set up a way to count calls and messages", "Even a notebook by the phone. Ask everyone how they found you."),
      T("le-page", -5, "Make one page for each service you want more of", "With a starting price, photos and a contact button at the top."),
      T("le-reviews", -4, "Ask your last ten customers for a review", "Send the direct link. Ask all of them, not only the happy ones."),
      T("le-reply", -3, "Write quick replies for your five most common questions", "Replying in five minutes beats replying perfectly tomorrow."),
      T("le-partner", -3, "Agree a swap with one neighbouring business", "Start by sending them a customer."),
      T("le-past", -2, "Message every past customer with one useful offer", "They already trust you."),
      T("le-ads", -1, "Start one search ad bet for your best service", "One service, one area, one page."),
      T("le-launch", 0, "Open the doors", "Keep an hour a day free for enquiries."),
      T("le-follow", 1, "Follow up every quote that went quiet", "Once now, once in a week."),
      T("le-refer", 3, "Ask each happy customer who else needs this", "On the day they thank you."),
      T("le-judge", 4, "Read the verdict on your ad bet and decide", "Scale it, stop it or change one thing."),
    ],
  },
};

export interface FixedEvent {
  id: string;
  name: string;
  start: string;
  end: string;
  note: string;
}

/** From Valve's documentation, checked 26 Dec 2026. */
export const STEAM_EVENTS: FixedEvent[] = [
  { id: "winter-26", name: "Steam Winter Sale", start: "2026-12-17", end: "2027-01-04", note: "Avoid releasing inside a big sale." },
  { id: "spring-27", name: "Steam Spring Sale", start: "2027-03-18", end: "2027-03-25", note: "Your game must be out 30 days before to join." },
  { id: "fest-reg-27", name: "Next Fest registration closes", start: "2027-04-25", end: "2027-04-25", note: "11:59pm Pacific, for the June edition." },
  { id: "demo-due-27", name: "Next Fest demo and store page due for review", start: "2027-05-10", end: "2027-05-10", note: "Meet this and creators can play it in the press preview from 3 June." },
  { id: "next-27", name: "Steam Next Fest", start: "2027-06-14", end: "2027-06-21", note: "The first of 2027, as February's was cancelled. The next is planned for October 2027, without dates yet." },
  { id: "summer-27", name: "Steam Summer Sale", start: "2027-06-24", end: "2027-07-08", note: "Avoid releasing inside a big sale." },
];

export function addDays(isoDate: string, days: number): string {
  const t = new Date(`${isoDate}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);

const NEXT_FESTS = STEAM_EVENTS.filter((e) => e.id.startsWith("next-"));
/** Longer than this between Next Fest and release, and the wishlists have gone cold. */
const FEST_REACH_DAYS = 200;

/** The last Next Fest with published dates that ends before the release. Unreleased games only. */
export function nextFestFor(launch: string): FixedEvent | null {
  const fest = NEXT_FESTS.filter((e) => e.end < launch).at(-1);
  return fest && daysBetween(fest.end, launch) < FEST_REACH_DAYS ? fest : null;
}

export interface DatedTask { task: LaunchTask; date: string }

/**
 * Every task with its due date. Next Fest happens on Valve's dates, not a number of weeks before a
 * release, so the work that has to be ready for it moves with it. When no published edition fits,
 * the Next Fest task has no date and is left out: the screen says why.
 */
export function schedule(model: ModelId, launch: string): DatedTask[] {
  const fest = model === "steam" ? nextFestFor(launch) : null;
  return LAUNCH[model].tasks.flatMap((task) => {
    if (task.id === NEXT_FEST_TASK) return fest ? [{ task, date: fest.start }] : [];
    const usual = addDays(launch, task.week * 7);
    const lead = BEFORE_FEST[task.id];
    const needed = fest && lead ? addDays(fest.start, -lead * 7) : usual;
    return [{ task, date: needed < usual ? needed : usual }];
  }).sort((x, y) => x.date.localeCompare(y.date) || x.task.week - y.task.week);
}

/** What is still worth doing. Once it is out, the work before release is history, and so is anything a month late. */
export function openTasks(model: ModelId, launch: string, done: string[], day: string): DatedTask[] {
  const out = launch < day;
  return schedule(model, launch).filter(({ task, date }) => !done.includes(task.id) && !(out && (date < launch || daysBetween(date, day) > 30)));
}

/** Why there is no Next Fest on the plan, in words for the owner. */
export function missedFest(launch: string): string | null {
  if (nextFestFor(launch)) return null;
  const first = NEXT_FESTS[0];
  return launch <= first.end
    ? `Next Fest is not on this plan. It is for games that are not out yet, and the next one runs ${words(first.start)} to ${words(first.end)}, which is too late for your release.`
    : "Next Fest is not on this plan, because Valve has not published an edition close enough to this date. The next one after June 2027 is planned for October 2027. Watch Steamworks for dates, and have a demo ready six weeks before.";
}
const words = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`);
/** Lines over 75 bytes must be folded, without splitting a character. */
function fold(line: string): string {
  const out: string[] = [];
  let part = "";
  let bytes = 0;
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length;
    if (bytes + size > 73) { out.push(part); part = ""; bytes = 0; }
    part += ch;
    bytes += size;
  }
  out.push(part);
  return out.join("\r\n ");
}

/** `owner` keeps two businesses from overwriting each other in one calendar. */
export function toIcs(name: string, owner: string, items: { id: string; date: string; title: string; notes: string }[], stamp: Date): string {
  const now = stamp.toISOString().replace(/[-:]|\.\d{3}/g, "");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Thresh//Launch plan//EN", `X-WR-CALNAME:${icsText(name)}`,
    ...items.flatMap((i) => [
      "BEGIN:VEVENT", `UID:${owner}-${i.id}@thresh`, `DTSTAMP:${now}`,
      `DTSTART;VALUE=DATE:${i.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${addDays(i.date, 1).replace(/-/g, "")}`,
      `SUMMARY:${icsText(i.title)}`, `DESCRIPTION:${icsText(i.notes)}`, "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}
