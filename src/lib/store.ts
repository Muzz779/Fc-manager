"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { blankWorkspace, workspaceSchema, type Workspace } from "./workspace";

/** What the account copy looked like the last time we compared. Empty when nobody is signed in. */
export interface SyncMark { version: number; pushedAt: number }

interface State {
  workspaces: Record<string, Workspace>;
  activeId: string | null;
  sync: Record<string, SyncMark>;
  /** Whose account the synced copies belong to. */
  account: string | null;
  /** Deleted here, not yet deleted from the account. */
  gone: string[];
  /** Set when the browser refuses to save, so we can say so instead of losing work. */
  saveFailed: boolean;
  add: (w: Workspace) => void;
  /** Change the open workspace. */
  edit: (fn: (w: Workspace) => Partial<Workspace>) => void;
  remove: (id: string) => void;
  open: (id: string) => void;
  importAll: (list: Workspace[]) => void;
  /** Used by sync only. Does not mark the workspace as changed. */
  settle: (w: Workspace, mark: SyncMark) => void;
  /** The account now holds what we sent. Leaves the workspace alone, as it may have changed since. */
  pushed: (id: string, mark: SyncMark) => void;
  /** Deleted on another device. */
  drop: (id: string) => void;
  setAccount: (id: string | null) => void;
  settleGone: (id: string) => void;
  clearAccount: () => void;
}

const KEY = "thresh-v1";
let failed = false;
const storage: StateStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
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

/** Keep every workspace that still reads correctly. Park the rest so nothing is silently lost. */
export function readSaved(saved: unknown): Pick<State, "workspaces" | "activeId" | "sync" | "gone" | "account"> {
  const s = (saved ?? {}) as Partial<State>;
  const workspaces: Record<string, Workspace> = {};
  const broken: unknown[] = [];
  for (const w of Object.values(s.workspaces ?? {})) {
    const ok = workspaceSchema.safeParse(w);
    if (ok.success) workspaces[ok.data.id] = ok.data;
    else broken.push(w);
  }
  if (broken.length) storage.setItem(`${KEY}-unreadable`, JSON.stringify(broken));
  const activeId = s.activeId && workspaces[s.activeId] ? s.activeId : Object.keys(workspaces)[0] ?? null;
  return { workspaces, activeId, sync: s.sync ?? {}, gone: s.gone ?? [], account: s.account ?? null };
}

export const useStore = create<State>()(
  persist(
    (set) => ({
      workspaces: {}, activeId: null, sync: {}, gone: [], account: null, saveFailed: false,
      add: (w) => set((s) => ({ workspaces: { ...s.workspaces, [w.id]: w }, activeId: w.id })),
      edit: (fn) =>
        set((s) => {
          const w = s.activeId ? s.workspaces[s.activeId] : undefined;
          if (!w) return s;
          const next = { ...w, ...fn(w), id: w.id, updatedAt: Math.max(Date.now(), w.updatedAt + 1) };
          // Anything that could not be read back would take the whole business with it at the next visit.
          const ok = workspaceSchema.safeParse(next);
          if (!ok.success) { console.error("A change was refused:", ok.error.issues[0]?.path.join(".")); return s; }
          return { workspaces: { ...s.workspaces, [w.id]: next } };
        }),
      remove: (id) =>
        set((s) => {
          const { [id]: _, ...workspaces } = s.workspaces;
          const { [id]: mark, ...sync } = s.sync;
          void _;
          return {
            workspaces, sync,
            gone: mark ? [...s.gone, id] : s.gone,
            activeId: s.activeId === id ? Object.keys(workspaces)[0] ?? null : s.activeId,
          };
        }),
      open: (id) => set((s) => (s.workspaces[id] ? { activeId: id } : s)),
      importAll: (list) =>
        set((s) => ({
          workspaces: { ...s.workspaces, ...Object.fromEntries(list.map((w) => [w.id, w])) },
          activeId: list[0]?.id ?? s.activeId,
        })),
      settle: (w, mark) =>
        set((s) => ({ workspaces: { ...s.workspaces, [w.id]: w }, sync: { ...s.sync, [w.id]: mark }, activeId: s.activeId ?? w.id })),
      pushed: (id, mark) => set((s) => (s.workspaces[id] ? { sync: { ...s.sync, [id]: mark } } : s)),
      drop: (id) =>
        set((s) => {
          const workspaces = Object.fromEntries(Object.entries(s.workspaces).filter(([k]) => k !== id));
          const sync = Object.fromEntries(Object.entries(s.sync).filter(([k]) => k !== id));
          return { workspaces, sync, activeId: s.activeId === id ? Object.keys(workspaces)[0] ?? null : s.activeId };
        }),
      setAccount: (account) => set({ account }),
      settleGone: (id) => set((s) => ({ gone: s.gone.filter((g) => g !== id) })),
      clearAccount: () =>
        set((s) => {
          const workspaces = Object.fromEntries(Object.entries(s.workspaces).filter(([id]) => !s.sync[id]));
          return { workspaces, sync: {}, gone: [], account: null, activeId: Object.keys(workspaces)[0] ?? null };
        }),
    }),
    {
      name: KEY,
      version: 1,
      storage: createJSONStorage(() => storage),
      skipHydration: true,
      partialize: ({ workspaces, activeId, sync, gone, account }) => ({ workspaces, activeId, sync, gone, account }),
      merge: (saved, current) => ({ ...current, ...readSaved(saved) }),
    },
  ),
);

let listening = false;
function startStore() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  void useStore.persist.rehydrate();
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
export const edit = (fn: (w: Workspace) => Partial<Workspace>) => useStore.getState().edit(fn);
