import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openExample } from "./helpers";

const PATHS = ["/", "/how-it-decides", "/benchmarks", "/examples", "/privacy", "/app", "/app/forecast", "/app/bets", "/app/bets/ex-boiler", "/app/bets/new", "/app/studio", "/app/ask", "/app/launch", "/app/links", "/app/split", "/app/report", "/app/numbers", "/app/settings", "/app/setup"];

for (const scheme of ["light", "dark"] as const) {
  test(`every screen passes the accessibility checks, ${scheme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await openExample(page, "Tidewater Plumbing");
    const found: string[] = [];
    for (const path of PATHS) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      for (const v of violations) found.push(`${path} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ") + " | " + (n.any[0]?.message ?? "")).join("; ")}`);
    }
    expect(found).toEqual([]);
  });
}
