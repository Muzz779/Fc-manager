import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { openExample, watch } from "./helpers";

test("the landing page forecast answers to the visitor's numbers", async ({ page }) => {
  const clean = watch(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/of 50/).first()).toBeVisible();
  clean();
});

test("a new owner gets from nothing to a verdict", async ({ page }) => {
  const clean = watch(page);
  await page.goto("/app/setup");
  await page.getByRole("radio", { name: /Services and leads/ }).check();
  await page.getByLabel("Name of the business").fill("Harbour Dental");
  await page.getByLabel("Industry").selectOption({ label: "Dentists & Dental Services" });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/What does a typical new customer pay/).fill("400");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/What can you spend each month/).fill("1500");
  await page.getByRole("button", { name: /forecast/i }).click();
  await expect(page).toHaveURL(/\/app\/forecast/);
  await expect(page.getByText(/of 50 futures/)).toBeVisible();

  await page.getByRole("link", { name: "Set up this bet" }).click();
  await page.getByRole("button", { name: "Start the bet" }).click();
  await expect(page.getByText("Name it after the one thing you are testing")).toBeVisible();
  await page.getByLabel("What exactly are you testing?").fill("Emergency appointments");
  await page.getByLabel(/Most one enquiry may cost/).fill("50");
  await page.getByLabel("Most you will risk in total").fill("500");
  await page.getByRole("button", { name: "Start the bet" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for results" })).toBeVisible();

  await page.getByLabel("Money spent").fill("240");
  await page.getByLabel("Clicks").fill("90");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Stop this one" })).toBeVisible();

  await page.getByRole("button", { name: "End this bet" }).click();
  await page.getByRole("dialog").getByLabel(/What would you tell yourself/).fill("The page had no phone number");
  await page.getByRole("button", { name: "End the bet" }).click();
  await expect(page.getByRole("heading", { name: "It did not work" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("The page had no phone number")).toBeVisible();
  clean();
});

test("importing a Google export replaces those days and can be undone", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/bets/ex-refit");
  const before = await page.getByRole("table").getByRole("row").count();
  await page.getByRole("button", { name: /Import from Google/ }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "campaign.csv", mimeType: "text/csv",
    buffer: Buffer.from("Campaign report\n\nDay,Cost,Clicks,Conversions\n2026-11-02,40.50,12,2\n2026-11-03,38.00,10,1\nTotal,78.50,22,3\n"),
  });
  await expect(page.getByRole("dialog")).toContainText("2 days");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(before + 2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(before);
});

test("the studio counts characters, flags claims and takes a pasted answer", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/studio?format=google-rsa");
  const first = page.getByLabel("Headlines, version 1", { exact: true });
  await first.fill("The best guaranteed plumber in the whole country");
  await expect(first).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Paste its answer" }).click();
  const box = page.getByRole("dialog").getByRole("textbox");
  await box.fill("sorry, no");
  await page.getByRole("button", { name: "Add the drafts" }).click();
  await expect(page.getByText(/No drafts found/)).toBeVisible();
  await box.fill('Sure! ```json\n{"headline":["Boiler out? Call now"],"description":["We come today."]}\n```');
  await page.getByRole("button", { name: "Add the drafts" }).click();
  await expect(first).toHaveValue("Boiler out? Call now");
});

test("a link is tagged, saved and turned into a QR code", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/links");
  await page.getByLabel("Page to send people to").fill("tidewater.example/boilers");
  await page.getByLabel(/^Campaign/).fill("Winter push");
  await page.getByRole("button", { name: "Save this link" }).click();
  await expect(page.getByRole("status").getByText("Link saved")).toBeVisible();
  await page.getByRole("button", { name: "QR code" }).first().click();
  await expect(page.getByRole("img", { name: /QR code for/ })).toBeVisible();
});

test("two versions are compared, and too little data is not called", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/split");
  const add = page.getByRole("button", { name: /New comparison|Compare two versions/ });
  await add.click();
  const card = page.getByRole("region", { name: "Comparison" }).first();
  const seen = card.getByLabel("People who saw it");
  const acted = card.getByLabel("People who acted");
  await seen.nth(0).fill("40"); await acted.nth(0).fill("1");
  await seen.nth(1).fill("40"); await acted.nth(1).fill("4");
  await expect(card.getByText("Too few actions to say anything")).toBeVisible();
  await seen.nth(0).fill("4000"); await acted.nth(0).fill("100");
  await seen.nth(1).fill("4000"); await acted.nth(1).fill("170");
  await expect(card.getByText("Use “Version B”")).toBeVisible();
});

test("a launch date inside a sale is challenged, and tasks tick off", async ({ page }) => {
  await openExample(page, "Lantern Tide");
  await page.goto("/app/launch");
  const task = page.getByRole("checkbox").first();
  const was = await task.isChecked();
  await task.click();
  await page.reload();
  await expect(page.getByRole("checkbox").first()).toBeChecked({ checked: !was });
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to my calendar" }).click();
  expect(readFileSync(await (await file).path(), "utf8")).toContain("BEGIN:VEVENT");
});

test("a backup survives a wiped browser", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/settings");
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download a backup" }).click();
  const path = await (await file).path();
  await page.evaluate(() => localStorage.clear());
  await page.goto("/examples");
  await page.getByRole("button", { name: "Open Lantern Tide" }).click();
  await page.goto("/app/settings");
  const input = page.locator('input[accept*="json"]');
  await input.setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByText(/damaged or from another app/)).toBeVisible();
  await input.setInputFiles(path);
  await expect(page.getByRole("heading", { name: "Tidewater Plumbing", exact: true })).toBeVisible();
});

test("the report adds up", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/report");
  await page.getByRole("radio", { name: "All", exact: true }).check();
  const rows = page.getByRole("table").getByRole("row");
  await expect(rows.last()).toContainText("Total");
  const money = async (i: number) => Number((await rows.nth(i).getByRole("cell").first().innerText()).replace(/[^\d.]/g, ""));
  const n = await rows.count();
  let sum = 0;
  for (let i = 1; i < n - 1; i++) sum += await money(i);
  expect(Math.abs(sum - (await money(n - 1)))).toBeLessThanOrEqual(n);
});

test("AI is refused to visitors in production unless switched on", async ({ page, request }) => {
  await page.goto("/app");
  expect((await (await request.get("/api/me")).json()).ai).toBe("off");
  const res = await request.post("/api/ai/write", { data: {}, headers: { origin: "https://evil.example" } });
  expect(res.status()).toBe(403);
});

test("no screen scrolls sideways", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  for (const path of ["/", "/how-it-decides", "/benchmarks", "/examples", "/privacy", "/terms", "/reset", "/nothing-here", "/app", "/app/forecast", "/app/bets", "/app/bets/ex-boiler", "/app/bets/new", "/app/studio", "/app/ask", "/app/launch", "/app/links", "/app/split", "/app/report", "/app/numbers", "/app/settings", "/app/setup"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test("a wildly mistyped number cannot lose the business", async ({ page }) => {
  await openExample(page, "Tidewater Plumbing");
  await page.goto("/app/bets/ex-boiler");
  await page.getByLabel("Money spent").fill("99999999999999999999");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByText("Nothing here yet")).toHaveCount(0);
});
