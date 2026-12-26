import { cacheLife } from "next/cache";
import { CURRENCIES, FX_DATE } from "@/lib/data/currencies";

async function rates() {
  "use cache";
  cacheLife("days");
  try {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?base=USD", { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { date: string; rates: Record<string, number> };
    return { date: data.date, rates: { USD: 1, ...data.rates } };
  } catch {
    return { date: FX_DATE, rates: Object.fromEntries(CURRENCIES.map((c) => [c.code, c.fx])) };
  }
}

export async function GET() {
  return Response.json(await rates());
}
