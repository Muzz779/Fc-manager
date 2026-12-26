/** Reads the daily exports that Google Ads, Meta Ads and most ad tools produce. */
export interface CsvRow {
  date: string;
  cost: number;
  clicks: number;
  conversions: number;
}
export interface CsvResult {
  rows: CsvRow[];
  skipped: number;
  columns: { date: string; cost: string; clicks?: string; conversions?: string };
  /** True when 03/04 could be March or April, and nothing in the file settles it. */
  ambiguousDates: boolean;
  /** True when 1.250 could be 1,250 or one and a quarter, and nothing in the file settles it. */
  ambiguousNumbers: string | null;
  /** Why the results column was left out: the file says it counts something lighter, or it matches the clicks on every day. */
  notResults: "labelled" | "same-as-clicks" | null;
  /** The currency the file names, if it does. */
  currency?: string;
}
export type CsvError = "empty" | "no-header" | "no-rows" | "not-daily";

export function splitCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const sample = body.slice(0, 5000);
  const count = (ch: string) => sample.split(ch).length;
  const sep = count("\t") > count(",") && count("\t") > count(";") ? "\t" : count(";") > count(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"' && body[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n") { row.push(cell.trim()); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows.filter((r) => r.some(Boolean));
}

type Mark = "," | ".";
/** Handles 1,234.56 and 1.234,56 and R 1 234,56. Say which mark the file uses for decimals if it is known. */
export function parseNumber(raw: string, decimal?: Mark): number {
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return 0;
  const mark = decimal ?? markOf(s) ?? (/^-?0[.,]/.test(s) || !AMBIGUOUS.test(s) ? (s.includes(",") ? "," : ".") : s.includes(",") ? "." : ",");
  s = mark === "," ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}
/** 1.250 or 1,250: a thousand and something, or one and a quarter. */
const AMBIGUOUS = /^-?[1-9]\d{0,2}[.,]\d{3}$/;
/** The decimal mark, when a number can only be read one way. */
function markOf(s: string): Mark | undefined {
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma < 0 && dot < 0) return undefined;
  if (comma > -1 && dot > -1) return comma > dot ? "," : ".";
  const mark: Mark = comma > -1 ? "," : ".";
  const other: Mark = mark === "," ? "." : ",";
  const parts = s.split(mark);
  // Two or more groups of three can only be thousands.
  if (parts.length > 2) return other;
  return parts[1].length === 3 ? undefined : mark;
}

const iso = (y: number, m: number, d: number): string | null => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
    ? t.toISOString().slice(0, 10)
    : null;
};
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function parseDate(raw: string, dayFirst: boolean): string | null {
  const s = raw.trim().toLowerCase();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return dayFirst ? iso(y, +m[2], +m[1]) : iso(y, +m[1], +m[2]);
  }
  const name = s.match(/[a-z]{3,}/g)?.map((w) => MONTHS.indexOf(w.slice(0, 3))).find((i) => i >= 0);
  const nums = s.match(/\d+/g)?.map(Number) ?? [];
  const y = nums.find((n) => n > 1999);
  const d = nums.find((n) => n > 0 && n <= 31);
  if (name !== undefined && y && d) return iso(y, name + 1, d);
  return null;
}

/** Meta's name for the first day a row covers. */
const STARTS = /^(reporting starts|berichtsbeginn|inicio del informe|debut des rapports|inicio dos relatorios)$/i;
/** Accents are stripped before matching, so "Coût" reads as "cout". */
const HEADERS = {
  date: [/^(day|date|tag|datum|fecha|jour|dia)$/i, STARTS, /^start date\b/i, /^date\b/i, /\bday\b/i],
  ends: [/^(reporting ends|berichtsende|fin del informe|fin des rapports|(fim|termino|encerramento) dos relatorios)$/i],
  cost: [/^(cost|spend|amount spent|total spent|total cost)\b/i, /amount spent|spend|^cost$/i, /^(kosten|coste|costo|cout|custo|ausgegebener betrag|importe gastado|montant depense|valor (usado|gasto))\b/i],
  clicks: [/^link clicks$/i, /^clicks\b/i, /clicks/i, /^link-?klicks$/i, /^(klicks|clics|cliques)\b/i],
  conversions: [/^(conversions|results|purchases|leads|installs|wishlists|website purchases)$/i, /^(conversions|results|purchases|leads|installs|wishlists)\b/i, /^(conversionen|conversiones|conversoes|ergebnisse|resultados|resultats)\b/i],
  /** Meta calls whatever a campaign was set up to get a "result", which can be a click or a view. */
  indicator: [/^(result (indicator|type)|ergebnis-?(indikator|typ)|indicador de resultados?|tipo de resultados?|indicateur de resultats?|type de resultats?)$/i],
  currency: [/^(currency|currency code|wahrung|wahrungscode|moneda|codigo de moneda|devise|code devise|moeda|codigo da moeda)$/i],
};
const LIGHT = /click|klick|clic|landing.?page|reach|impression|view|thruplay|engagement|interaction|\blike|follow/i;
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
/** Columns such as "Cost per result" or "Conv. rate" look right and are not. */
const DERIVED = /\bper\b|\/|rate|avg|average|value|cpc|ctr|cpa|roas|%|all conv|\b(pro|por|par|medio|moyen)\b|durchschn|\b(tasa|taux|taxa)\b|wert|valor (de )?conv|valeur/i;

