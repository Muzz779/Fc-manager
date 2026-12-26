import { expect, test, type Browser, type Page } from "@playwright/test";
import { openExample } from "./helpers";

const PASSWORD = "correct-horse-battery";
const address = (tag: string) => `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

async function join(page: Page, email: string, mode: "Create account" | "Sign in") {
  await page.goto("/app/settings");
  const box = page.locator("#account");
  await box.getByRole("radio", { name: mode }).check();
  await box.getByLabel("Email").fill(email);
  await box.getByLabel("Password").fill(PASSWORD);
  await box.getByRole("button", { name: mode }).click();
}
async function start(page: Page, name: string) {
  await page.goto("/app/setup");
  await page.getByLabel("Name of the business").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /forecast/i }).click();
  await expect(page).toHaveURL(/\/app\/forecast/);
}
const saved = (page: Page) => expect(page.getByText("Saved to your account").first()).toBeVisible();
const device = async (browser: Browser) => (await browser.newContext()).newPage();

test("work made before signing up follows the owner to another device, both ways", async ({ browser }) => {
  const email = address("sync");
  const one = await device(browser);
  await start(one, "Harbour Dental");
  await join(one, email, "Create account");
  await expect(one.getByText(email)).toBeVisible();
  await saved(one);

  const two = await device(browser);
  await openExample(two, "Tidewater Plumbing");
  await join(two, email, "Sign in");
  await expect(two.getByText(email)).toBeVisible();
  await two.locator("select").first().selectOption({ label: "Harbour Dental" });

  // Both devices add a link while the other is not looking.
  for (const [page, name] of [[one, "From one"], [two, "From two"]] as const) {
    await page.goto("/app/links");
    await page.getByLabel("Page to send people to").fill("harbour.example");
    await page.getByLabel(/^Campaign/).fill(name);
    await page.getByRole("button", { name: "Save this link" }).click();
    await page.waitForTimeout(3500);
  }
  await one.reload();
  await expect(one.getByText("From two", { exact: true })).toBeVisible();
  await expect(one.getByText("From one", { exact: true })).toBeVisible();

  // Examples stay on the device they were opened on.
  const list = await one.evaluate(async () => (await (await fetch("/api/sync")).json()).list.length);
  expect(list).toBe(1);

  // Delete on one, gone from the other.
  await one.goto("/app/settings");
  await one.getByRole("button", { name: "Delete Harbour Dental" }).click();
  await one.getByRole("button", { name: "Delete it" }).click();
  await one.waitForTimeout(3000);
  await two.reload();
  await expect(two.locator("select").first()).not.toContainText("Harbour Dental");
});

test("signing out clears this browser, and a stranger sees nothing", async ({ browser }) => {
  const email = address("out");
  const page = await device(browser);
  await start(page, "Private Matters");
  await join(page, email, "Create account");
  await saved(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("thresh-v1") ?? "")).not.toContain("Private Matters");
  await page.goto("/app/settings");
  await join(page, address("stranger"), "Create account");
  await expect(page.getByText(/Signed in as/)).toBeVisible();
  expect(await page.evaluate(async () => (await (await fetch("/api/sync")).json()).list.length)).toBe(0);
});

test("wrong password is explained, and deleting the account removes everything", async ({ browser }) => {
  const email = address("gone");
  const page = await device(browser);
  await start(page, "Short Lived");
  await join(page, email, "Create account");
  await saved(page);
  await page.getByRole("button", { name: "Delete my account" }).click();
  const box = page.getByRole("dialog");
  await box.getByLabel("Your password").fill("not-my-password");
  await box.getByRole("button", { name: "Delete everything" }).click();
  await expect(box.getByText("That password is not right.")).toBeVisible();
  await box.getByLabel("Your password").fill(PASSWORD);
  await box.getByRole("button", { name: "Delete everything" }).click();
  await expect.poll(() => page.evaluate(async () => (await fetch("/api/sync")).status)).toBe(401);
  await page.goto("/app/settings");
  await join(page, email, "Sign in");
  await expect(page.getByText("That email and password do not match")).toBeVisible();
});

test("one account cannot read or change another's work", async ({ browser }) => {
  const a = await device(browser);
  await start(a, "Mine");
  await join(a, address("a"), "Create account");
  await saved(a);
  const row = await a.evaluate(async () => (await (await fetch("/api/sync")).json()).changed[0]);

  const b = await device(browser);
  await b.goto("/app");
  await join(b, address("b"), "Create account");
  await expect(b.getByText(/Signed in as/)).toBeVisible();
  const tries = await b.evaluate(async (r) => {
    const put = (baseVersion: number) => fetch(`/api/sync/${r.id}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ baseVersion, data: { ...r.data, name: "Taken" } }) });
    const over = (await put(r.version)).status;
    await fetch(`/api/sync/${r.id}`, { method: "DELETE" });
    return { over };
  }, row);
  expect(tries.over).toBe(404);
  const still = await a.evaluate(async () => (await (await fetch("/api/sync")).json()).changed[0].data.name);
  expect(still).toBe("Mine");
});

test("the server refuses other sites, bad shapes and strangers", async ({ request }) => {
  expect((await request.get("/api/sync")).status()).toBe(401);
  expect((await request.put("/api/sync/x", { data: {}, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  expect((await request.put("/api/sync/x", { data: {}, headers: { origin: "http://localhost:3101" } })).status()).toBe(401);
  expect((await request.post("/api/ai/ask", { data: {}, headers: { origin: "http://localhost:3101" } })).status()).toBe(401);
});

test("the writer and the assistant work for a signed-in owner", async ({ browser }) => {
  const page = await device(browser);
  await openExample(page, "Tidewater Plumbing");
  await join(page, address("ai"), "Create account");
  await expect(page.getByText(/Signed in as/)).toBeVisible();
  await page.goto("/app/studio?format=google-rsa");
  await page.getByRole("button", { name: /Write (first|new) drafts/ }).click();
  await expect(page.getByLabel("Headlines, version 1", { exact: true })).toHaveValue("Draft headline");
  await page.goto("/app/ask");
  await page.getByRole("button", { name: "Where am I losing money?" }).click();
  const log = page.getByRole("log");
  await expect(log.getByRole("listitem")).toHaveCount(2);
  await expect(log.locator("strong")).toHaveText("1 enquiry");
});
