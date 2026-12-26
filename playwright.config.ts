import { defineConfig, devices } from "@playwright/test";

// Accounts are only tested when a throwaway database is given. Its tables are emptied.
const testDb = process.env.TEST_DATABASE_URL;
const guest = "http://localhost:3100";
const cloud = "http://localhost:3101";
const base = { NEXT_TELEMETRY_DISABLED: "1", AI_FAKE: "1", ALLOW_GUEST_AI: "" };

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: "list",
  use: { trace: "retain-on-failure", locale: "en-GB", timezoneId: "Europe/London" },
  projects: [
    { name: "desktop", testMatch: /guest|axe/, use: { ...devices["Desktop Chrome"], baseURL: guest } },
    { name: "phone", testMatch: /guest|axe/, use: { ...devices["Pixel 7"], baseURL: guest } },
    ...(testDb ? [{ name: "accounts", testMatch: /cloud/, use: { ...devices["Desktop Chrome"], baseURL: cloud } }] : []),
  ],
  webServer: [
    { command: "npx next start -p 3100", url: guest, reuseExistingServer: false, env: { ...base, DATABASE_URL: "", BETTER_AUTH_SECRET: "" } },
    ...(testDb ? [{ command: "npx next start -p 3101", url: cloud, reuseExistingServer: false, env: { ...base, DATABASE_URL: testDb, BETTER_AUTH_SECRET: "test-only-secret-not-used-anywhere-else", BETTER_AUTH_URL: cloud, DISABLE_RATE_LIMIT_FOR_TESTS: "1", RESEND_API_KEY: "", EMAIL_FROM: "" } }] : []),
  ],
});
