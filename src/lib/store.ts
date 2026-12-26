"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { blankWorkspace, workspaceSchema, type Workspace } from "./workspace";

/** What the account copy looked like the last time we compared. Empty when nobody is signed in. */
export interface SyncMark {
  version: number;
  pushedAt: number;
  /** The copy the account holds, kept only while this device has changes on top of it. */
  base?: Workspace;
}
/** Deleted here but not yet from the account, with the account's version at that moment. 0 when it was never seen there. */
export type Gone = Record<string, number>;
/** Another account's work that never reached it. Nobody else can see it, and it is not thrown away. */
export interface Held { workspaces: Record<string, Workspace>; sync: Record<string, SyncMark>; gone: Gone }

interface State {
  workspaces: Record<string, Workspace>;
  activeId: string | null;
  sync: Record<string, SyncMark>;
  /** Whose account the synced copies belong to. */
  account: string | null;
  gone: Gone;
  /** Set when the browser refuses to save, so we can say so instead of losing work. */
  saveFailed: boolean;
  /** How many changes were turned away because they were too big or malformed to save. */
  refusals: number;
  held: Record<string, Held>;
  /** Businesses that could not be read back, kept as they were found. */
  unreadable: unknown[];
  add: (w: Workspace) => boolean;
  /**
   * Change one workspace. Name it whenever the change can arrive late (after a request, or from an
   * Undo button), or it lands on whichever business is open by then. False if it was refused.
   */
  edit: (fn: (w: Workspace) => Partial<Workspace>, id?: string) => boolean;
  remove: (id: string) => void;
  open: (id: string) => void;
  importAll: (list: Workspace[]) => void;
  /** Used by sync only. Does not mark the workspace as changed. */
  settle: (w: Workspace, mark: SyncMark) => void;
  /** The account now holds what we sent. Leaves the workspace alone, as it may have changed since. */
  pushed: (sent: Workspace, version: number) => void;
  /** The account no longer has it, but it was changed here. Send it again as new. */
  resend: (id: string) => void;
  /** Deleted on another device. */
  drop: (id: string) => void;
  settleGone: (id: string) => void;
  /** Somebody signed in. Work here that belongs to a different account is put aside, never handed over. */
  enterAccount: (id: string) => void;
  /** Signed out on purpose. The next person at this computer starts clean. Examples stay. */
  leaveAccount: () => void;
  /** Turn what is on this screen into work without an account, so that it goes with the next one. The old account keeps its own. */
  detach: () => void;
  forgetHeld: () => void;
  forgetUnreadable: () => void;
}

const KEY = "thresh-v1";
let failed = false;
const storage: StateStorage = {
  getItem: (k) => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(k);
      if (raw !== null) JSON.parse(raw);
      return raw;
    } catch {
      // Cut short by a crash or a full disk. Keep what is there for rescue, and start again instead of loading forever.
      try { if (raw) localStorage.setItem(`${k}-damaged`, raw); } catch { /* no room to keep it */ }
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
      if (failed) { failed = false; useStore.setState({ saveFailed: false }); }
    } catch {
      if (!failed) { failed = true; queueMicrotask(() => useStore.setState({ saveFailed: true })); }
    }
  },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* nothing saved, nothing to remove */ } },
};

/** What to say after a change. The first save that fails must not be followed by "added". */
export const ifSaved = (text: string) => (failed ? "Not saved. This browser is full or in private mode" : text);

/** Which business this tab has open. Two tabs can work on two businesses. */
const TAB = "thresh-open";
/** A setup somebody has started and not finished. */
export const SETUP_DRAFT = "thresh-setup";
const openInTab = () => { try { return sessionStorage.getItem(TAB); } catch { return null; } };

/** Earlier versions kept a plain list. */
const readGone = (g: unknown): Gone => (Array.isArray(g) ? Object.fromEntries(g.map((id) => [String(id), 0])) : { ...(g as Gone | undefined) });
type Saved = Pick<State, "workspaces" | "activeId" | "sync" | "gone" | "account" | "held" | "unreadable">;
const idOf = (w: unknown) => (typeof w === "object" && w !== null && "id" in w ? String(w.id) : "");

