"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Account } from "@/components/app/account";
import { CurrencyField, RATE_NOTE, StoryFields } from "@/components/app/details";
import { Button, Dialog, Field, Input, Note, PageHead, useToast } from "@/components/ui";
import { download } from "@/lib/download";
import { slug } from "@/lib/links";
import { edit, useStore } from "@/lib/store";
import { backupSchema, today, type Workspace } from "@/lib/workspace";

export function Settings() {
  const { workspaces, activeId, importAll, remove } = useStore();
  const w = activeId ? workspaces[activeId] : undefined;
  const router = useRouter();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const patch = (p: Partial<Workspace>) => edit(() => p);
  const list = Object.values(workspaces);

  async function read(file: File) {
    setImportError(null);
    if (file.size > 10e6) return setImportError("That file is over 10 MB, so it is not one of our backups.");
    let data: unknown;
    try { data = JSON.parse(await file.text()); } catch { return setImportError("That is not a Thresh backup. Look for a file called thresh-backup, ending in .json."); }
    const ok = backupSchema.safeParse(data);
    if (!ok.success) return setImportError("This backup is damaged or from another app, so nothing was changed.");
    if (!ok.data.workspaces.length) return setImportError("This backup is empty.");
    const before = useStore.getState().workspaces;
    const clash = ok.data.workspaces.filter((x) => before[x.id]);
    importAll(ok.data.workspaces.map((x) => ({ ...x, updatedAt: Date.now() })));
    toast(`Restored ${ok.data.workspaces.map((x) => x.name).join(", ")}`, clash.length ? { label: "Undo", run: () => importAll(clash.map((x) => ({ ...before[x.id], updatedAt: Date.now() }))) } : undefined);
  }

  return (
    <>
      <PageHead title="Settings" />
      <div className="space-y-6">
        {w && (
          <section aria-labelledby="s-biz" className="panel p-5 sm:p-8">
            <h2 id="s-biz" className="type-head mb-5">{w.name}</h2>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Name">{(p) => <Input key={w.id} {...p} maxLength={80} defaultValue={w.name} onBlur={(e) => { const name = e.target.value.trim(); if (name) patch({ name }); else e.target.value = w.name; }} />}</Field>
              <CurrencyField w={w} onChange={patch} />
            </div>
            <p className="type-small mt-3 text-soft">Changing the currency relabels amounts you have typed. It does not convert them. {RATE_NOTE}</p>
          </section>
        )}
        {w && (
          <section id="story" aria-labelledby="s-story" className="panel p-5 sm:p-8">
            <h2 id="s-story" className="type-head">What the Studio knows</h2>
            <p className="mb-5 mt-1 text-soft">Drafts can only be as specific as this.</p>
            <StoryFields key={w.id} full w={w} onChange={patch} />
          </section>
        )}
        <Account />
        <section aria-labelledby="s-data" className="panel p-5 sm:p-8">
          <h2 id="s-data" className="type-head">Backups</h2>
          <p className="measure mt-1 text-soft">Clearing your browser data deletes anything that only lives here. Keep a copy, or use one to move to another device.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button look="plain" disabled={!list.length} onClick={() => { download(`thresh-backup-${today()}.json`, JSON.stringify({ app: "thresh", version: 1, workspaces: list }, null, 1), "application/json"); toast("Backup downloaded"); }}>Download a backup</Button>
            <label className="inline-flex min-h-11 items-center rounded-ctl border border-edge bg-panel px-4 font-[650] hover:border-ink hover:bg-inset has-focus-visible:outline-3 has-focus-visible:outline-blue">
              Restore from a backup
              <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(f); }} />
            </label>
          </div>
          {importError && <Note kind="bad" className="mt-4"><span role="alert">{importError}</span></Note>}
        </section>
        {w && (
          <section aria-labelledby="s-del" className="px-1 pt-4">
            <h2 id="s-del" className="type-sub">Delete {w.name}</h2>
            <p className="mb-3 text-soft">Its numbers, bets, copy and links go with it.</p>
            <Button look="danger" onClick={() => setDeleting(true)}>Delete {w.name}</Button>
          </section>
        )}
      </div>
      {w && (
        <Dialog open={deleting} onClose={() => setDeleting(false)} title={`Delete ${w.name}?`}>
          <p>This removes {w.bets.length ? `${w.bets.length} bet${w.bets.length === 1 ? "" : "s"} and everything else` : "everything"} saved for {w.name}. This cannot be undone.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button look="danger" onClick={() => {
              remove(w.id);
              setDeleting(false);
              router.push("/app");
              toast(`Deleted ${w.name}`);
            }}>Delete it</Button>
            <Button look="plain" onClick={() => { download(`thresh-backup-${slug(w.name) || "business"}-${today()}.json`, JSON.stringify({ app: "thresh", version: 1, workspaces: [w] }, null, 1), "application/json"); }}>Download a copy first</Button>
            <Button look="quiet" onClick={() => setDeleting(false)}>Keep it</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
