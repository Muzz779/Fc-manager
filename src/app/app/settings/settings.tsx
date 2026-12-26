"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Account } from "@/components/app/account";
import { CurrencyField, RATE_NOTE, StoryFields, type Change } from "@/components/app/details";
import { Button, Dialog, Field, Input, Note, PageHead, useToast } from "@/components/ui";
import { download } from "@/lib/download";
import { slug } from "@/lib/links";
import { edit, useStore } from "@/lib/store";
import { backupSchema, today } from "@/lib/workspace";

export function Settings() {
  const { workspaces, activeId, importAll, remove, unreadable, forgetUnreadable, held, forgetHeld } = useStore();
  const w = activeId ? workspaces[activeId] : undefined;
  const router = useRouter();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const [dropping, setDropping] = useState<"held" | "unreadable" | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const patch = (p: Change) => edit(typeof p === "function" ? p : () => p, w?.id);
  // The examples can be opened again at any time, so they only count when there is nothing else.
  const own = Object.values(workspaces).filter((x) => !x.example);
  const list = own.length ? own : Object.values(workspaces);

  async function read(file: File) {
    setImportError(null);
    if (file.size > 100e6) return setImportError("That file is over 100 MB, so it is not one of our backups.");
    let data: unknown;
    try { data = JSON.parse(await file.text()); } catch { return setImportError("That is not a Thresh backup. Look for a file called thresh-backup, ending in .json."); }
    const ok = backupSchema.safeParse(data);
    if (!ok.success) return setImportError("This backup is damaged or from another app, so nothing was changed.");
    if (!ok.data.workspaces.length) return setImportError("This backup is empty.");
    const before = useStore.getState().workspaces;
    const clash = ok.data.workspaces.filter((x) => before[x.id]);
    importAll(ok.data.workspaces);
    toast(`Restored ${ok.data.workspaces.map((x) => x.name).join(", ")}`, clash.length ? { label: "Undo", run: () => importAll(clash.map((x) => before[x.id])) } : undefined);
  }

  return (
    <>
      <PageHead field="dusk" title="Settings" />
      <div className="">
        {w && (
          <section aria-labelledby="s-biz" className="ledger">
            <h2 id="s-biz" className="type-title mb-5">{w.name}</h2>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field label="Name">{(p) => <Input key={`${w.id} ${w.name}`} {...p} maxLength={80} defaultValue={w.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== w.name) patch({ name }); else e.target.value = w.name; }} />}</Field>
              <CurrencyField w={w} onChange={patch} />
            </div>
            <p className="type-small mt-3 text-soft">Changing the currency relabels amounts you have typed. It does not convert them. {RATE_NOTE}</p>
          </section>
        )}
        {w && (
          <section id="story" aria-labelledby="s-story" className="ledger">
            <h2 id="s-story" className="type-title mb-2">What the Studio knows</h2>
            <p className="mb-5 mt-1 text-soft">Drafts can only be as specific as this.</p>
            <StoryFields key={w.id} full w={w} onChange={patch} />
          </section>
        )}
        <Account />
        <section aria-labelledby="s-data" className="ledger">
          <h2 id="s-data" className="type-title mb-2">Backups</h2>
          <p className="measure mt-1 text-soft">Clearing your browser data deletes anything that only lives here. Keep a copy, or use one to move to another device.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button look="plain" disabled={!list.length} onClick={() => { download(`thresh-backup-${today()}.json`, JSON.stringify({ app: "thresh", version: 1, workspaces: list }, null, 1), "application/json"); toast("Backup downloaded"); }}>Download a backup</Button>
            <label className="inline-flex min-h-11 items-center rounded-full border-2 border-ink px-6 min-h-13! font-[700] transition-colors hover:bg-ink hover:text-page has-focus-visible:outline-3 has-focus-visible:outline-act">
              Restore from a backup
              <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(f); }} />
            </label>
          </div>
          {unreadable.length > 0 && (
            <Note kind="warn" className="mt-5">
              <p><strong>{unreadable.length === 1 ? "One business" : `${unreadable.length} businesses`} could not be opened.</strong> The saved copy is damaged, or came from a newer version. If you have an account, the last copy saved to it has been fetched again. The damaged copy is still here, so nothing has been thrown away.</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button look="plain" small onClick={() => download(`thresh-damaged-${today()}.json`, JSON.stringify(unreadable, null, 1), "application/json")}>Download the damaged copy</Button>
                <Button look="quiet" small onClick={() => setDropping("unreadable")}>Remove it</Button>
              </div>
            </Note>
          )}
          {Object.keys(held).length > 0 && (
            <Note kind="warn" className="mt-5">
              <p><strong>This browser holds work from another account.</strong> That account was not signed out from here, so its businesses were put aside. They come back when it signs in here again. Nobody else can open it from Thresh.</p>
              <Button look="quiet" small className="mt-2" onClick={() => setDropping("held")}>Remove it</Button>
            </Note>
          )}
          {importError && <Note kind="bad" className="mt-4"><span role="alert">{importError}</span></Note>}
        </section>
        {w && (
          <section aria-labelledby="s-del" className="ledger">
            <h2 id="s-del" className="type-title mb-3">Delete {w.name}</h2>
            <p className="mb-3 text-soft">Its numbers, bets, copy and links go with it.</p>
            <Button look="danger" onClick={() => setDeleting(true)}>Delete {w.name}</Button>
          </section>
        )}
      </div>
      <Dialog open={!!dropping} onClose={() => setDropping(null)} title={dropping === "held" ? "Remove the other account's work?" : "Remove the damaged copy?"}>
        <p>{dropping === "held" ? "Changes that never reached that account will be lost for good. What it had already saved is safe." : "Download it first if there is any chance you want it. This cannot be undone."}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button look="danger" onClick={() => { if (dropping === "held") forgetHeld(); else forgetUnreadable(); setDropping(null); toast("Removed"); }}>Remove it</Button>
          <Button look="plain" onClick={() => setDropping(null)}>Keep it</Button>
        </div>
      </Dialog>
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
