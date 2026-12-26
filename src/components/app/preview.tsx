"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import type { FormatDef } from "@/lib/studio/formats";
import { normaliseUrl, slug } from "@/lib/links";

const pick = (list: string[] | undefined, i: number) => { const f = (list ?? []).filter((t) => t.trim()); return f.length ? f[i % f.length] : ""; };
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
const Blank = ({ children }: { children: string }) => <span className="text-soft italic">{children}</span>;

/** Roughly what a reader sees. Not a copy of any platform's design. */
export function Preview({ format, fields, name, site }: { format: FormatDef; fields: Record<string, string[]>; name: string; site: string }) {
  const [mix, setMix] = useState(0);
  const versions = Math.max(...format.fields.map((f) => (fields[f.key] ?? []).filter((t) => t.trim()).length));
  const f = (key: string, off = 0) => pick(fields[key], mix + off);
  const host = normaliseUrl(site)?.hostname.replace(/^www\./, "") || "yoursite.com";
  const kind = format.preview;
  return (
    <div>
      <div className="rounded-panel bg-panel p-5">
        {kind === "search" && (
          <div>
            <p className="type-small"><strong>Ad</strong> <span className="text-soft">{host}{(fields.path ?? []).filter((t) => t.trim()).slice(0, 2).map((p) => `/${slug(p) || p}`).join("")}</span></p>
            <p className="mt-1 text-[1.2rem] leading-snug text-blue">
              {f("headline") ? [...new Set([f("headline"), f("headline", 1), f("headline", 2)])].join(" | ") : <Blank>Your headlines</Blank>}
            </p>
            <p className="mt-1 text-soft">{f("description") ? [...new Set([f("description"), f("description", 1)])].join(" ") : <Blank>Your descriptions</Blank>}</p>
          </div>
        )}
        {kind === "feed" && (
          <div>
            <p className="font-[680]">{name}</p><p className="type-small text-soft">Sponsored</p>
            <p className="mt-2 whitespace-pre-line">{f("primary") ? cut(f("primary"), 125) : <Blank>Your main text</Blank>}{f("primary").length > 125 && <span className="text-soft"> See more</span>}</p>
            <div className="mt-3 grid aspect-[4/3] place-items-center rounded-ctl bg-inset p-5 text-center text-soft">{f("visual") || "The picture"}</div>
            <div className="mt-3 flex items-center justify-between gap-3"><p className="font-[650]">{f("headline") || <Blank>Your headline</Blank>}</p><span className="shrink-0 rounded-ctl bg-inset px-3 py-1.5 font-[600]">Learn more</span></div>
          </div>
        )}
        {kind === "video" && (
          <div className="mx-auto flex aspect-[9/16] max-h-[27rem] flex-col justify-between rounded-[18px] bg-[#14233b] p-5 text-[#edf3f9]">
            <p className="mt-8 text-center text-[1.35rem] font-[780] leading-tight">{f("hook") || "Your first line"}</p>
            <div><p className="font-[680]">{name}</p><p className="type-small">{f("caption") || "Your caption"}</p></div>
          </div>
        )}
        {kind === "steam" && (
          <div>
            <div className="grid aspect-[460/215] place-items-center rounded-ctl bg-[#14233b] p-4 text-center text-[1.4rem] font-[800] text-[#edf3f9] [font-stretch:118%]">{name}</div>
            <p className="mt-3">{f("short") || <Blank>Your short description</Blank>}</p>
            <p className="mt-3 flex flex-wrap gap-1.5">{f("tags").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8).map((t) => <span key={t} className="type-small rounded-[4px] bg-inset px-2 py-0.5">{t}</span>)}</p>
          </div>
        )}
        {kind === "store" && (
          <div className="flex gap-4">
            <div aria-hidden className="grid size-16 shrink-0 place-items-center rounded-[14px] bg-blue text-[1.5rem] font-[800] text-on-blue">{name.charAt(0).toUpperCase()}</div>
            <div className="min-w-0"><p className="type-sub">{f("title") || <Blank>App name</Blank>}</p><p className="text-soft">{f("subtitle") || f("short") || "Subtitle"}</p><p className="mt-3">{f("promo") || cut(f("full"), 220)}</p></div>
          </div>
        )}
        {(kind === "message" || kind === "profile") && (
          <div>
            {format.fields.some((x) => x.key === "subject") && (
              <div className="mb-3 border-b border-line pb-3"><p className="font-[680]">{name}</p><p className="truncate font-[600]">{f("subject") || <Blank>Subject line</Blank>}</p>{f("preview") && <p className="type-small truncate text-soft">{f("preview")}</p>}</div>
            )}
            <p className="whitespace-pre-line">{f("body") || f("message") || <Blank>Your message</Blank>}</p>
            {f("reply") && <div className="mt-4 border-l-4 border-line pl-3"><p className="type-small font-[650]">Reply to a bad review</p><p className="whitespace-pre-line">{f("reply")}</p></div>}
          </div>
        )}
      </div>
      {versions > 1 && <Button look="quiet" small className="mt-2" onClick={() => setMix(mix + 1)}>Show another version</Button>}
    </div>
  );
}
