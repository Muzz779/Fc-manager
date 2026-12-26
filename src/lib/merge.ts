import type { Workspace } from "./workspace";

const union = <T extends { id: string }>(newer: T[], older: T[], join?: (n: T, o: T) => T): T[] => {
  const old = new Map(older.map((x) => [x.id, x]));
  const seen = new Set(newer.map((x) => x.id));
  return [...newer.map((n) => { const o = old.get(n.id); return o && join ? join(n, o) : n; }), ...older.filter((x) => !seen.has(x.id))];
};

/**
 * Two devices changed the same workspace. The later edit wins for single values, and everything
 * added on either side is kept. A deletion can therefore come back, which is better than losing results.
 */
export function mergeWorkspaces(a: Workspace, b: Workspace): Workspace {
  const [n, o] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a];
  return {
    ...n,
    bets: union(n.bets, o.bets, (x, y) => ({
      ...x,
      // An ended bet stays ended, whichever device ended it.
      ...(x.status === "running" && y.status === "ended" && { status: y.status, outcome: y.outcome, endedOn: y.endedOn }),
      lesson: x.lesson || y.lesson,
      entries: union(x.entries, y.entries).sort((p, q) => p.date.localeCompare(q.date)).slice(-800),
    })).slice(0, 300),
    splits: union(n.splits, o.splits).slice(0, 100),
    links: union(n.links, o.links).slice(0, 500),
    copy: { ...o.copy, ...n.copy },
    updatedAt: Math.max(a.updatedAt, b.updatedAt) + 1,
  };
}