export function readCsv(text: string, opts: { dayFirst?: boolean; decimal?: Mark; trustResults?: boolean } = {}): CsvResult | { error: CsvError } {
  const grid = splitCsv(text);
  if (!grid.length) return { error: "empty" };
  const find = (row: string[], tests: RegExp[]) => {
    for (const t of tests) {
      const i = row.findIndex((c) => t.test(plain(c)) && !DERIVED.test(plain(c).replace(/\(.*?\)/g, "")));
      if (i >= 0) return i;
    }
    return -1;
  };
  // Google puts a title and date range above the header, so look for the first row that fits.
  const at = grid.slice(0, 20).findIndex((r) => find(r, HEADERS.date) >= 0 && find(r, HEADERS.cost) >= 0);
  if (at < 0) return { error: "no-header" };
  const head = grid[at];
  const col = {
    date: find(head, HEADERS.date), cost: find(head, HEADERS.cost),
    clicks: find(head, HEADERS.clicks), conversions: find(head, HEADERS.conversions),
    ends: find(head, HEADERS.ends), currency: find(head, HEADERS.currency), indicator: find(head, HEADERS.indicator),
  };
  const byPeriod = STARTS.test(plain(head[col.date])) && col.ends >= 0;
  const body = grid.slice(at + 1);
  const slashed = body.map((r) => (r[col.date] ?? "").match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}$/)).filter((m) => !!m);
  const mustBeDayFirst = slashed.some((m) => +m[1] > 12);
  const mustBeMonthFirst = slashed.some((m) => +m[2] > 12);
  // Nobody writes 3.4.2026 for the fourth of March, and only English exports put the month first.
  const dotted = body.some((r) => /^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(r[col.date] ?? "")) || /^(tag|datum|fecha|jour|dia|berichtsbeginn|inicio|debut)/i.test(plain(head[col.date]));
  const dayFirst = mustBeDayFirst || (!mustBeMonthFirst && (dotted || (opts.dayFirst ?? false)));

  // One file uses one decimal mark. A number that can only be read one way settles the rest.
  const figures = body.flatMap((r) => [col.cost, col.clicks, col.conversions].filter((i) => i >= 0).map((i) => (r[i] ?? "").replace(/[^\d.,-]/g, "")));
  const marks = new Set(figures.map(markOf).filter((m) => !!m));
  const unclear = figures.find((f) => AMBIGUOUS.test(f));
  const settled = marks.size === 1 ? [...marks][0] : undefined;
  // Left open, three digits after the mark are read as thousands: ad reports use two decimals.
  const decimal = settled ?? opts.decimal;

  const byDate = new Map<string, CsvRow>();
  let light = false;
  let skipped = 0;
  let spans = 0;
  for (const r of body) {
    const date = parseDate(r[col.date] ?? "", dayFirst);
    if (!date) { skipped++; continue; }
    // A total for a whole month is not a day's result, and importing it again would count it twice.
    if (byPeriod && parseDate(r[col.ends] ?? "", dayFirst) !== date) { spans++; skipped++; continue; }
    const row = byDate.get(date) ?? { date, cost: 0, clicks: 0, conversions: 0 };
    row.cost += Math.max(0, parseNumber(r[col.cost] ?? "", decimal));
    if (col.clicks >= 0) row.clicks += Math.max(0, parseNumber(r[col.clicks] ?? "", decimal));
    const isLight = col.indicator >= 0 && LIGHT.test(plain(r[col.indicator] ?? "").replace(/_/g, " "));
    light ||= isLight;
    if (col.conversions >= 0 && !isLight) row.conversions += Math.max(0, parseNumber(r[col.conversions] ?? "", decimal));
    byDate.set(date, row);
  }
  if (!byDate.size) return { error: spans ? "not-daily" : "no-rows" };
  // With no label to go by, results that equal the clicks day after day are the clicks.
  const busy = [...byDate.values()].filter((r) => r.clicks > 0 || r.conversions > 0);
  const same = busy.length > 1 && busy.every((r) => r.clicks === r.conversions) && busy.reduce((t, r) => t + r.clicks, 0) >= 10;
  if (same && !opts.trustResults) for (const r of byDate.values()) r.conversions = 0;
  const named = head[col.cost].match(/\(([A-Z]{3})\)/)?.[1] ?? body.map((r) => r[col.currency] ?? "").find((c) => /^[A-Z]{3}$/.test(c));
  // Google shares one sale between several clicks, so a day can hold 0.4 of one. Keep the fraction:
  // rounding each day would turn ten sales into none.
  const cents = (v: number) => Math.round(v * 100) / 100;
  return {
    rows: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({ ...r, cost: cents(r.cost), clicks: Math.round(r.clicks), conversions: cents(r.conversions) })),
    skipped,
    columns: {
      date: head[col.date], cost: head[col.cost],
      clicks: head[col.clicks], conversions: head[col.conversions],
    },
    ambiguousDates: slashed.length > 0 && !dotted && !mustBeDayFirst && !mustBeMonthFirst,
    ambiguousNumbers: unclear && !settled ? unclear : null,
    notResults: light ? "labelled" : same ? "same-as-clicks" : null,
    ...(named && { currency: named }),
  };
}
