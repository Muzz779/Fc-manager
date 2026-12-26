"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePlan } from "@/components/app/use";
import { useAi } from "@/components/app/use-ai";
import { Button, CopyButton, Field, Note, PageHead, Textarea } from "@/components/ui";
import { ASK_RULES, askFacts } from "@/lib/ask";
import { useWorkspace } from "@/lib/store";
import { today } from "@/lib/workspace";

interface Message { role: "user" | "assistant"; content: string }

const START = ["What should I do this week?", "Where am I losing money?", "Talk me out of my next idea", "Explain my forecast like I am new to this"];

export function Ask() {
  const w = useWorkspace();
  // A new business is a new conversation.
  return <Chat key={w.id} />;
}

function Chat() {
  const w = useWorkspace();
  const plan = usePlan();
  const ai = useAi();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => () => stop.current?.abort(), []);
  const facts = () => askFacts(w, plan, today());

  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const next: Message[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setDraft("");
    setError(null);
    setBusy(true);
    const control = (stop.current = new AbortController());
    let answer = "";
    requestAnimationFrame(() => end.current?.scrollIntoView({ block: "end" }));
    try {
      const res = await fetch("/api/ai/ask", { method: "POST", signal: control.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ facts: facts(), messages: next.slice(-15) }) });
      if (!res.ok || !res.body) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "No answer came back. Try again in a minute.");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        // "Start again" was pressed while this was on its way.
        if (stop.current !== control) return;
        answer += value;
        setMessages([...next, { role: "assistant", content: answer }]);
      }
    } catch (e) {
      if (stop.current !== control) return;
      if (!control.signal.aborted) setError(answer ? "The answer was cut short. Ask again to get the rest." : e instanceof TypeError ? "No connection. Try again when you are back online." : (e as Error).message);
      // Put an unanswered question back in the box rather than making them retype it.
      if (!answer) { setMessages(messages); setDraft(q); }
    } finally {
      if (stop.current === control) setBusy(false);
    }
  }

  if (ai !== "on") {
    return (
      <>
        <PageHead title="Ask">Ask anything about your marketing, answered from your own numbers and bets.</PageHead>
        {ai === "checking" ? <p className="text-soft">One moment…</p> : (
          <div className="border-t-2 border-ink pt-7">
            <h2 className="type-title">{ai === "sign-in" ? "Sign in to ask here" : "Take your numbers to any AI chat"}</h2>
            <p className="measure mb-5 mt-2 text-soft">{ai === "sign-in" ? "Answers here need an account. Or copy a summary of your business and paste it into an AI chat you already use." : "The built-in assistant is not switched on for this site. Copy a full summary of your business, paste it into ChatGPT, Claude or Gemini, and ask there."}</p>
            <div className="flex flex-wrap items-center gap-4">
              <CopyButton small={false} look="main" label="Copy my summary" done="Copied. Paste it into your AI chat" text={() => `${ASK_RULES}\n\n<numbers>\n${facts()}\n</numbers>\n\nMy question: `} />
              {ai === "sign-in" && <Link href="/app/settings#account" className="link">Sign in</Link>}
            </div>
            <h3 className="type-sub mt-7">Good questions to ask it</h3>
            <ul className="mt-2 list-disc pl-5">{START.map((q) => <li key={q}>{q}</li>)}</ul>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <PageHead title="Ask" actions={messages.length > 0 && <Button look="plain" onClick={() => { stop.current?.abort(); stop.current = null; setMessages([]); setError(null); setBusy(false); }}>Start again</Button>}>
        It sees your numbers, forecast and bets, and nothing else.
      </PageHead>
      {!messages.length && (
        <ul className="mb-6 flex flex-wrap gap-2.5">{START.map((q) => <li key={q}><Button look="plain" onClick={() => void send(q)}>{q}</Button></li>)}</ul>
      )}
      <div role="log" aria-label="Conversation" aria-busy={busy} className="space-y-6">
        {messages.map((x, i) => x.role === "user"
          ? <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-[1.4rem] bg-ink px-5 py-3 text-page"><span className="sr-only">You asked: </span>{x.content}</p>
          : <div key={i} className="max-w-3xl border-t-2 border-ink pt-5 text-[1.0625rem]"><Rich text={x.content} /></div>)}
        {busy && messages.at(-1)?.role === "user" && <p className="text-soft">Reading your numbers…</p>}
      </div>
      {error && <Note kind="bad" className="mt-5"><span role="alert">{error}</span></Note>}
      <form className="mt-7" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
        <Field label="Your question">
          {(p) => <Textarea {...p} rows={3} maxLength={2000} value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft); } }} />}
        </Field>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {busy ? <Button look="plain" onClick={() => stop.current?.abort()}>Stop</Button> : <Button type="submit" disabled={!draft.trim()}>Ask</Button>}
          <span className="type-small text-soft">AI can be wrong. Your bets decide. This conversation is not saved.</span>
        </div>
      </form>
      <div ref={end} />
    </>
  );
}

const bold = (s: string) => s.split(/(\*\*[^*]+\*\*)/).map((x, i) => (x.startsWith("**") && x.endsWith("**") && x.length > 4 ? <strong key={i}>{x.slice(2, -2)}</strong> : x));
/** Just paragraphs, lists and bold. Built as elements, so nothing in an answer can run as code. */
function Rich({ text }: { text: string }) {
  return text.split(/\n{2,}/).map((block, i) => {
    const lines = block.split("\n").filter((l) => l.trim());
    const isList = lines.length > 0 && lines.every((l) => /^\s*([-*•]|\d+[.)])\s/.test(l));
    if (isList) {
      const Tag = /^\s*\d/.test(lines[0]) ? "ol" : "ul";
      return <Tag key={i} className={`my-2.5 space-y-1 pl-5 ${Tag === "ol" ? "list-decimal" : "list-disc"}`}>{lines.map((l, k) => <li key={k}>{bold(l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""))}</li>)}</Tag>;
    }
    return <p key={i} className="my-2.5 whitespace-pre-line first:mt-0 last:mb-0">{bold(lines.map((l) => l.replace(/^#+\s+/, "")).join("\n"))}</p>;
  });
}
