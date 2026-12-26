"use client";
import { useEffect, useState } from "react";
import { Button, CopyButton, Dialog, Field, Input, Note, PageHead, Select, useToast } from "@/components/ui";
import { channelById, channelsFor, type ChannelId } from "@/lib/engine/channels";
import { shortDate } from "@/lib/format";
import { normaliseUrl, slug, trackedLink } from "@/lib/links";
import { edit, useWorkspace } from "@/lib/store";
import { clean, newId, today, type Workspace } from "@/lib/workspace";

export function Links() {
  const w = useWorkspace();
  return <Screen key={`${w.id} ${w.model}`} w={w} />;
}

function Screen({ w }: { w: Workspace }) {
  const toast = useToast();
  const channels = channelsFor(w.model, w.variant);
  const [url, setUrl] = useState(w.site.includes(".example") ? "" : w.site);
  const [where, setWhere] = useState<ChannelId | "print" | "other">(channels[0].id);
  const [other, setOther] = useState("");
  const [campaign, setCampaign] = useState("");
  const [detail, setDetail] = useState("");
  const [tried, setTried] = useState(false);
  const [qr, setQr] = useState<{ url: string; label: string } | null>(null);
  const tag = where === "print" ? { source: "print", medium: "qr" } : where === "other" ? { source: other, medium: "referral" } : channelById(where).utm;
  const errors = {
    url: normaliseUrl(url) ? null : url.trim() ? "That does not look like a web address" : "Paste the page you want people to land on",
    campaign: slug(campaign) ? null : "Name it, so you can find it in your reports",
    other: where === "other" && !slug(other) ? "Say where the link will go" : null,
  };
  const link = Object.values(errors).some(Boolean) ? null : trackedLink({ url, ...tag, campaign, content: detail });
  const steam = /store\.steampowered\.com/i.test(url);

  return (
    <>
      <PageHead title="Links">Same page, different label for each place you share it. Your analytics can then tell you which one worked.</PageHead>
      <form noValidate className="grid max-w-4xl gap-6 sm:grid-cols-2" onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!link) { const form = e.currentTarget; requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); return; }
        const label = `${campaign.trim()}${detail.trim() ? `, ${detail.trim()}` : ""}`;
        edit((x) => ({ links: [{ id: newId(), label: clean([...label].slice(0, 110).join("").slice(0, 120)), url: link, created: today() }, ...x.links].slice(0, 500) }), w.id);
        setTried(false); setDetail("");
        toast("Link saved");
      }}>
        <Field label="Page to send people to" className="sm:col-span-2" error={tried ? errors.url : null} help={steam ? "Steam reports these tags under Traffic, UTM analytics, in Steamworks." : undefined}>
          {(p) => <Input {...p} inputMode="url" autoCapitalize="off" spellCheck={false} maxLength={2000} placeholder="yoursite.com/page" value={url} onChange={(e) => setUrl(e.target.value)} />}
        </Field>
        <Field label="Where will you share it?">
          {(p) => <Select {...p} value={where} onChange={(e) => setWhere(e.target.value as typeof where)}>{channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="print">Poster, van or packaging (QR code)</option><option value="other">Somewhere else</option></Select>}
        </Field>
        {where === "other" ? <Field label="Where exactly?" error={tried ? errors.other : null}>{(p) => <Input {...p} maxLength={60} value={other} onChange={(e) => setOther(e.target.value)} />}</Field> : <span className="max-sm:hidden" />}
        <Field label="Campaign" help="The push this belongs to, such as “spring sale”." error={tried ? errors.campaign : null}>{(p) => <Input {...p} maxLength={80} value={campaign} onChange={(e) => setCampaign(e.target.value)} />}</Field>
        <Field label="Which version?" help="Tells two ads or posts apart." optional>{(p) => <Input {...p} maxLength={80} value={detail} onChange={(e) => setDetail(e.target.value)} />}</Field>
        <div className="sm:col-span-2">
          <output className="field-go block break-all px-5 py-5 text-[1.15rem] font-[650]" aria-label="Your link">{link ?? <span className="text-soft">Your link appears here</span>}</output>
          <Button type="submit" className="mt-4">Save this link</Button>
        </div>
      </form>
      {w.links.length > 0 && (
        <section aria-labelledby="saved" className="mt-16">
          <h2 id="saved" className="type-title">Saved links</h2>
          <ul className="mt-5 divide-y divide-line border-b border-line border-t-2 border-t-ink">
            {w.links.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                <div className="min-w-0 flex-1 basis-64"><p className="type-sub">{l.label}</p><p className="type-small truncate text-soft" title={l.url}>{l.url}</p><p className="type-small text-soft">{shortDate(l.created, true)}</p></div>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={l.url} />
                  <Button look="plain" small onClick={() => setQr({ url: l.url, label: l.label })}>QR code</Button>
                  <Button look="quiet" small aria-label={`Delete ${l.label}`} onClick={() => {
                    const at = w.links.indexOf(l);
                    edit((x) => ({ links: x.links.filter((y) => y.id !== l.id) }), w.id);
                    toast("Link deleted", { label: "Undo", run: () => edit((x) => ({ links: x.links.toSpliced(at, 0, l) }), w.id) });
                  }}>Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog open={!!qr} onClose={() => setQr(null)} title="QR code">{qr && <Qr {...qr} />}</Dialog>
    </>
  );
}

function Qr({ url, label }: { url: string; label: string }) {
  const [failed, setFailed] = useState(false);
  const [img, setImg] = useState<{ png: string; svg: string } | null>(null);
  useEffect(() => {
    let live = true;
    void import("qrcode").then(async ({ default: q }) => {
      const png = await q.toDataURL(url, { width: 1200, margin: 3, errorCorrectionLevel: "M" });
      const svg = await q.toString(url, { type: "svg", margin: 3, errorCorrectionLevel: "M" });
      if (live) setImg({ png, svg: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` });
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [url]);
  const file = slug(label) || "qr";
  if (failed) return <Note kind="warn"><span role="alert">No connection. Close this, and try again when you are back online.</span></Note>;
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element -- made in the browser, nothing to optimise */}
      {img ? <img src={img.png} alt={`QR code for ${label}`} className="mx-auto w-64 max-w-full rounded-ctl" /> : <div className="mx-auto size-64 rounded-ctl bg-inset" aria-busy />}
      <p className="mt-4 text-soft">Print it at least 2 cm wide, on a light background, and scan the proof with your own phone before you order 500.</p>
      {img && <div className="mt-4 flex flex-wrap gap-3">
        <a className="link" href={img.png} download={`${file}.png`}>Download PNG</a><a className="link" href={img.svg} download={`${file}.svg`}>Download SVG for print</a>
      </div>}
    </div>
  );
}
