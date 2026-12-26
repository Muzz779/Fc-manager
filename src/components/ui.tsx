"use client";
import Link from "next/link";
import {
  createContext, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type ComponentProps, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
} from "react";
import { cx } from "@/lib/cx";


type Look = "main" | "plain" | "quiet" | "danger";
const LOOK: Record<Look, string> = {
  // The clear edge becomes a visible one where the system paints the colours.
  main: "border-2 border-transparent bg-act bg-clip-border text-on-act hover:bg-act-deep",
  plain: "border-2 border-ink text-ink hover:bg-ink hover:text-page",
  quiet: "text-act underline decoration-[1.5px] underline-offset-4 hover:bg-inset",
  danger: "border-2 border-bad text-bad hover:bg-bad hover:text-page",
};
export const buttonClass = (look: Look = "main", small = false, extra?: string) =>
  cx(
    "inline-flex items-center justify-center gap-2 rounded-full text-center font-[700] leading-tight transition-[background-color,color,border-color,transform] duration-200 active:scale-[0.97] disabled:opacity-50",
    small ? "min-h-10 px-4 py-1.5 text-[0.95rem]" : "min-h-13 px-6 py-2.5 text-[1.0625rem]",
    LOOK[look], extra,
  );

export function Button({ look, small, className, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look; small?: boolean }) {
  return <button type={type} className={buttonClass(look, small, className)} {...rest} />;
}
export function ButtonLink({ look, small, className, ...rest }: ComponentProps<typeof Link> & { look?: Look; small?: boolean }) {
  return <Link className={buttonClass(look, small, className as string)} {...rest} />;
}

/** Wires label, help and error to a control. */
export function Field({ label, help, error, children, className, optional }: {
  label: ReactNode; help?: ReactNode; error?: string | null; className?: string; optional?: boolean;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => ReactNode;
}) {
  const id = useId();
  const described = cx(help ? `${id}-help` : null, error ? `${id}-error` : null) || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-[700]">
        {label}{optional && <span className="font-normal text-soft"> (optional)</span>}
      </label>
      {help && <p id={`${id}-help`} className="type-small mb-1.5 text-soft">{help}</p>}
      {children({ id, "aria-describedby": described, "aria-invalid": error ? true : undefined })}
      {error && <p id={`${id}-error`} role="alert" className="type-small mt-1.5 font-[600] text-bad">{error}</p>}
    </div>
  );
}

