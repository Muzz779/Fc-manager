/** Every number the engine starts from points at one of these. Shown in full on /benchmarks. */
export type Confidence = "official" | "measured" | "survey" | "vendor" | "estimate";

export interface Source {
  id: string;
  title: string;
  publisher: string;
  url?: string;
  period: string;
  sample: string;
  confidence: Confidence;
  caveat: string;
}

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  official: "The platform's own rules",
  measured: "Measured from real campaigns or games",
  survey: "Survey, self-reported",
  vendor: "Vendor figure, method unclear",
  estimate: "Our estimate, no public source we trust",
};

const list: Source[] = [
  {
    id: "wordstream-google-2026",
    title: "Google Ads Benchmarks 2026",
    publisher: "WordStream by LocaliQ",
    url: "https://www.wordstream.com/blog/google-ads-benchmarks-2026",
    period: "Apr 2025 to Mar 2026",
    sample: "13,000+ US search campaigns",
    confidence: "measured",
    caveat:
      "US campaigns run by paying agency clients. Clicks are often cheaper outside the US, and a first campaign usually does worse than these.",
  },
  {
    id: "wordstream-meta-2026",
    title: "Facebook Ads Benchmarks 2026",
    publisher: "WordStream by LocaliQ",
    url: "https://www.wordstream.com/blog/facebook-ads-benchmarks-2026",
    period: "Apr 2025 to Jun 2026",
    sample: "1,892 US campaigns, medians",
    confidence: "measured",
    caveat:
      "Lead figures count forms filled in, not customers. Traffic clicks are cheap because many people who click are not ready to buy.",
  },
  {
    id: "chartmogul-2026",
    title: "The SaaS Conversion Report",
    publisher: "ChartMogul, ProductLed and Growth Unhinged",
    url: "https://chartmogul.com/reports/saas-conversion-report/",
    period: "Jan 2026",
    sample: "200 software products",
    confidence: "survey",
    caveat:
      "Self-reported, and covers all visitors. People arriving from ads usually sign up less often than people who searched for you by name.",
  },
  {
    id: "store-cvr-2026",
    title: "Store conversion rate, three published figures",
    publisher: "Salesforce via Statista (1.4%), IRP Commerce via Yottaa (1.7%), Dynamic Yield (2.72%)",
    url: "https://www.yottaa.com/conversion-rate-and-site-speed/",
    period: "Q1 to Sep 2026",
    sample: "Three separate retail datasets",
    confidence: "vendor",
    caveat:
      "The three disagree by a factor of two because they cover different shops. We use all three to set the range.",
  },
  {
    id: "gdco-2025",
    title: "The State of Steam Wishlist Conversions",
    publisher: "GameDiscoverCo, summarised by GameDev Reports",
    url: "https://gamedevreports.substack.com/p/gamediscoverco-the-state-of-steam",
    period: "Sep 2024 to Sep 2025",
    sample: "Steam launches with over 25,000 wishlists",
    confidence: "measured",
    caveat:
      "First-week sales divided by wishlists, including buyers who never wishlisted. Results vary tenfold between games.",
  },
  {
    id: "gdco-2024",
    title: "Conversion of wishlists into first-month sales",
    publisher: "GameDiscoverCo, summarised by GameDev Reports",
    url: "https://gamedevreports.substack.com/p/gamediscoverco-conversion-benchmarks",
    period: "Sep 2023 to early 2024",
    sample: "700 Steam games with 5,000+ wishlists and 500+ sales",
    confidence: "measured",
    caveat: "Games that sold fewer than 500 copies were left out, so the median flatters.",
  },
  {
    id: "htmag",
    title: "Steam benchmarks by revenue tier",
    publisher: "How To Market A Game (Chris Zukowski)",
    url: "https://howtomarketagame.com/benchmarks/",
    period: "Studies from 2020 to Sep 2026",
    sample: "Developer surveys, size varies by study",
    confidence: "survey",
    caveat: "Developers chose to take part, so struggling games are probably under-represented.",
  },
  {
    id: "steam-page",
    title: "Steam page visit-to-wishlist rate",
    publisher: "Steam Page Analyzer blog",
    url: "https://www.steampageanalyzer.com/blog/steam-store-page-conversion-benchmarks",
    period: "2026",
    sample: "Not stated",
    confidence: "vendor",
    caveat:
      "Quoted median is 8 to 12%. Valve publishes nothing here, and the authors expect the true median to be lower, so we start below it.",
  },
  {
    id: "steamworks",
    title: "Upcoming Steam events",
    publisher: "Valve, Steamworks documentation",
    url: "https://partner.steamgames.com/doc/marketing/upcoming_events",
    period: "Checked 26 Dec 2026",
    sample: "Official dates",
    confidence: "official",
    caveat: "Valve can move dates. Check the page before you commit a launch to one.",
  },
  {
    id: "steam-wishlist",
    title: "Wishlists and the emails they trigger",
    publisher: "Valve, Steamworks documentation",
    url: "https://partner.steamgames.com/doc/marketing/wishlist",
    period: "Checked 26 Dec 2026",
    sample: "Official rules",
    confidence: "official",
    caveat: "Release emails need no discount. Sale emails need 20% off or more, and nobody is emailed about the same game twice in two weeks.",
  },
  {
    id: "gameanalytics-2026",
    title: "Mobile and PC Game Benchmarks 2026",
    publisher: "GameAnalytics, summarised by GameDev Reports",
    url: "https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game",
    period: "2025",
    sample: "16,262 mobile games with 1,000+ monthly players",
    confidence: "measured",
    caveat: "All genres pooled. Hypercasual and midcore games behave very differently.",
  },
  {
    id: "admiral-2025",
    title: "Mobile Game Marketing Benchmarks 2025",
    publisher: "Admiral Media",
    url: "https://admiral.media/mobile-game-marketing-benchmarks/",
    period: "2025",
    sample: "200+ game campaigns at one agency",
    confidence: "vendor",
    caveat:
      "The published range runs from the best quarter of campaigns to the median, so we treat its top end as typical.",
  },
  {
    id: "klaviyo-2026",
    title: "Email Marketing Benchmarks 2026",
    publisher: "Klaviyo",
    url: "https://www.klaviyo.com/products/email-marketing/benchmarks",
    period: "2026",
    sample: "183,000+ customers",
    confidence: "measured",
    caveat: "Mostly online shops that already use Klaviyo.",
  },
  {
    id: "focus-digital-2026",
    title: "Average close rate by lead source",
    publisher: "Focus Digital",
    url: "https://focus-digital.co/average-close-rate-by-lead-source/",
    period: "2026",
    sample: "Not clearly stated",
    confidence: "vendor",
    caveat:
      "Published close rates run from 3% to 45% depending on what counts as a lead. Your own number beats any of them.",
  },
  {
    id: "constant-contact-2025",
    title: "Small business marketing frustrations",
    publisher: "Constant Contact, via MarketingProfs",
    url: "https://www.marketingprofs.com/charts/2025/53746/small-business-frustrations-with-marketing-study-constant-contact",
    period: "2025",
    sample: "Small business decision-makers",
    confidence: "survey",
    caveat: "Used for the reason this product exists, not in any calculation.",
  },
  {
    id: "estimate",
    title: "Our starting guess",
    publisher: "Thresh",
    period: "Dec 2026",
    sample: "None",
    confidence: "estimate",
    caveat:
      "We found no public figure we would stake your money on. The range is deliberately wide, and your first bet replaces it.",
  },
  {
    id: "you",
    title: "Your own number",
    publisher: "You",
    period: "Now",
    sample: "Your business",
    confidence: "measured",
    caveat: "Always preferred over any benchmark.",
  },
];

export const SOURCES: Record<string, Source> = Object.fromEntries(list.map((s) => [s.id, s]));
export const SOURCE_LIST = list.filter((s) => s.id !== "you");
