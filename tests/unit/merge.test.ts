import { describe, expect, it } from "vitest";
import { examples } from "@/lib/examples";
import { mergeWorkspaces } from "@/lib/merge";

const [base] = examples();
const at = (updatedAt: number, change: Partial<typeof base> = {}) => ({ ...structuredClone(base), ...change, updatedAt });

describe("merging two devices", () => {
  it("keeps results logged on either side", () => {
    const a = at(10), b = at(20);
    const e = a.bets[0].entries[0];
    a.bets[0].entries.push({ ...e, id: "from-a", date: "2026-01-02" });
    b.bets[0].entries.push({ ...e, id: "from-b", date: "2026-01-01" });
    const ids = mergeWorkspaces(a, b).bets[0].entries.map((x) => x.id);
    expect(ids).toContain("from-a");
    expect(ids).toContain("from-b");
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
