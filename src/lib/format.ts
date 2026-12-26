const cache = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, digits: number, compact: boolean) {
  const key = `${currency}|${digits}|${compact}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-US", {
      style: "currency", currency, currencyDisplay: "narrowSymbol",
      ...(compact
        ? { notation: "compact", maximumFractionDigits: 1 }
        : { minimumFractionDigits: digits, maximumFractionDigits: digits }),
    });
    cache.set(key, f);
  }
  return f;
}

/** Two decimals only where they matter. */
export function money(value: number, currency: string): string {
  if (!Number.isFinite(value)) return "–";
  const size = Math.abs(value);
  if (size >= 1e6) return formatter(currency, 0, true).format(value);
  const digits = size < 20 && Math.abs(value - Math.round(value)) > 0.004 ? 2 : 0;
  // Avoid "-$0".
  return formatter(currency, digits, false).format(Math.round(value * 100) === 0 ? 0 : value);
}

/** For axis labels, where space is tight. */
export function shortMoney(value: number, currency: string): string {
  return Math.abs(value) >= 1e4 ? formatter(currency, 0, true).format(value) : money(value, currency);
}

/** Round to a figure a person would actually set: 187.4 becomes 190, 1,840 becomes 1,800. */
export function tidy(value: number): number {
  if (!(value > 0)) return 0;
  const step = Math.pow(10, Math.floor(Math.log10(value)) - 1);
  return Number((Math.round(value / step) * step).toPrecision(12));
}

export function percent(rate: number, digits?: number): string {
  const p = rate * 100;
  return `${p.toFixed(digits ?? (p > 0 && p < 10 && Math.abs(p - Math.round(p)) > 0.04 ? 1 : 0))}%`;
}

export const number = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: Math.abs(value) < 10 ? 1 : 0 });

/** "3 enquiries", "1 enquiry". */
export const count = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`;

export const outOf50 = (p: number) => Math.round(p * 50);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function shortDate(iso: string, withYear = false): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}
