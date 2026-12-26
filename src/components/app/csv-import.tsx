"use client";
import { useState } from "react";
import { Button, Choice, Dialog, Note } from "@/components/ui";
import { readCsv, type CsvRow } from "@/lib/csv";
import { count, number, shortDate } from "@/lib/format";

const PROBLEM = {
  empty: "That file is empty.",
  "no-header": "No date and cost columns found. Export a report split by day, with cost and results, as CSV.",
  "no-rows": "The columns are there, but no dates could be read. Export it split by day.",
};

/** Files are read in the browser and never uploaded. */
export function CsvImport({ open, onClose, onRows, eventMany }: { open: boolean; onClose: () => void; onRows: (rows: CsvRow[]) => void; eventMany: string }) {
  const [text, setText] = useState<string | null>(null);
  const [dayFirst, setDayFirst] = useState(false);
  const [tooBig, setTooBig] = useState(false);
  const result = text === null ? null : readCsv(text, { dayFirst });
  const ok = result && !("error" in result) ? result : null;
  const sum = (k: "cost" | "clicks" | "conversions") => ok!.rows.reduce((t, r) => t + r[k], 0);
  const close = () => { setText(null); setTooBig(false); onClose(); };
  return (
    <Dialog open={open} onClose={close} title="Import results">
      <p>In Google Ads or Meta Ads Manager, open the campaign, split the report by day, and download it as CSV. The file stays on your device.</p>
      <label className="mt-4 block rounded-ctl border border-dashed border-edge p-5 text-center hover:bg-inset has-focus-visible:outline-3 has-focus-visible:outline-blue">
        <span className="link font-[650]">Choose a CSV file</span>
        <input type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (file.size > 3e6) return setTooBig(true);
          setTooBig(false);
          const buf = await file.arrayBuffer();
          // Google's Excel-friendly export is UTF-16.
          const [a, b] = new Uint8Array(buf);
          setText(new TextDecoder(a === 0xff && b === 0xfe ? "utf-16le" : "utf-8").decode(buf));
        }} />
      </label>
      {tooBig && <Note kind="bad" className="mt-4">That file is over 3 MB. Export one campaign at a time.</Note>}
      {result && "error" in result && <Note kind="bad" className="mt-4">{PROBLEM[result.error]}</Note>}
      {ok && (
        <div className="mt-5 space-y-4">
          <p><strong>{count(ok.rows.length, "day", "days")}</strong>, {shortDate(ok.rows[0].date, true)} to {shortDate(ok.rows.at(-1)!.date, true)}: {number(sum("cost"))} spent, {number(sum("clicks"))} clicks, {number(sum("conversions"))} {eventMany}.</p>
          {ok.ambiguousDates && <Choice legend="These dates could be read two ways" value={dayFirst ? "d" : "m"} onChange={(v) => setDayFirst(v === "d")} options={[{ id: "m", label: "Month first" }, { id: "d", label: "Day first" }]} />}
          {!ok.columns.conversions && <Note kind="warn">There is no results column, so {eventMany} will be zero. Add “Conversions” or “Results” to the report and export again.</Note>}
          <p className="type-small text-soft">“{ok.columns.cost}” is read as money{ok.columns.conversions ? ` and “${ok.columns.conversions}” as ${eventMany}` : ""}. Days you already logged are replaced.</p>
          <div className="flex gap-3"><Button onClick={() => { onRows(ok.rows.map((r) => ({ ...r, conversions: Math.round(r.conversions) }))); close(); }}>Import</Button><Button look="plain" onClick={close}>Cancel</Button></div>
        </div>
      )}
    </Dialog>
  );
}
