import { describe, expect, it } from "vitest";
import { parseDate, parseNumber, readCsv, type CsvResult } from "@/lib/csv";
import { readNumber } from "@/components/ui";
import { normaliseUrl, slug, trackedLink } from "@/lib/links";
import { checkText, duplicates } from "@/lib/studio/check";
import { buildPrompt, parseAnswer } from "@/lib/studio/brief";
import { formatById } from "@/lib/studio/formats";

const ok = (r: ReturnType<typeof readCsv>) => {
  if ("error" in r) throw new Error(r.error);
  return r as CsvResult;
};

describe("ad platform exports", () => {
  it("reads a Google Ads file with its title rows and totals", () => {
    const r = ok(readCsv('Campaign report\n"December 1, 2026 - December 3, 2026"\nDay,Campaign,Clicks,Avg. CPC,Cost,Conversions,Cost / conv.\n2026-12-01,A,"1,204",0.50,602.00,12.00,50.17\n2026-12-01,B,10,1,10.00,1.00,10\n2026-12-02,A,5,1,5.50,0.00,0\nTotal: Account,,1219,,617.50,13.00,47.5\n'));
    expect(r.rows).toEqual([
      { date: "2026-12-01", cost: 612, clicks: 1214, conversions: 13 },
      { date: "2026-12-02", cost: 5.5, clicks: 5, conversions: 0 },
    ]);
    expect(r.skipped).toBe(1);
  });
  it("reads a Meta export and ignores look-alike columns", () => {
    const r = ok(readCsv('\uFEFF"Day","Cost per result","Amount spent (ZAR)","Link clicks","Results","CPC (All)"\r\n"2026-12-05","12.5","250.00","80","20","3.1"\r\n'));
    expect(r.rows[0]).toEqual({ date: "2026-12-05", cost: 250, clicks: 80, conversions: 20 });
    expect(r.columns.cost).toBe("Amount spent (ZAR)");
  });
  it("reads semicolons and decimal commas", () => {
    const r = ok(readCsv("Date;Cost;Clicks;Conversions\n25/12/2026;1.234,50;10;2\n"));
    expect(r.rows[0]).toEqual({ date: "2026-12-25", cost: 1234.5, clicks: 10, conversions: 2 });
    expect(r.ambiguousDates).toBe(false);
  });
  it("flags dates that could be read two ways, and works them out when it can", () => {
    const r = ok(readCsv("Date,Cost\n03/04/2026,5\n", { dayFirst: true }));
    expect(r.ambiguousDates).toBe(true);
    expect(r.rows[0].date).toBe("2026-04-03");
    expect(ok(readCsv("Date,Cost\n03/04/2026,5\n03/25/2026,5\n", { dayFirst: true })).rows[0].date).toBe("2026-03-04");
  });
  it("explains what is wrong with a file it cannot use", () => {
    expect(readCsv("")).toEqual({ error: "empty" });
    expect(readCsv("a,b\n1,2")).toEqual({ error: "no-header" });
    expect(readCsv("Date,Cost\nTotal,5")).toEqual({ error: "no-rows" });
  });
  it("will not take a month's total for one day", () => {
    expect(readCsv("Reporting starts,Reporting ends,Amount spent (USD),Results\n2026-12-01,2026-12-31,900,30\n")).toEqual({ error: "not-daily" });
    expect(ok(readCsv("Reporting starts,Reporting ends,Amount spent (USD),Results\n2026-12-01,2026-12-01,900,30\n")).rows).toHaveLength(1);
  });
  it("works out the decimal mark from the whole file, and asks when nothing settles it", () => {
    const settled = ok(readCsv("Date;Cost;Conversions\n2026-12-01;1.250;2\n2026-12-02;12,50;1\n"));
    expect(settled.rows.map((r) => r.cost)).toEqual([1250, 12.5]);
    expect(settled.ambiguousNumbers).toBeNull();
    expect(ok(readCsv("Date,Cost\n2026-12-01,1.250\n2026-12-02,12.50\n")).rows.map((r) => r.cost)).toEqual([1.25, 12.5]);
    const open = ok(readCsv("Date,Cost\n2026-12-01,1.250\n"));
    expect(open).toMatchObject({ ambiguousNumbers: "1.250", rows: [{ cost: 1250 }] });
    expect(ok(readCsv("Date,Cost\n2026-12-01,1.250\n", { decimal: "." })).rows[0].cost).toBe(1.25);
  });
  it("notices which currency a file is in", () => {
    expect(ok(readCsv("Day,Amount spent (USD)\n2026-12-01,5\n")).currency).toBe("USD");
    expect(ok(readCsv("Day,Currency code,Cost\n2026-12-01,ZAR,5\n")).currency).toBe("ZAR");
    expect(ok(readCsv("Day,Cost\n2026-12-01,5\n")).currency).toBeUndefined();
  });
  it("reads exports in other languages, without the look-alike columns", () => {
    for (const [head, line] of [
      ["Tag;Kosten;Kosten/Conv.;Klicks;Conversionen", "01.12.2026;12,50;6,25;40;2"],
      ["Día;Coste;Coste/conv.;Clics;Conversiones", "01/12/2026;12,50;6,25;40;2"],
      ["Jour;Coût;Coût par conv.;Clics;Conversions", "01/12/2026;12,50;6,25;40;2"],
      ["Dia;Custo;Custo por conv.;Cliques;Conversões", "01/12/2026;12,50;6,25;40;2"],
    ]) expect(ok(readCsv(`${head}\n${line}\n`, { dayFirst: true })).rows[0], head).toEqual({ date: "2026-12-01", cost: 12.5, clicks: 40, conversions: 2 });
  });
  it("reads typed thousands the way half of Europe writes them", () => {
    expect(["1.500", "2.500.000", "0.125", "12.5", "1,500", "1.234,5", "10.000"].map((x) => readNumber(x))).toEqual([1500, 2500000, 0.125, 12.5, 1500, 1234.5, 10000]);
    expect(["1.255", "12.5"].map((x) => readNumber(x, true))).toEqual([1.255, 12.5]);
  });
  it("parses numbers and dates people really export", () => {
    expect([parseNumber("R 1 234,56"), parseNumber("$1,234.56"), parseNumber("1,234"), parseNumber("0,5"), parseNumber("--"), parseNumber("1.234.567")])
      .toEqual([1234.56, 1234.56, 1234, 0.5, 0, 1234567]);
    expect(parseDate("Dec 5, 2026", false)).toBe("2026-12-05");
    expect(parseDate("5 December 2026", false)).toBe("2026-12-05");
    expect(parseDate("31/02/2026", true)).toBeNull();
  });
});

