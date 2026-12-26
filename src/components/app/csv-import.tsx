"use client";
import { useState } from "react";
import { Button, Choice, Dialog, Note } from "@/components/ui";
import { parseNumber, readCsv, type CsvRow } from "@/lib/csv";
import { CURRENCIES } from "@/lib/data/currencies";
import { count, money, number, shortDate } from "@/lib/format";

const PROBLEM = {
  empty: "That file is empty.",
  "no-header": "No date and cost columns found. Export a report split by day, with cost and results, as CSV. If your account is not in English, set the report language to English and try again.",
  "not-daily": "Each row in this file covers several days, so it cannot show how the results built up. In Ads Manager choose Breakdown, By time, Day, then export again.",
  "no-rows": "The columns are there, but no dates could be read. Export it split by day.",
};

/** Files are read in the browser and never uploaded. */
export function CsvImport({ open, onClose, onRows, eventMany, currency, fx }: { open: boolean; onClose: () => void; onRows: (rows: CsvRow[]) => void; eventMany: string; /** What this business counts in, and its rate to the dollar. */ currency: string; fx: number }) {
  const [text, setText] = useState<string | null>(null);
  const [dayFirst, setDayFirst] = useState(false);
  const [decimal, setDecimal] = useState<"," | ".">();
  const [convert, setConvert] = useState(true);
  const [trust, setTrust] = useState(false);
  const [tooBig, setTooBig] = useState(false);
  const result = text === null ? null : readCsv(text, { dayFirst, decimal, trustResults: trust });
  const ok = result && !("error" in result) ? result : null;
  const theirs = ok?.currency && ok.currency !== currency ? CURRENCIES.find((c) => c.code === ok.currency) : undefined;
  const unknown = ok?.currency && ok.currency !== currency && !theirs ? ok.currency : null;
  const rate = theirs && convert ? fx / theirs.fx : 1;
  const rows = ok ? ok.rows.map((r) => ({ ...r, cost: Math.round(r.cost * rate * 100) / 100 })) : [];
  const sum = (k: "cost" | "clicks" | "conversions") => rows.reduce((t, r) => t + r[k], 0);
  const close = () => { setText(null); setDecimal(undefined); setConvert(true); setTrust(false); setTooBig(false); onClose(); };
  return (
    <Dialog open={open} onClose={close} title="Import results">
      <p>In Google Ads or Meta Ads Manager, open the campaign, split the report by day, and download it as CSV. The file stays on your device.</p>
      <label className="mt-4 block border-2 border-dashed border-edge p-8 text-center hover:bg-inset has-focus-visible:outline-3 has-focus-visible:outline-act">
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
      <div role="status">
      {tooBig && <Note kind="bad" className="mt-4">That file is over 3 MB. Export one campaign at a time.</Note>}
      {result && "error" in result && <Note kind="bad" className="mt-4">{PROBLEM[result.error]}</Note>}
      {ok && (
          <p className="mt-5"><strong>{count(ok.rows.length, "day", "days")}</strong>, {shortDate(ok.rows[0].date, true)} to {shortDate(ok.rows.at(-1)!.date, true)}: {money(sum("cost"), currency)} spent, {number(sum("clicks"))} clicks, {number(Math.round(sum("conversions") * 100) / 100)} {eventMany}.</p>
      )}
      </div>
      {ok && (
        <div className="mt-4 space-y-4">
          {ok.ambiguousDates && <Choice legend="These dates could be read two ways" value={dayFirst ? "d" : "m"} onChange={(v) => setDayFirst(v === "d")} options={[{ id: "m", label: "Month first" }, { id: "d", label: "Day first" }]} />}
          {ok.ambiguousNumbers && <Choice legend={`What does “${ok.ambiguousNumbers}” mean in this file?`} value={decimal ?? "auto"} onChange={(v) => setDecimal(v === "auto" ? undefined : v)}
            options={[{ id: "auto", label: number(parseNumber(ok.ambiguousNumbers)) }, { id: ok.ambiguousNumbers.includes(".") ? "." : ",", label: String(parseNumber(ok.ambiguousNumbers, ok.ambiguousNumbers.includes(".") ? "." : ",")) }]} />}
          {theirs && <Choice legend={`This file is in ${theirs.code}, and your business is in ${currency}`} value={convert ? "yes" : "no"} onChange={(v) => setConvert(v === "yes")} options={[{ id: "yes", label: `Convert to ${currency}` }, { id: "no", label: "Leave the figures as they are" }]} />}
          {unknown && <Note kind="warn">This file is in {unknown}, and your business is in {currency}. We have no rate for it, so the figures are read as {currency}. Convert them first.</Note>}
          {ok.notResults === "labelled" && <Note kind="warn">Some of this campaign&apos;s “results” are clicks or views, not {eventMany}, so they are left out. If you track {eventMany} in the ad account, add that column and export again. Otherwise type them in by hand.</Note>}
          {ok.notResults === "same-as-clicks" && <Choice legend="Results and clicks are the same every day. What are they?" value={trust ? "yes" : "no"} onChange={(v) => setTrust(v === "yes")} options={[{ id: "no", label: "Just clicks" }, { id: "yes", label: `Real ${eventMany}` }]} />}
          {!ok.columns.conversions && <Note kind="warn">There is no results column, so {eventMany} will be zero. Add “Conversions” or “Results” to the report and export again.</Note>}
          <p className="type-small text-soft">“{ok.columns.cost}” is read as money{ok.columns.conversions ? ` and “${ok.columns.conversions}” as ${eventMany}` : ""}. Days you already logged are replaced.</p>
          <div className="flex gap-3"><Button onClick={() => { onRows(rows); close(); }}>Import</Button><Button look="plain" onClick={close}>Cancel</Button></div>
        </div>
      )}
    </Dialog>
  );
}