export const Input = ({ className, ...rest }: ComponentProps<"input">) => <input className={cx("field", className)} {...rest} />;
export const Textarea = ({ className, rows = 3, ...rest }: ComponentProps<"textarea">) => (
  <textarea rows={rows} className={cx("field max-h-[32rem] resize-y [field-sizing:content]", className)} style={{ minHeight: `calc(${rows}lh + 1.5rem)` }} {...rest} />
);
export const Select = ({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <div className={cx("relative", className)}>
    <select className="field appearance-none truncate pr-9" {...rest}>{children}</select>
    <svg aria-hidden viewBox="0 0 12 8" className="pointer-events-none absolute right-3 top-1/2 w-3 -translate-y-1/2 fill-none stroke-soft stroke-2"><path d="m1 1.5 5 5 5-5" /></svg>
  </div>
);

/**
 * Reads "1 200,50", "1,200.50" and "1200.5" alike, and only reports numbers. "1.500" is fifteen
 * hundred, as half of Europe writes it: nobody types a price or a head count to three decimals.
 * Percentages do go that fine, so there it stays one and a half.
 */
export function readNumber(raw: string, percent = false): number | null {
  let s = raw.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return null;
  if (percent ? /^-?\d{1,3}(\.\d{3}){2,}$/.test(s) : /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  // "0,075" and "2,125 %" are decimals. "2,125" on its own is a thousand and something.
  if (comma > dot && !(percent ? /^-?[1-9]\d{0,2}(,\d{3}){2,}$/ : /^-?[1-9]\d{0,2}(,\d{3})+$/).test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const tidyShown = (v: number) => String(Number(v.toPrecision(10)));

/**
 * A number box that lets people type freely. Percent boxes show 12 and store 0.12.
 * `onValue(null)` means it was cleared.
 */
export function NumberInput({ value, onValue, unit, percent, min = 0, max, className, onBlur, ...rest }: {
  value: number | null | undefined; onValue: (v: number | null) => void;
  /** Shown inside the box: a currency symbol before, or a word after. */
  unit?: { before?: string; after?: string }; percent?: boolean; min?: number; max?: number;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max">) {
  const shown = value === null || value === undefined ? "" : tidyShown(percent ? value * 100 : value);
  const [draft, setDraft] = useState<string | null>(null);
  const before = unit?.before;
  const after = percent ? "%" : unit?.after;
  // The same limits the saved file accepts. A flat can cost over a billion rupiah.
  const top = max ?? (percent ? 1 : before ? 1e12 : 1e9);
  return (
    <div className={cx("field flex items-center gap-1.5 !py-0 focus-within:border-act focus-within:outline-3 focus-within:outline-act", className)}>
      {before && <span aria-hidden className="shrink-0 text-soft">{before}</span>}
      <input
        inputMode="decimal" autoComplete="off"
        className="min-h-[2.65rem] w-full min-w-0 bg-transparent outline-none"
        value={draft ?? shown}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = readNumber(e.target.value, percent);
          if (n === null) return onValue(null);
          let v = percent ? n / 100 : n;
          v = Math.max(min, Math.min(top, v));
          onValue(v);
        }}
        onBlur={(e) => { setDraft(null); onBlur?.(e); }}
        {...rest}
      />
      {after && <span aria-hidden className="shrink-0 text-soft">{after}</span>}
    </div>
  );
}

/** A small set of choices, all visible. Real radio buttons underneath. */
export function Choice<T extends string>({ legend, value, options, onChange, hideLegend, className }: {
  legend: string; value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; hideLegend?: boolean; className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className={hideLegend ? "sr-only" : "mb-1.5 font-[700]"}>{legend}</legend>
      <div className="inline-flex flex-wrap gap-1 rounded-[1.6rem] bg-inset p-1">
        {options.map((o) => (
          <label key={o.id} className="relative">
            <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} className="peer absolute inset-0 opacity-0" />
            <span className="block rounded-full px-3 py-2 text-[0.9rem] sm:px-4 sm:text-[0.95rem] font-[650] text-soft transition-colors duration-200 peer-checked:bg-ink peer-checked:text-page peer-hover:not-peer-checked:text-ink peer-focus-visible:outline-3 peer-focus-visible:outline-act">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby={id}
      onClose={onClose}
      onMouseDown={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      className={cx("panel m-auto max-h-[92dvh] w-[min(100%-1.5rem,var(--w))] overflow-auto p-0 max-sm:mb-3", wide ? "[--w:48rem]" : "[--w:34rem]")}
    >
      {open && (
        <div className="p-6 sm:p-9">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id={id} className="type-head">{title}</h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="-mr-2 -mt-1.5 grid size-10 shrink-0 place-items-center rounded-full text-soft hover:bg-inset hover:text-ink">
              <svg viewBox="0 0 16 16" className="size-4 fill-none stroke-current stroke-2" aria-hidden><path d="m2 2 12 12M14 2 2 14" /></svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Note({ kind = "info", children, className }: { kind?: "info" | "warn" | "bad" | "good"; children: ReactNode; className?: string }) {
  const look = { info: "bg-inset text-ink", warn: "bg-warn-bg text-warn", bad: "bg-bad-bg text-bad", good: "bg-good-bg text-good" }[kind];
  return <div className={cx("type-small px-4 py-3", look, className)}>{children}</div>;
}

export type FieldColour = "go" | "stop" | "wait" | "dusk";
/** The first row of a screen: one big line on one flat colour. */
export function PageHead({ title, children, actions, field = "wait" }: { title: ReactNode; children?: ReactNode; actions?: ReactNode; field?: FieldColour }) {
  return (
    <header className={cx("full", field && `field-${field}`, "mb-8 pb-8 pt-9 sm:mb-12 sm:pb-11 sm:pt-14")}>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <div>
          <h1 className="type-poster max-w-[17ch]">{title}</h1>
          {children && <div className="measure mt-5 text-[1.125rem] sm:text-[1.2rem]">{children}</div>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2 pb-1">{actions}</div>}
      </div>
    </header>
  );
}

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="bg-inset px-6 py-10 sm:px-10 sm:py-14">
      <h2 className="type-head">{title}</h2>
      <div className="measure mt-2 text-soft">{children}</div>
      {action && <div className="mt-5 flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** Copies text and says so, for screen readers as well. */
export function CopyButton({ text, label = "Copy", done = "Copied", ...rest }: { text: string | (() => string); label?: string; done?: string; look?: Look; small?: boolean; className?: string; disabled?: boolean }) {
  const [state, setState] = useState<"idle" | "done">("idle");
  // The browser may forbid copying. Then the text is laid out, selected, ready for the keyboard.
  const [byHand, setByHand] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  // An opening dialog gives the focus to its first button, so this comes after it.
  useEffect(() => { if (byHand !== null) { box.current?.focus(); box.current?.select(); } }, [byHand]);
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2200);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <>
      <Button
        look="plain" small {...rest}
        onClick={async () => {
          const words = typeof text === "function" ? text() : text;
          try {
            await navigator.clipboard.writeText(words);
            setState("done");
          } catch {
            setByHand(words);
          }
        }}
      >
        <span aria-live="polite">{state === "done" ? done : label}</span>
      </Button>
      <Dialog open={byHand !== null} onClose={() => setByHand(null)} title="Copy this by hand">
        <p className="mb-3">Your browser would not let this page copy. The text is selected, so copy it the way you usually do.</p>
        <Textarea ref={box} readOnly aria-label="Text to copy" rows={6} value={byHand ?? ""} />
      </Dialog>
    </>
  );
}

interface Toast { id: number; text: string; action?: { label: string; run: () => void } }
const ToastContext = createContext<(text: string, action?: Toast["action"]) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastHost({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  // It waits for as long as somebody is pointing at it or has reached its button with the keyboard.
  const [held, setHeld] = useState(false);
  const [show] = useState(() => {
    let next = 0;
    return (text: string, action?: Toast["action"]) => { setHeld(false); setToast({ id: ++next, text, action }); };
  });
  useEffect(() => {
    if (!toast || held) return;
    const t = setTimeout(() => setToast(null), toast.action ? 20_000 : 4000);
    return () => clearTimeout(t);
  }, [toast, held]);
  return (
    <ToastContext value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
        {toast && (
          <div key={toast.id} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} className="toast pointer-events-auto field-dusk flex items-center gap-4 rounded-full px-6 py-3.5 font-[600]">
            <span>{toast.text}</span>
            {toast.action && (
              <button type="button" className="font-[700] text-inherit underline underline-offset-3" onClick={() => { toast.action!.run(); setHeld(false); setToast(null); }}>
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
