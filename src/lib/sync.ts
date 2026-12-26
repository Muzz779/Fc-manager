"use client";
import { create } from "zustand";
import { refreshMe, useMe } from "./account";
import { mergeWorkspaces } from "./merge";
import { isChanged, useStore } from "./store";
import { workspaceSchema, type Workspace } from "./workspace";

export type SyncState = "idle" | "saving" | "saved" | "offline" | "error" | "signed-out";
type Status = {
  state: SyncState; message?: string;
  /** Why work is not reaching the account. Stays while it tries again, so that a warning does not blink on and off. */
  problem?: "offline" | "error" | "signed-out"; /** Something the owner should hear once. */ notice?: string;
};
export const useSync = create<Status>(() => ({ state: "idle" }));
const say = (state: SyncState, message?: string) => useSync.setState((was) => ({
  state, message: state === "saving" ? was.message : message,
  problem: state === "saving" ? was.problem : state === "offline" || state === "error" || state === "signed-out" ? state : undefined,
}));

class SignedOut extends Error {}
class Refused extends Error { constructor(message: string, readonly final = false) { super(message); } }
/** When each copy we sent was last changed. If its answer got lost, this is how we know our own work again. */
const sent = new Map<string, number>();
/** Copies the account has turned down for good, such as one that is too big. Sent again once they change. */
const declined = new Map<string, { at: number; why: string }>();

/** Whose work this run is saving. The server refuses it if the browser has since signed in as someone else. */
let acting = "";
async function call(path: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(30_000), ...init, headers: { "x-account": acting, ...(init?.body ? { "content-type": "application/json" } : {}) } });
  if (res.status === 401) throw new SignedOut();
  // Signed out, here or in another tab, while this was on its way. The answer must not land in a cleared screen.
  if (useStore.getState().account !== acting) throw new SignedOut();
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok && res.status !== 409 && res.status !== 404) throw new Refused(typeof body.error === "string" ? body.error : "The account could not be reached.", res.status === 413 || res.status === 400);
  return { status: res.status, body };
}

const changed = (w: Workspace) => isChanged(w, useStore.getState().sync[w.id]);
export const unsaved = () => {
  const s = useStore.getState();
  return Object.keys(s.gone).length > 0 || Object.values(s.workspaces).some(changed);
};

/** Takes in the account's copy, on top of anything changed here since the two last agreed. */
function take(id: string, version: number, data: unknown): boolean {
  const s = useStore.getState();
  const parsed = workspaceSchema.safeParse(data);
  if (!parsed.success || parsed.data.id !== id) return false;
  const theirs = parsed.data;
  const mine = s.workspaces[id];
  if (!mine || !changed(mine)) s.settle(theirs, { version, pushedAt: theirs.updatedAt });
  else s.settle(mergeWorkspaces(mine, theirs, s.sync[id]?.base), { version, pushedAt: 0, base: theirs });
  return true;
}

async function pull() {
  const s = () => useStore.getState();
  const have = Object.entries(s().sync).map(([id, m]) => `${id}:${m.version}`).join(",");
  const { body } = await call(`/api/sync?have=${encodeURIComponent(have)}`);
  for (const row of body.changed as { id: string; version: number; data: unknown }[]) if (!(row.id in s().gone)) take(row.id, row.version, row.data);
  const there = new Set((body.list as { id: string }[]).map((r) => r.id));
  for (const id of Object.keys(s().sync)) {
    if (there.has(id)) continue;
    const mine = s().workspaces[id];
    // Deleted on another device. Keep it only if it was worked on here since.
    if (mine && changed(mine)) s().resend(id);
    else s().drop(id);
  }
}

async function push(id: string, tries = 0): Promise<void> {
  const s = useStore.getState();
  const w = s.workspaces[id];
  if (!w) return;
  sent.set(id, w.updatedAt);
  const { status, body } = await call(`/api/sync/${id}`, { method: "PUT", body: JSON.stringify({ baseVersion: s.sync[id]?.version ?? 0, data: w }) });
  if (status === 200) return useStore.getState().pushed(w, body.version as number);
  if (tries >= 3) throw new Refused("Another device keeps changing this. It will try again soon.");
  if (status === 404) useStore.getState().resend(id);
  else if (!useStore.getState().workspaces[id]) return;
  else if (!take(id, body.version as number, body.data)) throw new Refused("The copy on your account needs a newer version of this page. Reload to get it.");
  return push(id, tries + 1);
}

