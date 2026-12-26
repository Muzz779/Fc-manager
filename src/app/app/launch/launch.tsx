"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Empty, Field, Input, Note } from "@/components/ui";
import { download } from "@/lib/download";
import { cx } from "@/lib/cx";
import { SOURCES } from "@/lib/data/sources";
import { LAUNCH, STEAM_EVENTS, addDays, daysBetween, missedFest, schedule, toIcs, type FixedEvent, type LaunchTask } from "@/lib/engine/launch";
import { count, shortDate } from "@/lib/format";
import { slug } from "@/lib/links";
import { edit, useWorkspace } from "@/lib/store";
import { today, type Workspace } from "@/lib/workspace";

type Row = { date: string } & ({ task: LaunchTask } | { event: FixedEvent });

export function LaunchPlan() {
  const w = useWorkspace();
  return <PlanScreen key={w.id} w={w} />;
}

const inRange = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= "2020-01-01" && d <= "2099-12-31";
/**
 * Typing a year goes through 0002, 0020 and 0202 on the way to 2027. The box keeps what is typed
 * and only a real date is saved, so nothing on the plan disappears halfway through.
 */
function DateField({ label, value, onChange }: { label: string; value?: string; onChange: (d: string | undefined) => void }) {
  const box = useRef<HTMLInputElement>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const typed = useRef(0);
  const [error, setError] = useState<string | null>(null);
  // The browser owns the text while someone types. Half a date, or a year on its way to 2027, is never saved.
  useEffect(() => { const el = box.current; if (el && document.activeElement !== el && el.value !== (value ?? "")) { el.value = value ?? ""; setError(null); } }, [value]);
  useEffect(() => () => clearTimeout(wait.current), []);
  // Leaving the box to press a button that sets the date must not flash an error first, nor move the button away.
  const complain = (text: string) => { wait.current = setTimeout(() => { const el = box.current; if (el && (el.validity.badInput || (el.value && !inRange(el.value)))) setError(text); }, 250); };
  const settle = (final: boolean) => {
    clearTimeout(wait.current);
    const el = box.current;
    if (!el) return;
    if (el.validity.badInput) return final ? complain("Finish the date, or clear it") : undefined;
    if (el.value && !inRange(el.value)) return final ? complain("Pick a year from 2020 to 2099") : undefined;
    setError(null);
    if (el.value !== (value ?? "")) onChange(el.value || undefined);
  };
  return (
    <Field label={label} className="w-56" error={error}>
      {(p) => <Input {...p} ref={box} type="date" min="2020-01-01" max="2099-12-31" defaultValue={value ?? ""}
        onKeyDown={() => { typed.current = Date.now(); }}
        // A date picked from the calendar is final. One being typed is given a moment.
        onChange={() => { setError(null); clearTimeout(wait.current); if (Date.now() - typed.current > 900) settle(false); else wait.current = setTimeout(() => settle(false), 900); }}
        onBlur={() => { typed.current = 0; settle(true); }} />}
    </Field>
  );
}

