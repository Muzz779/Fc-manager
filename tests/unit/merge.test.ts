import { describe, expect, it } from "vitest";
import { examples } from "@/lib/examples";
import { mergeWorkspaces } from "@/lib/merge";
import { workspaceSchema, type Workspace } from "@/lib/workspace";

const [start] = examples();
const at = (updatedAt: number, change: Partial<Workspace> = {}): Workspace => ({ ...structuredClone(start), ...change, updatedAt });

describe("merging two devices without a shared copy", () => {
  it("keeps results logged on either side", () => {
    const a = at(10), b = at(20);
    const e = a.bets[0].entries[0];
    a.bets[0].entries.push({ ...e, id: "from-a", date: "2026-01-02" });
    b.bets[0].entries.push({ ...e, id: "from-b", date: "2026-01-01" });
    const ids = mergeWorkspaces(a, b).bets[0].entries.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(["from-a", "from-b"]));
  });
  it("takes single values from the later edit, whichever way round it is called", () => {
    const a = at(10, { name: "Old" }), b = at(20, { name: "New" });
    expect(mergeWorkspaces(a, b).name).toBe("New");
    expect(mergeWorkspaces(b, a).name).toBe("New");
  });
  it("does not reopen a bet that was ended elsewhere", () => {
    const a = at(10), b = at(20);
    a.bets[0] = { ...a.bets[0], status: "ended", endedOn: "2026-02-01" };
    b.bets[0] = { ...b.bets[0], status: "running" };
    expect(mergeWorkspaces(a, b).bets[0].status).toBe("ended");
  });
});

describe("merging with the copy both started from", () => {
  const base = at(5);
  const both = (a: Workspace, b: Workspace, check: (m: Workspace) => void) => {
    for (const m of [mergeWorkspaces(a, b, base), mergeWorkspaces(b, a, base)]) {
      expect(workspaceSchema.safeParse(m).success).toBe(true);
      check(m);
    }
  };
  it("keeps every change when each side changed something different, whichever clock is ahead", () => {
    const a = at(10, { name: "Renamed", monthlyBudget: 1234 });
    const b = at(20, { offer: "New offer", numbers: { ...base.numbers, convert: { value: 0.2, sure: true } } });
    both(a, b, (m) => {
      expect(m.name).toBe("Renamed");
      expect(m.monthlyBudget).toBe(1234);
      expect(m.offer).toBe("New offer");
      expect(m.numbers.convert).toEqual({ value: 0.2, sure: true });
    });
  });
  it("does not bring back what one side deleted", () => {
    const a = at(10, { bets: base.bets.slice(1) });
    const b = at(20, { name: "Renamed" });
    both(a, b, (m) => { expect(m.bets.map((x) => x.id)).toEqual(base.bets.slice(1).map((x) => x.id)); expect(m.name).toBe("Renamed"); });
  });
  it("keeps a deleted bet if the other side has logged to it since", () => {
    const a = at(10, { bets: base.bets.slice(1) });
    const b = at(20);
    b.bets[0].entries.push({ ...b.bets[0].entries[0], id: "new", date: "2026-03-01" });
    both(a, b, (m) => expect(m.bets.find((x) => x.id === base.bets[0].id)?.entries.some((e) => e.id === "new")).toBe(true));
  });
  it("never mixes half of one day's results with half of another's", () => {
    const a = at(10), b = at(20);
    a.bets[0].entries[0] = { ...a.bets[0].entries[0], cost: 11 };
    b.bets[0].entries[0] = { ...b.bets[0].entries[0], conversions: 99 };
    both(a, b, (m) => {
      const e = m.bets[0].entries.find((x) => x.id === base.bets[0].entries[0].id)!;
      expect([e.cost, e.conversions]).toEqual([base.bets[0].entries[0].cost, 99]);
    });
  });
  it("combines ticks and unticks", () => {
    const from = { ...base, doneTasks: ["a", "b"] };
    const a = at(10, { doneTasks: ["a", "b", "c"] }), b = at(20, { doneTasks: ["b"] });
    expect(mergeWorkspaces(a, b, from).doneTasks.sort()).toEqual(["b", "c"]);
  });
  it("lets a bet be reopened after it ended", () => {
    const from = structuredClone(base);
    from.bets[0] = { ...from.bets[0], status: "ended", endedOn: "2026-02-01" };
    const a = { ...structuredClone(from), updatedAt: 10, name: "Renamed" }, b = { ...structuredClone(from), updatedAt: 20 };
    b.bets[0] = { ...b.bets[0], status: "running", endedOn: undefined };
    const m = mergeWorkspaces(a, b, from);
    expect(m.bets[0].status).toBe("running");
    expect(m.name).toBe("Renamed");
  });
  it("keeps drafts written for different formats", () => {
    const a = at(10, { copy: { ...base.copy, "x-a": { goal: "", fields: { h: ["one"] } } } });
    const b = at(20, { copy: { ...base.copy, "x-b": { goal: "", fields: { h: ["two"] } } } });
    both(a, b, (m) => expect(Object.keys(m.copy)).toEqual(expect.arrayContaining(["x-a", "x-b"])));
  });
});
