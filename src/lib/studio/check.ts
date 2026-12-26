import type { FieldDef, FormatDef } from "./formats";
import { textLength } from "./formats";

export interface Issue {
  level: "block" | "warn";
  message: string;
  /** The words that triggered it. */
  match?: string;
}

const CLICHES =
  /\b(unlock|unleash|elevate|supercharge|game[- ]?chang(?:er|ing)|revolutioni[sz]e|seamless(?:ly)?|cutting[- ]edge|next[- ]level|take your .{2,30} to the next|in today'?s (?:fast|digital|busy)|look no further|one[- ]stop[- ]shop|state[- ]of[- ]the[- ]art|embark on|dive in(?:to)?|transform your|world[- ]class|effortless(?:ly)?|immersive experience)\b/i;
const ABSOLUTE =
  /(?<!\p{L})(guarantee[ds]?|risk[- ]free|100% (?:safe|effective|free)|no\.? ?1|#1|number one|the best|cheapest|cures?|miracle|instant results|get rich|never fails?)(?!\p{L})/iu;
const NUMBERS = /(\b\d[\d,.]*\s?(?:%|x\b|\+)|\b\d[\d,.]*\+?\s(?:customers|clients|players|reviews|businesses|users|years)\b)/i;
const URGENCY = /\b(only \d+ left|last chance|act now|hurry|ends (?:tonight|today))\b/i;

export function checkText(text: string, field: FieldDef, format: FormatDef): Issue[] {
  const t = text.trim();
  if (!t) return [];
  const issues: Issue[] = [];
  const length = textLength(t, format.id === "google-rsa");
  if (length > field.max) {
    issues.push(
      field.soft
        ? { level: "warn", message: `${length - field.max} characters past where it gets cut off` }
        : { level: "block", message: `${length - field.max} over the limit. It will be rejected` },
    );
  }
  const cliche = t.match(CLICHES);
  if (cliche) issues.push({ level: "warn", match: cliche[0], message: "Sounds like every other ad. Say the specific thing instead" });
  const absolute = t.match(ABSOLUTE);
  if (absolute) issues.push({ level: "warn", match: absolute[0], message: "You may be asked to prove this. Add the proof or cut it" });
  const number = t.match(NUMBERS);
  if (number) issues.push({ level: "warn", match: number[0], message: "Check this number is true and you can show where it came from" });
  const urgency = t.match(URGENCY);
  if (urgency) issues.push({ level: "warn", match: urgency[0], message: "Only say this if it is true. False urgency is illegal in many countries" });
  if (format.id === "google-rsa" && field.key === "headline" && t.includes("!")) {
    issues.push({ level: "block", match: "!", message: "Google rejects exclamation marks in headlines" });
  }
  if (format.id === "steam-page" && field.key === "short") {
    const dated = t.match(/\b(out now|now available|available (?:now|on)|coming soon|pre-?purchase|early access now)\b/i);
    if (dated) issues.push({ level: "warn", match: dated[0], message: "Valve asks for no dates or release status here" });
  }
  if (/\b[A-Z]{4,}(?:\s+[A-Z]{3,})+\b/.test(t)) {
    issues.push({ level: "warn", message: "Several words in capitals. Many platforms reject this" });
  }
  return issues;
}

/** Google shows headlines side by side, so repeats waste the slot. */
export function duplicates(values: string[]): Set<number> {
  const seen = new Map<string, number>();
  const out = new Set<number>();
  values.forEach((value, i) => {
    const key = value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (!key) return;
    if (seen.has(key)) out.add(i);
    else seen.set(key, i);
  });
  return out;
}
