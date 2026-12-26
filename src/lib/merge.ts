import { MAX_BETS, MAX_ENTRIES, type Bet, type Workspace } from "./workspace";

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => typeof v === "object" && v !== null && !Array.isArray(v);
const isList = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.length > 0 && v.every((x) => isPlain(x) && typeof x.id === "string");

export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isPlain(a) || !isPlain(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
}

/** These hold together: half of one device's answer and half of the other's would be nobody's answer. */
const WHOLE = new Set(["numbers.*", "bets.entries.*", "splits.*.a", "splits.*.b", "links.*"]);

/**
 * Merges what two devices made of the same thing. `base` is the copy both started from. Whoever
 * changed a value since then wins it. If both did, the newer device does.
 */
function combine(base: unknown, newer: unknown, older: unknown, path: string): unknown {
  if (same(newer, older)) return newer;
  if (same(newer, base)) return older;
  if (same(older, base)) return newer;
  if (WHOLE.has(path)) return newer ?? older;
  if (path === "doneTasks") return combineTicks(base as string[] | undefined, newer as string[], older as string[]);
  if (isList(newer) || isList(older)) return combineList((base ?? []) as { id: string }[], (newer ?? []) as { id: string }[], (older ?? []) as { id: string }[], path);
  if (isPlain(newer) && isPlain(older)) {
    const from = isPlain(base) ? base : {};
    const out: Plain = {};
    for (const k of new Set([...Object.keys(newer), ...Object.keys(older)])) {
      const inside = path === "" ? k : path === "numbers" || path === "copy" ? `${path}.*` : `${path}.${k}`;
      const v = combine(from[k], newer[k], older[k], inside);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  // Both changed it, or there is no shared copy to compare with. A value beats a gap.
  return newer === undefined ? older : newer;
}

function combineTicks(base: string[] = [], newer: string[], older: string[]): string[] {
  const all = new Set([...newer, ...older]);
  // Ticked on either side, unless one side has unticked it since.
  return [...all].filter((t) => (newer.includes(t) && older.includes(t)) || !base.includes(t));
}

function combineList(base: { id: string }[], newer: { id: string }[], older: { id: string }[], path: string): { id: string }[] {
  const from = new Map(base.map((x) => [x.id, x]));
  const other = new Map(older.map((x) => [x.id, x]));
  const seen = new Set(newer.map((x) => x.id));
  // Missing on one side means deleted there, if it used to exist. Work done on it since wins over the deletion.
  const survives = (x: { id: string }) => !from.has(x.id) || !same(x, from.get(x.id));
  return [
    ...newer.flatMap((n) => {
      const o = other.get(n.id);
      if (!o) return survives(n) ? [n] : [];
      return [combine(from.get(n.id), n, o, `${path}.*`.replace("bets.*.entries", "bets.entries")) as { id: string }];
    }),
    ...older.filter((x) => !seen.has(x.id) && survives(x)),
  ];
}

/**
 * Two devices changed the same business. Without a shared copy to compare with, everything on
 * either side is kept, so a deletion can come back. That is better than losing results.
 */
export function mergeWorkspaces(a: Workspace, b: Workspace, base?: Workspace): Workspace {
  const [n, o] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a];
  const out = combine(base, n, o, "") as Workspace;
  const bets = out.bets.map((bet) => {
    const was = base?.bets.find((x) => x.id === bet.id);
    // An ended bet stays ended, whichever device ended it.
    const ender = was?.status === "ended" ? undefined : [n, o].flatMap((w) => w.bets).find((x) => x.id === bet.id && x.status === "ended");
    const closed: Partial<Bet> = ender && bet.status === "running" ? { status: "ended", outcome: ender.outcome, endedOn: ender.endedOn } : {};
    return { ...bet, ...closed, entries: [...bet.entries].sort((p, q) => p.date.localeCompare(q.date)).slice(-MAX_ENTRIES) };
  });
  return {
    ...out, id: n.id, createdAt: Math.min(a.createdAt, b.createdAt),
    bets: bets.slice(0, MAX_BETS), splits: out.splits.slice(0, 100), links: out.links.slice(0, 500), doneTasks: out.doneTasks.slice(0, 200),
    updatedAt: Math.max(a.updatedAt, b.updatedAt) + 1,
  };
}