async function run() {
  let me = useMe.getState().me;
  const s = () => useStore.getState();
  // This tab may be behind: somebody can have signed in or out from another one. Ask before moving anything.
  if (!me || me.down || s().account !== (me.user?.id ?? null)) me = await refreshMe();
  if (!me || me.down) return void (s().account && say("offline"));
  if (!me.user) return say(s().account ? "signed-out" : "idle");
  const user = me.user;
  acting = user.id;
  s().enterAccount(user.id);
  say("saving");
  // One business the account will not take must not hold up the rest.
  const problems: string[] = [];
  const each = async (name: string, job: () => Promise<unknown>) => {
    try { await job(); } catch (e) { if (!(e instanceof Refused)) throw e; problems.push(name ? `${name}: ${e.message}` : e.message); }
  };
  try {
    await pull();
    for (const [id, version] of Object.entries(s().gone)) await each("", async () => {
      const drop = (v: number) => call(`/api/sync/${id}?version=${v}`, { method: "DELETE" });
      let { status, body } = await drop(version);
      // What stopped it was our own last save, whose answer never arrived.
      if (status === 409 && sent.get(id) === (body.data as Workspace | undefined)?.updatedAt) ({ status, body } = await drop(body.version as number));
      s().settleGone(id);
      // Another device worked on it after this one last looked. Its work wins over the deletion.
      if (status === 409 && take(id, body.version as number, body.data)) useSync.setState({ notice: `${s().workspaces[id]?.name} was changed on another device after you deleted it, so it is back. Delete it again if you still want to.` });
    });
    for (const w of Object.values(s().workspaces)) if (changed(w)) await each(w.name, async () => {
      const no = declined.get(w.id);
      if (no?.at === w.updatedAt) throw new Refused(no.why);
      try { await push(w.id); } catch (e) { if (e instanceof Refused && e.final) declined.set(w.id, { at: w.updatedAt, why: e.message }); throw e; }
    });
    if (problems.length) say("error", problems[0]); else say("saved");
  } catch (e) {
    if (e instanceof SignedOut) {
      const now = await refreshMe();
      if (now?.user && now.user.id !== user.id) again = true;
      else say(s().account ? "signed-out" : "idle");
    }
    else if (e instanceof Refused) say("error", e.message);
    else if (e instanceof TypeError || (e instanceof DOMException && e.name === "TimeoutError")) say("offline");
    else { console.error(e); say("error", "Something went wrong while saving. It will try again."); }
  }
}

let current: Promise<void> | null = null;
let again = false;
/** Pull, then push. One at a time, across tabs too. */
export function syncNow(): Promise<void> {
  if (current) { again = true; return current; }
  const once = async () => { if (navigator.locks) await navigator.locks.request("thresh-sync", run); else await run(); };
  current = once().finally(() => {
    current = null;
    if (again) { again = false; void syncNow(); }
  });
  return current;
}

let started = false;
/** Keeps the account up to date for as long as the app is open. */
export function startSync() {
  if (started) return;
  started = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = (ms: number) => { clearTimeout(timer); timer = setTimeout(() => void syncNow(), ms); };
  // Not reaching the server yet is a reason to keep asking. So is having been signed out, because another
  // tab may have signed back in. Only a browser with no account at all stops asking.
  const may = () => { const { me } = useMe.getState(); return !me || me.down || !!me.user || !!useStore.getState().account; };
  // A browser that belongs to an account says so even when the server cannot be asked.
  void refreshMe().then((me) => { if (me?.user || useStore.getState().account) soon(0); });
  useStore.subscribe((now, before) => {
    // Another tab signed in or out.
    if (now.account !== before.account && now.account !== (useMe.getState().me?.user?.id ?? null)) return void refreshMe().then(() => soon(0));
    if (!useMe.getState().me?.user || (now.workspaces === before.workspaces && now.gone === before.gone)) return;
    if (unsaved()) soon(1500);
  });
  window.addEventListener("online", () => { if (may()) soon(0); });
  document.addEventListener("visibilitychange", () => {
    if (!may()) return;
    if (document.visibilityState === "visible") soon(200);
    else if (unsaved()) void syncNow();
  });
  // An open page keeps up with the other devices, not only with its own changes.
  // Asking who is signed in also keeps the sign-in alive in a tab that is never closed.
  setInterval(() => { if (document.visibilityState === "visible" && useMe.getState().me?.user) void refreshMe(); }, 6 * 3_600_000);
  setInterval(() => { if (document.visibilityState === "visible" && may()) soon(0); }, 45_000);
  // Closing the tab before the last change has reached the account.
  window.addEventListener("beforeunload", (e) => {
    const s = useSync.getState().state;
    if (useMe.getState().me?.user && unsaved() && s === "saving") e.preventDefault();
  });
}
