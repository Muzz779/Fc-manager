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
}
export type CsvError = "empty" | "no-header" | "no-rows";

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

/** Handles 1,234.56 and 1.234,56 and R 1 234,56. */
export function parseNumber(raw: string): number {
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return 0;
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma > -1 && dot > -1) {
    s = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (comma > -1) {
    const thousands = /^-?\d{1,3}(,\d{3})+$/.test(s);
    s = thousands ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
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

const HEADERS = {
  date: [/^(day|date|reporting starts|tag|datum|fecha|jour)$/i, /^date\b/i, /\bday\b/i],
  cost: [/^(cost|spend|amount spent|total spent|total cost)\b/i, /amount spent|spend|^cost$/i],
  clicks: [/^link clicks$/i, /^clicks\b/i, /clicks/i],
  conversions: [/^(conversions|results|purchases|leads|installs|wishlists|website purchases)$/i, /^(conversions|results|purchases|leads|installs|wishlists)\b/i],
};
/** Columns such as "Cost per result" or "Conv. rate" look right and are not. */
const DERIVED = /\bper\b|\/|rate|avg|average|value|cpc|ctr|cpa|roas|%|all conv/i;

export function readCsv(text: string, opts: { dayFirst?: boolean } = {}): CsvResult | { error: CsvError } {
  const grid = splitCsv(text);
  if (!grid.length) return { error: "empty" };
  const find = (row: string[], tests: RegExp[]) => {
    for (const t of tests) {
      const i = row.findIndex((c) => t.test(c.trim()) && !DERIVED.test(c.replace(/\(.*?\)/g, "")));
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
  };
  const body = grid.slice(at + 1);
  const slashed = body.map((r) => (r[col.date] ?? "").match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}$/)).filter((m) => !!m);
  const mustBeDayFirst = slashed.some((m) => +m[1] > 12);
  const mustBeMonthFirst = slashed.some((m) => +m[2] > 12);
  const dayFirst = mustBeDayFirst || (!mustBeMonthFirst && (opts.dayFirst ?? false));

  const byDate = new Map<string, CsvRow>();
  let skipped = 0;
  for (const r of body) {
    const date = parseDate(r[col.date] ?? "", dayFirst);
    if (!date) { skipped++; continue; }
    const row = byDate.get(date) ?? { date, cost: 0, clicks: 0, conversions: 0 };
    row.cost += Math.max(0, parseNumber(r[col.cost] ?? ""));
    if (col.clicks >= 0) row.clicks += Math.max(0, parseNumber(r[col.clicks] ?? ""));
    if (col.conversions >= 0) row.conversions += Math.max(0, parseNumber(r[col.conversions] ?? ""));
    byDate.set(date, row);
  }
  if (!byDate.size) return { error: "no-rows" };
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
    ambiguousDates: slashed.length > 0 && !mustBeDayFirst && !mustBeMonthFirst,
  };
}