/** Keep every workspace that still reads correctly. Put the rest aside so nothing is silently lost. */
export function readSaved(saved: unknown): Saved {
  const s = (saved ?? {}) as Partial<State>;
  const workspaces: Record<string, Workspace> = {};
  const sync = { ...s.sync };
  const unreadable: unknown[] = [];
  // Ones put aside earlier get another chance, in case an update has raised a limit since.
  for (const w of [...(s.unreadable ?? []), ...Object.values(s.workspaces ?? {})]) {
    const ok = workspaceSchema.safeParse(w);
    if (ok.success) { workspaces[ok.data.id] ??= ok.data; continue; }
    unreadable.push(w);
    // Forget that the account copy was ever fetched, so it is fetched again.
    delete sync[idOf(w)];
  }
  const activeId = s.activeId && workspaces[s.activeId] ? s.activeId : Object.keys(workspaces)[0] ?? null;
  const held = Object.fromEntries(Object.entries(s.held ?? {}).map(([k, h]) => [k, { ...h, gone: readGone(h.gone) }]));
  return { workspaces, activeId, sync, gone: readGone(s.gone), account: s.account ?? null, held, unreadable: unreadable.slice(-20) };
}

/** Remembers the account's copy before the first change on top of it, so a later merge knows who changed what. */
const withBase = (sync: State["sync"], before: Workspace | undefined): State["sync"] => {
  const mark = before && sync[before.id];
  return !mark || mark.base || before.updatedAt > mark.pushedAt ? sync : { ...sync, [before.id]: { ...mark, base: before } };
};
const pick = <T>(all: Record<string, T>, keep: (id: string, v: T) => boolean) => Object.fromEntries(Object.entries(all).filter(([id, v]) => keep(id, v)));
/** Has changes the account has not seen. */
export const isChanged = (w: Workspace, mark?: SyncMark) => !w.example && (!mark || w.updatedAt > mark.pushedAt);