describe("tracked links", () => {
  it("keeps names consistent and existing parameters intact", () => {
    expect(trackedLink({ url: "shop.co.za/deal?ref=1#top", source: "Face Book", medium: "paid_social", campaign: "Été Sale & More!" }))
      .toBe("https://shop.co.za/deal?ref=1&utm_source=face-book&utm_medium=paid_social&utm_campaign=ete-sale-and-more#top");
  });
  it("rejects things that are not web addresses", () => {
    for (const bad of ["", "hello", "javascript:alert(1)", "ftp://a.com", "two words.com", "mailto:a@b.co"]) expect(normaliseUrl(bad), bad).toBeNull();
    expect(normaliseUrl("localhost:3000/x")?.port).toBe("3000");
  });
  it("slugs non-Latin names", () => expect(slug("夏の セール")).not.toBe(""));
});

describe("copy checks", () => {
  const rsa = formatById("google-rsa")!;
  const steam = formatById("steam-page")!;
  const head = rsa.fields[0];
  it("blocks what Google would reject", () => {
    expect(checkText("x".repeat(31), head, rsa)[0].level).toBe("block");
    expect(checkText("Call now!", head, rsa).some((i) => i.level === "block")).toBe(true);
    expect(checkText("水".repeat(16), head, rsa)[0].level).toBe("block");
    expect(checkText("Burst pipe? Call Harbour", head, rsa)).toEqual([]);
  });
  it("questions claims and stock phrases without flagging innocent words", () => {
    expect(checkText("Guaranteed results", head, rsa)[0].match).toBe("Guaranteed");
    expect(checkText("Elevate your home", head, rsa)[0].match).toBe("Elevate");
    expect(checkText("The best", head, rsa)).toHaveLength(1);
    expect(checkText("Bestselling elevator parts", head, rsa)).toEqual([]);
    expect(checkText("Out now! Dig deep.", steam.fields[0], steam)[0].match).toBe("Out now");
  });
  it("spots repeats", () => expect([...duplicates(["Fast fix", "fast  FIX.", "Other", ""])]).toEqual([1]));
  it("reads an answer pasted from a chat assistant", () => {
    const got = parseAnswer('Sure!\n```json\n{"headline":["A","B"],"description":"One","path":[],"evil":"x"}\n```', rsa);
    expect(got).toEqual({ headline: ["A", "B"], description: ["One"] });
    expect(parseAnswer("no json here", rsa)).toBeNull();
    expect(parseAnswer('{"nope":1}', rsa)).toBeNull();
  });
  it("puts limits and facts in the prompt", () => {
    const p = buildPrompt(rsa, { name: "Harbour", offer: "Plumbing", audience: "", proof: "", customerWords: "", avoid: "", goal: "Call" }, true);
    expect(p).toContain("at most 30 characters");
    expect(p).toContain("Harbour");
    expect(p).not.toContain("Never say:");
  });
});

