"use client";
import Link from "next/link";
import { channelById } from "@/lib/engine/channels";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Preview } from "@/components/app/preview";
import { useAi } from "@/components/app/use-ai";
import { Button, ButtonLink, CopyButton, Dialog, Field, Input, Note, PageHead, Textarea, useToast } from "@/components/ui";
import { cx } from "@/lib/cx";
import { edit, useStore, useWorkspace } from "@/lib/store";
import { buildPrompt, parseAnswer, SYSTEM_RULES } from "@/lib/studio/brief";
import { checkText, duplicates } from "@/lib/studio/check";
import { formatsFor, textLength, type FieldDef, type FormatDef } from "@/lib/studio/formats";

export function Studio() {
  const w = useWorkspace();
  const router = useRouter();
  const list = formatsFor(w.model);
  const asked = useSearchParams().get("format");
  const format = list.find((f) => f.id === asked) ?? list[0];
  return (
    <>
      <PageHead title="Studio">Write it to fit. Limits are the platforms&apos; own, and claims you may have to prove get flagged.</PageHead>
      <nav aria-label="Formats" className="full field-wait -mt-8 mb-10 pb-8 sm:-mt-12"><div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:-ml-1 sm:flex-wrap sm:px-0">
        {list.map((f) => (
          <button key={f.id} type="button" aria-pressed={f.id === format.id} onClick={() => router.replace(`/app/studio?format=${f.id}`, { scroll: false })}
            className={cx("shrink-0 rounded-full px-5 py-2.5 font-[700] transition-colors duration-200", f.id === format.id ? "bg-ink text-page" : "bg-inset hover:bg-warn-bg")}>
            {f.name}{w.copy[f.id] && Object.values(w.copy[f.id].fields).flat().some((t) => t.trim()) && <span aria-label="started" className="ml-2 inline-block size-2 rounded-full bg-wheat align-middle" />}
          </button>
        ))}
      </div></nav>
      <Editor key={`${w.id}-${format.id}`} format={format} />
    </>
  );
}

