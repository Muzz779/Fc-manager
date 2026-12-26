import { expect, type Page } from "@playwright/test";

/** Fails the test if the page logs an error or throws. */
export function watch(page: Page, ignore: RegExp[] = []) {
  const errors: string[] = [];
  const keep = (t: string) => { if (!ignore.some((r) => r.test(t))) errors.push(t); };
  page.on("console", (m) => { if (m.type() === "error") keep(m.text()); });
  page.on("pageerror", (e) => keep(e.message));
  return () => expect(errors).toEqual([]);
}

export async function openExample(page: Page, name: "Tidewater Plumbing" | "Lantern Tide") {
  await page.goto("/examples");
  await page.getByRole("button", { name: `Open ${name}` }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
}
