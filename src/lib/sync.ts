"use client";
import { create } from "zustand";
import { refreshMe, useMe } from "./account";
import { mergeWorkspaces } from "./merge";
import { useStore } from "./store";
import { workspaceSchema, type Workspace } from "./workspace";

export type SyncState = "idle" | "saving" | "saved" | "offline" | "error" | "signed-out";
export const useSync = create<{ state: SyncState; message?: string }>(() => ({ state: "idle" }));

class SignedOut extends Error {}
class Refused extends Error {}

async function call(path: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(path, { cache: "no-store", ...init, headers: { ...(init?.body ? { "content-type": "application/json" } : {}) } });
  if (res.status === 401) throw new SignedOut();
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok && res.status !== 409 && res.status !== 404) throw new Refused(typeof body.error === "string" ? body.error : "The account could not be reached.");
  return { status: res.status, body };
}

const changed = (w: Workspace) => {
  const mark = useStore.getState().sync[w.id];
  return !w.example && (!mark || w.updatedAt > mark.pushedAt);
};
export const unsaved = () => {
  const s = useStore.getState();
  return s.gone.length > 0 || Object.values(s.workspaces).some(changed);
};

async function pull() {
  const s = () => useStore.getState();
  const have = Object.entries(s().sync).map(([id, m]) => `${id}:${m.version}`).join(",");
  const { body } = await call(`/api/sync?have=${encodeURIComponent(have)}`);
  const list = body.list as { id: string; version: number }[];
  for (const row of body.changed as { id: string; version: number; data: unknown }[]) {
    if (s().gone.includes(row.id)) continue;
    const parsed = workspaceSchema.safeParse(row.data);
    if (!parsed.success) continue;
    const mine = s().workspaces[row.id];
    const mark = { version: row.version, pushedAt: parsed.data.updatedAt };
    if (!mine || !changed(mine)) s().settle(parsed.data, mark);
    else s().settle(mergeWorkspaces(mine, parsed.data), { version: row.version, pushedAt: 0 });
  }
  const there = new Set(list.map((r) => r.id));
  for (const id of Object.keys(s().sync)) {
    if (there.has(id)) continue;
    const mine = s().workspaces[id];
    // Deleted on another device. Keep it only if it was worked on here since.
    if (mine && changed(mine)) s().pushed(id, { version: 0, pushedAt: 0 });
    else s().drop(id);
  }
}

async function push(id: string, tries = 0): Promise<void> {
  const s = useStore.getState();
  const w = s.workspaces[id];
  if (!w) return;
  const baseVersion = s.sync[id]?.version ?? 0;
  const { status, body } = await call(`/api/sync/${id}`, { method: "PUT", body: JSON.stringify({ baseVersion, data: w }) });
  if (status === 200) return s.pushed(id, { version: body.version as number, pushedAt: w.updatedAt });
  if (tries >= 3) throw new Refused("Another device keeps changing this. It will try again soon.");
  if (status === 404) s.pushed(id, { version: 0, pushedAt: 0 });
  else {
    const theirs = workspaceSchema.parse(body.data);
    const mine = useStore.getState().workspaces[id];
    if (!mine) return;
    s.settle(mergeWorkspaces(mine, theirs), { version: body.version as number, pushedAt: 0 });
  }
  return push(id, tries + 1);
}

async function run() {
  const me = useMe.getState().me;
  if (!me?.user) return;
  const s = () => useStore.getState();
  // Someone else used this browser before and never signed out. Their copies must not reach this account.
  if (s().account && s().account !== me.user.id) s().clearAccount();
  if (s().account !== me.user.id) s().setAccount(me.user.id);
  useSync.setState({ state: "saving" });
  try {
    await pull();
    for (const id of [...s().gone]) { await call(`/api/sync/${id}`, { method: "DELETE" }); s().settleGone(id); }
    for (const w of Object.values(s().workspaces)) if (changed(w)) await push(w.id);
    useSync.setState({ state: "saved", message: undefined });
  } catch (e) {
    if (e instanceof SignedOut) { useSync.setState({ state: "signed-out" }); void refreshMe(); }
    else if (e instanceof Refused) useSync.setState({ state: "error", message: e.message });
    else if (e instanceof TypeError) useSync.setState({ state: "offline" });
    else { console.error(e); useSync.setState({ state: "error", message: "Something went wrong while saving. It will try again." }); }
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
  void refreshMe().then((me) => { if (me?.user) soon(0); });
  useStore.subscribe((now, before) => {
    if (!useMe.getState().me?.user || (now.workspaces === before.workspaces && now.gone === before.gone)) return;
    if (unsaved()) soon(1500);
  });
  window.addEventListener("online", () => soon(0));
  document.addEventListener("visibilitychange", () => {
    if (!useMe.getState().me?.user) return;
    if (document.visibilityState === "visible") soon(200);
    else if (unsaved()) void syncNow();
  });
  setInterval(() => { if (document.visibilityState === "visible" && useMe.getState().me?.user && unsaved()) soon(0); }, 30_000);
  // Closing the tab before the last change has reached the account.
  window.addEventListener("beforeunload", (e) => {
    const s = useSync.getState().state;
    if (useMe.getState().me?.user && unsaved() && s === "saving") e.preventDefault();
  });
}
