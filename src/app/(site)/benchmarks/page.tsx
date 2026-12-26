import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { GOOGLE_ALL, INDUSTRIES, META_LEADS_ALL } from "@/lib/data/industries";
import { CONFIDENCE_LABEL, SOURCE_LIST } from "@/lib/data/sources";

export const metadata: Metadata = {
  title: "Marketing benchmarks and their sources",
  description: "Cost per click, conversion rate and cost per lead by industry for Google and Facebook ads, with where each figure came from and how far to trust it.",
  alternates: { canonical: "/benchmarks" },
};
const usd = (n: number | undefined) => (n === undefined ? "–" : `$${n.toFixed(2)}`);
const rate = (n: number | undefined) => (n === undefined ? "–" : `${n.toFixed(1)}%`);

export default function Page() {
  const rows = [{ id: "all", name: "All industries", google: GOOGLE_ALL, metaLeads: META_LEADS_ALL }, ...INDUSTRIES];
  return (
    <>
      <PageHead title={<>The figures we start from, and how far to trust them</>} field="wait">Use these when you have nothing of your own. They come from US advertisers who mostly pay professionals, so a first campaign usually does worse.</PageHead>
      <section aria-labelledby="ind" className="mt-10">
        <h2 id="ind" className="type-title">Ads by industry, in US dollars</h2>
        <p className="text-soft">A lead is a call, form or message. A dash means the report had too few campaigns.<span className="lg:hidden"> Swipe the table sideways for lead prices and Facebook.</span></p>
        <div className="relative mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Ads by industry">
          <table className="w-full min-w-[46rem]">
            <thead>
              <tr className="text-right"><td className="sticky left-0 bg-page" /><th scope="colgroup" colSpan={3} className="pt-3 font-[700]">Google search ads</th><th scope="colgroup" colSpan={3} className="pt-3 font-[700]">Facebook and Instagram lead ads</th></tr>
              <tr className="type-small border-b-2 border-ink text-right text-soft"><th scope="col" className="sticky left-0 bg-page py-2 text-left font-[600]">Industry</th>{["Click", "Clicks that enquire", "Lead", "Click", "Clicks that enquire", "Lead"].map((h, i) => <th key={i} scope="col" className="w-24 pl-3 font-[600]">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`border-b border-line text-right last:border-0 ${r.id === "all" ? "font-[700]" : ""}`}>
                  <th scope="row" className="sticky left-0 bg-page py-2.5 pr-3 text-left font-[600] max-sm:max-w-36">{r.name}</th>
                  <td>{usd(r.google.cpc)}</td><td>{rate(r.google.cvr)}</td><td>{usd(r.google.cpl)}</td><td>{usd(r.metaLeads?.cpc)}</td><td>{rate(r.metaLeads?.cvr)}</td><td>{usd(r.metaLeads?.cpl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="type-small measure mt-3 text-soft">Dividing the click price by the enquiry rate will not give the lead price. Each column is a separate median or average in the original reports.</p>
      </section>
      <section aria-labelledby="src" className="mt-20 pb-24">
        <h2 id="src" className="type-title">Every source</h2>
        <ul className="mt-4 divide-y divide-line border-b border-line border-t-2 border-t-ink">
          {SOURCE_LIST.filter((s) => s.id !== "you").map((s) => (
            <li key={s.id} className="grid gap-x-10 gap-y-2 py-5 md:grid-cols-[1.1fr_1.6fr]">
              <div>
                <h3 className="type-sub">{s.url ? <a href={s.url} className="link" target="_blank" rel="noreferrer">{s.title}</a> : s.title}</h3>
                <p className="text-soft">{s.publisher}</p>
              </div>
              <div><p><strong>{CONFIDENCE_LABEL[s.confidence]}.</strong> {s.sample}{s.period ? `, ${s.period}` : ""}.</p><p className="mt-1 text-soft">{s.caveat}</p></div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