/** Everything of the account that was open here, so nothing seems to vanish when its owner comes back. */
function holdBack(s: Pick<State, "workspaces" | "sync" | "gone">): Held | null {
  const workspaces = pick(s.workspaces, (_, w) => !w.example);
  return Object.keys(workspaces).length || Object.keys(s.gone).length ? { workspaces, sync: s.sync, gone: s.gone } : null;
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      workspaces: {}, activeId: null, sync: {}, gone: {}, account: null, saveFailed: false, refusals: 0, held: {}, unreadable: [],
      add: (w) => {
        const ok = workspaceSchema.safeParse(w);
        if (!ok.success) { set((x) => ({ refusals: x.refusals + 1 })); return false; }
        set((s) => ({ workspaces: { ...s.workspaces, [w.id]: w }, activeId: w.id }));
        return true;
      },
      edit: (fn, id) => {
        const s = get();
        const at = id ?? s.activeId;
        const w = at ? s.workspaces[at] : undefined;
        if (!w) return false;
        const next = { ...w, ...fn(w), id: w.id, updatedAt: Math.max(Date.now(), w.updatedAt + 1) };
        // Anything that could not be read back would take the whole business with it at the next visit.
        const ok = workspaceSchema.safeParse(next);
        if (!ok.success) { set((x) => ({ refusals: x.refusals + 1 })); return false; }
        set({ workspaces: { ...s.workspaces, [w.id]: next }, sync: withBase(s.sync, w) });
        return true;
      },
      remove: (id) =>
        set((s) => {
          const w = s.workspaces[id];
          const workspaces = pick(s.workspaces, (k) => k !== id);
          return {
            workspaces, sync: pick(s.sync, (k) => k !== id),
            // Signed in, even a first upload still on its way has to be undone.
            gone: w && !w.example && (s.sync[id] || s.account) ? { ...s.gone, [id]: s.sync[id]?.version ?? 0 } : s.gone,
            activeId: s.activeId === id ? Object.keys(workspaces)[0] ?? null : s.activeId,
          };
        }),
      open: (id) => set((s) => (s.workspaces[id] ? { activeId: id } : s)),
      importAll: (list) =>
        set((s) => ({
          // Later than anything there now, whatever this device's clock says, or the account's copy would win.
          workspaces: { ...s.workspaces, ...Object.fromEntries(list.map((w) => [w.id, { ...w, updatedAt: Math.max(Date.now(), (s.workspaces[w.id]?.updatedAt ?? 0) + 1, (s.sync[w.id]?.pushedAt ?? 0) + 1) }])) },
          sync: list.reduce((sync, w) => withBase(sync, s.workspaces[w.id]), s.sync),
          // Bringing one back cancels a deletion that has not been sent yet.
          gone: pick(s.gone, (id) => !list.some((w) => w.id === id)),
          activeId: list[0]?.id ?? s.activeId,
        })),
      settle: (w, mark) =>
        set((s) => ({ workspaces: { ...s.workspaces, [w.id]: w }, sync: { ...s.sync, [w.id]: mark }, activeId: s.activeId ?? w.id })),
      pushed: (sent, version) =>
        set((s) => {
          const now = s.workspaces[sent.id];
          // Deleted while it was on its way: what has to go is the version that just arrived.
          if (!now) return sent.id in s.gone ? { gone: { ...s.gone, [sent.id]: version } } : s;
          return { sync: { ...s.sync, [sent.id]: { version, pushedAt: sent.updatedAt, ...(now.updatedAt > sent.updatedAt && { base: sent }) } } };
        }),
      resend: (id) => set((s) => ({ sync: pick(s.sync, (k) => k !== id) })),
      drop: (id) =>
        set((s) => {
          const workspaces = pick(s.workspaces, (k) => k !== id);
          return { workspaces, sync: pick(s.sync, (k) => k !== id), activeId: s.activeId === id ? Object.keys(workspaces)[0] ?? null : s.activeId };
        }),
      settleGone: (id) => set((s) => ({ gone: pick(s.gone, (g) => g !== id) })),
      enterAccount: (id) =>
        set((s) => {
          if (s.account === id) return s;
          const held = { ...s.held };
          const back = held[id];
          delete held[id];
          // Work made without an account comes along with whoever signs in. Another account's does not.
          let mine: Held = { workspaces: s.workspaces, sync: s.sync, gone: s.gone };
          if (s.account) {
            const theirs = holdBack(s);
            if (theirs) held[s.account] = theirs;
            mine = { workspaces: pick(s.workspaces, (_, w) => !!w.example), sync: {}, gone: {} };
          }
          const workspaces = { ...mine.workspaces, ...back?.workspaces };
          return {
            account: id, held, workspaces, sync: { ...mine.sync, ...back?.sync }, gone: { ...mine.gone, ...back?.gone },
            activeId: s.activeId && workspaces[s.activeId] ? s.activeId : Object.keys(back?.workspaces ?? workspaces)[0] ?? null,
          };
        }),
      leaveAccount: () => {
        // A half-finished setup can hold a business name and its prices.
        try { sessionStorage.removeItem(SETUP_DRAFT); } catch { /* nothing kept, nothing to clear */ }
        set((s) => {
          const workspaces = pick(s.workspaces, (_, w) => !!w.example);
          return { workspaces, sync: {}, gone: {}, account: null, unreadable: [], activeId: Object.keys(workspaces)[0] ?? null };
        });
      },
      detach: () =>
        set((s) => {
          const theirs = s.account ? holdBack(s) : null;
          return { account: null, sync: {}, gone: {}, held: theirs ? { ...s.held, [s.account!]: theirs } : s.held };
        }),
      forgetHeld: () => set({ held: {} }),
      forgetUnreadable: () => set({ unreadable: [] }),
    }),
    {
      name: KEY,
      version: 1,
      storage: createJSONStorage(() => storage),
      skipHydration: true,
      partialize: ({ workspaces, activeId, sync, gone, account, held, unreadable }) => ({ workspaces, activeId, sync, gone, account, held, unreadable }),
      merge: (saved, current) => {
        const read = readSaved(saved);
        const open = current.activeId ?? openInTab();
        return { ...current, ...read, activeId: open && read.workspaces[open] ? open : read.activeId };
      },
    },
  ),
);

let listening = false;
function startStore() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  void useStore.persist.rehydrate();
  const remember = (id: string | null) => { try { if (id) sessionStorage.setItem(TAB, id); } catch { /* only a convenience */ } };
  remember(useStore.getState().activeId);
  useStore.subscribe((now, before) => { if (now.activeId !== before.activeId) remember(now.activeId); });
  // Another tab saved: take its version, or the last tab to type would wipe out the other's work.
  window.addEventListener("storage", (e) => { if (e.key === KEY) void useStore.persist.rehydrate(); });
}

/** False on the server and until the saved data has been read. */
export function useReady(): boolean {
  return useSyncExternalStore(
    (notify) => { const off = useStore.persist.onFinishHydration(notify); startStore(); return off; },
    () => useStore.persist.hasHydrated(),
    () => false,
  );
}

let fallback: Workspace | undefined;
/** The open workspace. Screens inside the app shell only render once one exists. */
export const useWorkspace = (): Workspace =>
  useStore((s) => (s.activeId && s.workspaces[s.activeId]) || (fallback ??= blankWorkspace()));
/** See State.edit. */
export const edit = (fn: (w: Workspace) => Partial<Workspace>, id?: string) => useStore.getState().edit(fn, id);
