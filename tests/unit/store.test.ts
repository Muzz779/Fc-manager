import { beforeEach, describe, expect, it } from "vitest";
import { edit, readSaved, useStore } from "@/lib/store";
import { blankWorkspace, type Workspace } from "@/lib/workspace";

const s = () => useStore.getState();
const make = (id: string, more: Partial<Workspace> = {}): Workspace => ({ ...blankWorkspace(), id, name: id, ...more });
const synced = (w: Workspace) => s().settle(w, { version: 1, pushedAt: w.updatedAt });

beforeEach(() => useStore.setState({ workspaces: {}, activeId: null, sync: {}, gone: [], account: null, held: {}, unreadable: [], refusals: 0 }));

describe("the store", () => {
  it("changes the business it was told to, not the one that is open", () => {
    s().add(make("one")); s().add(make("two"));
    expect(edit(() => ({ offer: "late answer" }), "one")).toBe(true);
    expect(s().workspaces.one.offer).toBe("late answer");
    expect(s().workspaces.two.offer).toBe("");
    expect(edit(() => ({ offer: "x" }), "deleted")).toBe(false);
  });
  it("turns away what it could not read back, and counts it so the screen can say so", () => {
    s().add(make("one"));
    expect(edit(() => ({ monthlyBudget: 1e99 }))).toBe(false);
    expect(s().refusals).toBe(1);
    expect(s().workspaces.one.monthlyBudget).toBeLessThan(1e9);
    expect(s().add(make("two", { name: "x".repeat(1000) }))).toBe(false);
  });
  it("remembers the account's copy from before the first change, and only that one", () => {
    synced(make("one", { updatedAt: 5 }));
    expect(s().sync.one.base).toBeUndefined();
    edit(() => ({ offer: "a" })); edit(() => ({ offer: "b" }));
    expect(s().sync.one.base?.offer).toBe("");
    s().pushed(s().workspaces.one, 2);
    expect(s().sync.one).toEqual({ version: 2, pushedAt: s().workspaces.one.updatedAt });
  });
  it("keeps what was sent as the shared copy when typing went on during the upload", () => {
    synced(make("one", { updatedAt: 5 }));
    edit(() => ({ offer: "sent" }));
    const sent = s().workspaces.one;
    edit(() => ({ offer: "typed since" }));
    s().pushed(sent, 2);
    expect(s().sync.one.base?.offer).toBe("sent");
    expect(s().workspaces.one.offer).toBe("typed since");
  });
  it("puts unsaved work aside when someone else signs in, and gives it back to its owner", () => {
    s().add(make("guest"));
    s().enterAccount("ann");
    expect(s().workspaces.guest).toBeDefined();
    synced(make("saved", { updatedAt: 5 }));
    edit(() => ({ offer: "unsaved" }), "saved");
    s().enterAccount("ben");
    expect(Object.keys(s().workspaces)).toEqual([]);
    expect(s().sync).toEqual({});
    s().add(make("bens"));
    s().leaveAccount();
    expect(Object.keys(s().workspaces)).toEqual([]);
    s().add(make("made-in-between"));
    s().enterAccount("ann");
    expect(Object.keys(s().workspaces).sort()).toEqual(["guest", "made-in-between", "saved"]);
    expect(s().workspaces.saved.offer).toBe("unsaved");
    expect(s().sync.saved.base?.offer).toBe("");
    expect(s().held).toEqual({});
  });
  it("undoes an upload that was still on its way when the business was deleted", () => {
    s().enterAccount("ann");
    s().add(make("one"));
    s().remove("one");
    expect(s().gone).toEqual(["one"]);
  });
  it("puts a business it cannot read aside, and lets the account copy come down again", () => {
    const bad = { ...make("bad"), monthlyBudget: "lots" };
    const got = readSaved({ workspaces: { bad, ok: make("ok") }, sync: { bad: { version: 3, pushedAt: 1 }, ok: { version: 1, pushedAt: 1 } }, activeId: "bad" });
    expect(got.unreadable).toEqual([bad]);
    expect(Object.keys(got.sync)).toEqual(["ok"]);
    expect(got.activeId).toBe("ok");
    expect(readSaved({ unreadable: [make("mended")] }).workspaces.mended.name).toBe("mended");
  });
});