function PlanScreen({ w }: { w: Workspace }) {
  const day = today();
  const plan = LAUNCH[w.model];
  const date = w.launchDate;
  const setDate = (d: string | undefined) => edit(() => ({ launchDate: d }), w.id);
  const rows = useMemo<Row[]>(() => {
    if (!date) return [];
    const tasks: Row[] = schedule(w.model, date);
    const first = tasks[0].date;
    const events: Row[] = w.model === "steam" ? STEAM_EVENTS.filter((e) => e.end >= first && e.start <= addDays(date, 60) && e.end >= day).map((event) => ({ event, date: event.start })) : [];
    return [...tasks, ...events].sort((a, b) => a.date.localeCompare(b.date));
  }, [date, w.model, day]);
  const noFest = date && w.model === "steam" ? missedFest(date) : null;
  const clash = date && w.model === "steam" ? STEAM_EVENTS.find((e) => date >= e.start && date <= e.end && e.end !== e.start) : undefined;
  const out = !!date && date < day;
  const late = out ? [] : rows.filter((r) => "task" in r && !w.doneTasks.includes(r.task.id) && r.date < day);
  const left = date ? daysBetween(day, date) : 0;

  return (
    <>
      <header className={cx("full pb-10 pt-9 sm:pb-14 sm:pt-14", !date ? "field-wait" : !out && (clash || late.length >= 4) ? "field-stop" : "field-go")}>
        <h1 className={date ? "type-head text-title" : "type-poster"}>Launch plan</h1>
        {date && <p className="type-hero mt-3">{left > 0 ? `${count(left, "day", "days")} to go` : left === 0 ? "It is today" : `${count(-left, "day", "days")} ago`}</p>}
        <p className="measure mt-5 text-[1.2rem]">Work backwards from the day. Most launches are decided in the weeks nobody sees.</p>
        <div className="no-print mt-8 flex flex-wrap items-end gap-x-6 gap-y-4">
          <DateField label={plan.event} value={date} onChange={setDate} />
          {date && (
        <Button look="plain" onClick={() => download(`${slug(w.name) || "launch"}-plan.ics`, toIcs(`${w.name} launch`, w.id, rows.map((r) => "task" in r
          ? { id: r.task.id, date: r.date, title: r.task.title, notes: r.task.why } : { id: r.event.id, date: r.date, title: r.event.name, notes: r.event.note }), new Date()), "text/calendar")}>Add to my calendar</Button>
          )}
        </div>
      </header>
      {!date && (
        <div className="mt-8"><Empty title={w.model === "steam" ? "When does it come out?" : "When is your big day?"} action={<Button onClick={() => setDate(addDays(day, -plan.tasks[0].week * 7 + 7))}>Use the earliest comfortable date</Button>}>
          Pick a date and every task gets its own deadline. No date in mind? The full plan needs {count(-plan.tasks[0].week, "week", "weeks")}.
        </Empty></div>
      )}
      {!out && clash && <Note kind="bad" className="mt-6 !text-base"><strong>That date is inside the {clash.name}.</strong> {shortDate(clash.start)} to {shortDate(clash.end)}. {clash.note}</Note>}
      {date && late.length >= 4 && (
        <Note kind="warn" className="mt-6 !text-base"><strong>{late.length} tasks are already overdue.</strong> Moving the date costs you nothing today. Launching unprepared costs you the launch.</Note>
      )}
      {out && (
        <Note className="mt-6 !text-base"><strong>That day has passed.</strong> The work before it is history, so nothing there counts as overdue. What helps now is the list after it.{w.model === "steam" && " A real update is your next chance to be noticed, and Steam emails people who wishlisted when you run a sale of 20% or more."}</Note>
      )}
      {!out && noFest && <Note className="mt-6 !text-base">{noFest}</Note>}
      {date && (
        <ol className="mt-12 lg:mt-16">
          {rows.map((r, i) => {
            const isTask = "task" in r;
            const id = isTask ? r.task.id : r.event.id;
            const done = isTask && w.doneTasks.includes(id);
            const overdue = isTask && !done && r.date < day && !(out && r.date < date);
            const month = r.date.slice(0, 7) !== rows[i - 1]?.date.slice(0, 7);
            const source = isTask && r.task.source ? SOURCES[r.task.source] : undefined;
            const isDay = isTask && r.task.week === 0 && !rows.slice(0, i).some((x) => "task" in x && x.task.week === 0);
            return (
              <li key={id} className={cx(isDay && "field-go", month && !isDay && i > 0 && "mt-12", "lg:grid lg:grid-cols-[21rem_1fr] lg:gap-x-16")}>
                {month ? <h2 className={cx("type-title pb-4 lg:border-t-2 lg:border-ink lg:pt-5", isDay && "px-4 pt-4")}>{new Date(`${r.date}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</h2> : <span className="max-lg:hidden" />}
                <div className={cx("grid grid-cols-[4.5rem_1fr] gap-x-4 py-5 sm:grid-cols-[6rem_1fr]", month ? "border-t-2 border-ink" : "border-t border-line", (isDay || !isTask) && "px-4", !isTask && "field-wait")}>
                  <span className={cx("pt-0.5 text-[1.15rem] font-[850] [font-stretch:80%]", overdue && "text-bad")}>{shortDate(r.date)}{overdue && <span className="type-small block font-[650] [font-stretch:100%]">Overdue</span>}</span>
                  {isTask ? (
                    <label className="flex items-start gap-3">
                      <input type="checkbox" checked={done} className={cx("mt-0.5 size-6 shrink-0 accent-[var(--act)]", isDay && "[color-scheme:light]")}
                        onChange={() => edit((x) => ({ doneTasks: x.doneTasks.includes(id) ? x.doneTasks.filter((t) => t !== id) : [...x.doneTasks, id] }), w.id)} />
                      <span><span className={cx("type-sub block", done && "line-through decoration-2")}>{r.task.title}</span>
                        <span className={isDay ? "" : "text-soft"}>{r.task.why}</span></span>
                    </label>
                  ) : (
                    <div><p className="type-sub">{r.event.name}{r.event.end !== r.event.start && ` until ${shortDate(r.event.end)}`}</p><p className="text-soft">{r.event.note}</p></div>
                  )}
                  {source?.url && <a href={source.url} target="_blank" rel="noreferrer" className="type-small link col-start-2 ml-8 w-fit">Source: {source.publisher}</a>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {w.model === "steam" && date && <p className="type-small mt-8 text-soft">Steam dates come from Valve&apos;s documentation, checked 26 Dec 2026. Confirm them in Steamworks before you plan around them.</p>}
    </>
  );
}