function Editor({ format }: { format: FormatDef }) {
  const w = useWorkspace();
  const toast = useToast();
  const ai = useAi();
  const saved = w.copy[format.id] ?? { goal: "", fields: {} };
  const [pasting, setPasting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  type Draft = typeof saved;
  // Bound to this business and format, because drafts and Undo can arrive after you have moved on.
  const put = (change: (now: Draft) => Partial<Draft>) =>
    edit((x) => { const now = x.copy[format.id] ?? { goal: "", fields: {} }; return { copy: { ...x.copy, [format.id]: { ...now, ...change(now) } } }; }, w.id);
  /** `before` is what was here when the drafts were asked for. Anything typed since is left alone. */
  const fill = (fields: Record<string, string[]>, before: Draft["fields"]) => {
    const now = useStore.getState().workspaces[w.id]?.copy[format.id]?.fields ?? {};
    const text = (v?: string[]) => (v ?? []).join("\n").trim();
    const fresh = Object.fromEntries(Object.entries(fields).filter(([k]) => text(now[k]) === text(before[k])));
    const kept = Object.keys(fields).length - Object.keys(fresh).length;
    put((d) => ({ fields: { ...d.fields, ...fresh } }));
    toast(kept ? "Drafts added, except where you had started typing. Check every fact." : "Drafts added. Check every fact before you use them.", {
      label: "Undo", run: () => put((d) => ({ fields: { ...d.fields, ...Object.fromEntries(Object.keys(fresh).map((k) => [k, before[k] ?? []])) } })),
    });
  };
  const brief = { name: w.name, offer: w.offer, audience: w.audience, proof: w.proof, customerWords: w.customerWords, avoid: w.avoid, goal: saved.goal };
  const thin = [!w.offer.trim() && "what you sell", !w.proof.trim() && "what you can prove", !w.customerWords.trim() && "words customers use"].filter(Boolean) as string[];
  const written = Object.values(saved.fields).flat().filter((t) => t.trim()).length;

  async function write() {
    setBusy(true);
    setProblem(null);
    const before = saved.fields;
    try {
      const res = await fetch("/api/ai/write", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ format: format.id, brief }) });
      const data = (await res.json().catch(() => ({}))) as { fields?: Record<string, string[]>; error?: string };
      if (!res.ok || !data.fields) throw new Error(data.error ?? "The writer did not answer. Try again in a minute.");
      fill(data.fields, before);
    } catch (e) {
      setProblem(e instanceof TypeError ? "No connection. Your text is safe. Try again when you are back online." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid items-start gap-12 xl:grid-cols-[1fr_27rem]">
      <div className="space-y-12">
        <section aria-label="Brief" className="border-b-2 border-ink pb-10">
          <Field label="What should the reader do?" help="One action. Call, wishlist, order, reply.">
            {(p) => <Input {...p} maxLength={300} value={saved.goal} onChange={(e) => put(() => ({ goal: e.target.value }))} />}
          </Field>
          {thin.length > 0 && (
            <p className="type-small mt-3 text-soft">Drafts will be vague until you add {thin.length > 1 ? `${thin.slice(0, -1).join(", ")} and ${thin.at(-1)}` : thin[0]}. <Link href="/app/settings#story" className="link">Add it</Link></p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {ai === "on" && <Button onClick={write} disabled={busy} aria-busy={busy}>{busy ? "Writing, about 20 seconds" : written ? "Write new drafts" : "Write first drafts"}</Button>}
            <CopyButton small={false} look={ai === "on" ? "plain" : "main"} label="Copy a prompt for any AI chat" done="Copied. Paste it into your AI chat"
              text={() => `${SYSTEM_RULES}\n\n${buildPrompt(format, brief, true)}`} />
            <Button look="plain" onClick={() => setPasting(true)}>Paste its answer</Button>
          </div>
          {ai === "sign-in" && <p className="type-small mt-3 text-soft"><Link href="/app/settings#account" className="link">Sign in</Link> to have drafts written here.</p>}
          {problem && <Note kind="bad" className="mt-4"><span role="alert">{problem}</span></Note>}
        </section>
        {format.fields.map((f) => <FieldEditor key={f.key} field={f} format={format} values={saved.fields[f.key] ?? []} onChange={(v) => put((d) => ({ fields: { ...d.fields, [f.key]: v } }))} />)}
        <section aria-labelledby="rules">
          <h2 id="rules" className="type-head">What works in this format</h2>
          <ul className="measure mt-2 list-disc space-y-1.5 pl-5">{format.rules.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>
      </div>
      <aside aria-label="Preview" className="field-go p-6 sm:p-8 xl:sticky xl:top-24">
        <h2 className="type-head mb-4 text-title">Roughly how it looks</h2>
        <Preview format={format} fields={saved.fields} name={w.name} site={w.site} />
        <div className="mt-4 flex flex-wrap gap-2">
          <CopyButton label="Copy everything" disabled={!written} text={() => format.fields.map((f) => {
            const t = (saved.fields[f.key] ?? []).filter((x) => x.trim());
            return t.length ? `${f.label}\n${t.join(f.multiline ? "\n\n" : "\n")}` : "";
          }).filter(Boolean).join("\n\n")} />
          {channelById(format.channel).models.includes(w.model) && <ButtonLink look="plain" small href={`/app/bets/new?channel=${format.channel}`}>Test it as a bet</ButtonLink>}
        </div>
      </aside>
      <PasteDialog open={pasting} onClose={() => setPasting(false)} format={format} onFields={(f) => fill(f, saved.fields)} />
    </div>
  );
}

function FieldEditor({ field, format, values, onChange }: { field: FieldDef; format: FormatDef; values: string[]; onChange: (v: string[]) => void }) {
  const slots = Math.min(field.count, Math.max(field.min ?? 1, values.length, 1));
  const rows = Array.from({ length: slots }, (_, i) => values[i] ?? "");
  const repeats = useMemo(() => duplicates(rows), [rows]);
  const set = (i: number, text: string) => onChange(rows.map((r, k) => (k === i ? text : r)));
  const many = field.count > 1;
  return (
    <fieldset>
      <legend className="type-head">{field.label}</legend>
      <p id={`${field.key}-hint`} className="mt-0.5 text-soft">{field.hint}</p>
      <div className="mt-3 space-y-3">
        {rows.map((text, i) => {
          const issues = checkText(text, field, format);
          const n = textLength(text.trim(), format.id === "google-rsa");
          const over = n > field.max;
          const id = `${field.key}-${i}`;
          const props = { id, value: text, "aria-describedby": cx(`${id}-n`, `${field.key}-hint`, (issues.length > 0 || repeats.has(i)) && `${id}-issues`), "aria-label": many ? `${field.label}, version ${i + 1}` : field.label, "aria-invalid": (over && !field.soft) || issues.some((x) => x.level === "block") ? true : undefined, maxLength: 4000, onChange: (e: { target: { value: string } }) => set(i, e.target.value) };
          return (
            <div key={i}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">{field.multiline || field.max > 60 ? <Textarea rows={field.max > 500 ? 8 : field.multiline ? 3 : 2} {...props} /> : <Input {...props} />}</div>
                <span id={`${id}-n`} className={cx("type-small w-16 shrink-0 pt-2.5 text-right", over ? "font-[700] text-bad" : "text-soft")}>{n}<span aria-hidden>/</span><span className="sr-only"> of </span>{field.max}</span>
              </div>
              {(issues.length > 0 || repeats.has(i)) && (
                <ul id={`${id}-issues`} className="type-small mt-1.5 space-y-1">
                  {repeats.has(i) && <li className="text-warn">Same as another version. It wastes the slot.</li>}
                  {issues.map((x) => <li key={x.message} className={x.level === "block" ? "font-[620] text-bad" : "text-warn"}>{x.match ? `“${x.match}”: ` : ""}{x.message}.</li>)}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {slots < field.count && <Button look="quiet" small className="mt-2 -ml-3" onClick={() => onChange([...rows, ""])}>Add another</Button>}
    </fieldset>
  );
}

function PasteDialog({ open, onClose, format, onFields }: { open: boolean; onClose: () => void; format: FormatDef; onFields: (f: Record<string, string[]>) => void }) {
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const close = () => { setText(""); setBad(false); onClose(); };
  return (
    <Dialog open={open} onClose={close} title="Paste the answer">
      <form onSubmit={(e) => {
        e.preventDefault();
        const fields = parseAnswer(text, format);
        if (!fields) return setBad(true);
        onFields(fields);
        close();
      }}>
        <Field label="Everything the AI replied with" help="Extra chatter around it is fine." error={bad ? "No drafts found in that. Ask the AI to “reply with only the JSON” and paste again." : null}>
          {(p) => <Textarea {...p} rows={9} value={text} onChange={(e) => { setText(e.target.value); setBad(false); }} />}
        </Field>
        <div className="mt-5 flex gap-3"><Button type="submit" disabled={!text.trim()}>Add the drafts</Button><Button look="plain" onClick={close}>Cancel</Button></div>
      </form>
    </Dialog>
  );
}