describe("figures and dates from outside the US", () => {
  it("reads a leading zero as a decimal, and percentages with a comma", () => {
    expect(readNumber("0,075")).toBe(0.075);
    expect(readNumber("2,125", true)).toBe(2.125);
    expect(readNumber("2,125")).toBe(2125);
    expect(readNumber("1,250,000")).toBe(1250000);
  });
  it("reads dotted dates day first without asking", () => {
    const r = ok(readCsv("Tag;Ausgegebener Betrag (EUR);Link-Klicks;Ergebnisse\n03.04.2026;12,50;40;2\n"));
    expect(r.rows[0]).toEqual({ date: "2026-04-03", cost: 12.5, clicks: 40, conversions: 2 });
    expect(r.ambiguousDates).toBe(false);
  });
  it("reads a LinkedIn export", () => {
    const r = ok(readCsv("Start Date (in UTC),Total Spent,Clicks,Conversions\n12/14/2026,30.10,12,1\n"));
    expect(r.rows[0]).toEqual({ date: "2026-12-14", cost: 30.1, clicks: 12, conversions: 1 });
  });
});

describe("a Meta campaign whose results are clicks", () => {
  it("never counts labelled clicks as customers", () => {
    const r = ok(readCsv("Day,Results,Result indicator,Amount spent (GBP),Link clicks\n2026-12-17,30,actions:link_click,20,30\n2026-12-18,2,actions:offsite_conversion.fb_pixel_lead,20,28\n"));
    expect(r.rows.map((x) => x.conversions)).toEqual([0, 2]);
    expect(r.notResults).toBe("labelled");
  });
  it("asks when results match clicks every day", () => {
    const file = "Day,Results,Amount spent,Link clicks\n2026-12-17,30,20,30\n2026-12-18,28,20,28\n";
    expect(ok(readCsv(file))).toMatchObject({ notResults: "same-as-clicks", rows: [{ conversions: 0 }, { conversions: 0 }] });
    expect(ok(readCsv(file, { trustResults: true })).rows[0].conversions).toBe(30);
  });
  it("leaves a normal file alone", () => {
    expect(ok(readCsv("Day,Results,Amount spent,Link clicks\n2026-12-17,3,20,30\n")).notResults).toBeNull();
  });
});
