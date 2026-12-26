import { expect, test, type Page } from "@playwright/test";
import { openExample, watch } from "./helpers";

const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("thresh-v1")!).state as { activeId: string; workspaces: Record<string, { name: string; launchDate?: string; bets: { id: string; targetCost: number }[] }> });

test("going back to a finished form does not make the same thing twice", async ({ page }) => {
  await page.goto("/app/setup");
  await page.getByLabel("Name of the business").fill("Harbour Dental");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /forecast/i }).click();
  await expect(page).toHaveURL(/\/app\/forecast/);
  await page.goBack();
  await expect(page).not.toHaveURL(/\/app\/setup/);

  await page.goto("/app/bets/new?channel=meta");
  await page.getByLabel("What exactly are you testing?").fill("First idea");
  await page.getByRole("button", { name: "Start the bet" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for results" })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("What exactly are you testing?")).toHaveValue("");
  expect(Object.values((await saved(page)).workspaces)[0].bets).toHaveLength(1);
});

test("a new bet starts from the business that is open", async ({ page, isMobile }) => {
  test.skip(isMobile, "the switcher sits in a menu there");
  await openExample(page, "Tidewater Plumbing");
  await openExample(page, "Lantern Tide");
  await page.getByRole("link", { name: /Bets/ }).first().click();
  await page.locator("main").locator(`a[href^="/app/bets/new"]`).first().click();
  await page.getByLabel("What exactly are you testing?").fill("Typed for the game");
  await page.locator("select").first().selectOption("example-plumber");
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/bets/new");
  await expect(page.getByLabel("What exactly are you testing?")).toHaveValue("");
  await expect(page.getByLabel(/Most one enquiry may cost/)).toBeVisible();
});

test("typing a launch date a digit at a time never loses the old one", async ({ page }) => {
  await openExample(page, "Lantern Tide");
  await page.goto("/app/launch");
  const box = page.locator('input[type="date"]');
  const was = await box.inputValue();
  const date = async () => { const s = await saved(page); return s.workspaces[s.activeId].launchDate; };
  await box.focus();
  await page.keyboard.type("1406");
  await page.keyboard.type("20");
  expect(await date()).toBeTruthy();
  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await box.blur();
  await expect(page.getByText("Pick a year from 2020 to 2099")).toBeVisible();
  await box.fill("2028-06-14");
  expect(await date()).toBe("2028-06-14");
  expect(was).not.toBe("2028-06-14");
  await box.fill("");
  await expect(page.getByText("When does it come out?")).toBeVisible();
});

test("an import that is not one day per row, or in another currency, says so", async ({ page }) => {
  const clean = watch(page);
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/bets/ex-refit");
  await page.getByRole("button", { name: /Import from Google/ }).click();
  const send = (text: string) => page.locator('input[type="file"]').setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
  await send("Reporting starts,Reporting ends,Amount spent (USD),Results\n2026-11-01,2026-11-30,900,30\n");
  await expect(page.getByRole("dialog")).toContainText("covers several days");
  await send("Day,Amount spent (JPY),Results\n2026-11-02,15000,3\n");
  await expect(page.getByRole("dialog")).toContainText("This file is in JPY");
  clean();
});

test("two tabs keep two businesses open", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "phones show one page at a time");
  await openExample(page, "Tidewater Plumbing");
  const other = await context.newPage();
  await openExample(other, "Lantern Tide");
  await expect(page.locator("select").first().locator("option:checked")).toHaveText(/Tidewater/);
  await page.goto("/app/links");
  await page.reload();
  await expect(page.locator("select").first().locator("option:checked")).toHaveText(/Tidewater/);
  await expect(other.locator("select").first().locator("option:checked")).toHaveText(/Lantern/);
});

test("what has the focus is never under the bottom bar on a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "only phones have the bar");
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/numbers");
  await expect(page.locator("nav.fixed")).toBeVisible();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const over = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement, bar = document.querySelector("nav.fixed")!;
      if (!el || el === document.body || bar.contains(el)) return 0;
      return el.getBoundingClientRect().bottom - bar.getBoundingClientRect().top;
    });
    expect(over, `tab ${i}`).toBeLessThanOrEqual(1);
  }
});

test("zero is explained instead of ignored", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/numbers");
  const box = page.getByLabel(/What does a typical new customer pay/);
  await box.fill("0");
  await expect(box).toHaveValue("0");
  await expect(page.getByText("At zero no marketing can pay back")).toBeVisible();
});

test("a damaged save does not lock the app, and is kept", async ({ page }) => {
  await page.goto("/how-it-decides");
  await page.evaluate(() => localStorage.setItem("thresh-v1", '{"state":{"workspaces":{"a":{"id'));
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: /Nothing here yet/ })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("thresh-v1-damaged"))).toContain('"workspaces"');
});

test("a browser that cannot save says so instead of saying added", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/bets");
  await page.getByRole("link", { name: /boiler/i }).first().click();
  await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await page.getByLabel("Money spent").fill("12");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Not saved" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "not saving your work" })).toBeInViewport();
});

test("after adding results the first number is ready for the next line", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/bets");
  await page.getByRole("link", { name: /boiler/i }).first().click();
  await page.getByLabel("Money spent").fill("12");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Results added")).toBeVisible();
  await expect(page.getByLabel("Money spent")).toBeFocused();
});

test("text can still be copied when the browser forbids it", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/report");
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("no")); });
  await page.getByRole("button", { name: /^Copy/ }).first().click();
  const box = page.getByLabel("Text to copy");
  await expect(box).toBeFocused();
  expect(await box.evaluate((e: HTMLTextAreaElement) => e.selectionEnd - e.selectionStart)).toBeGreaterThan(40);
});
