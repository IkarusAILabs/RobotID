import { defineConfig, devices } from "@playwright/test";

/**
 * Integration e2e against a local Supabase stack (`supabase start`: auth, rest, kong,
 * mailpit). Needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY set before
 * `next build`, and Mailpit's API (MAILPIT_URL, default http://127.0.0.1:54324).
 *
 * The base URL is 127.0.0.1, not localhost: it must match supabase/config.toml `site_url`
 * and `additional_redirect_urls`, and cookies are per host.
 *
 * Serial, no retries: Supabase allows one email per address per minute (`max_frequency`),
 * so a retry within a minute would fail for the wrong reason.
 */
const PORT = 3000;
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./e2e-integration",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: "playwright-report/integration" }]]
    : "list",
  outputDir: "test-results/integration",
  use: {
    baseURL,
    // A control that is not there fails then, and not when the whole test runs out of time.
    actionTimeout: 30_000,
    trace: "retain-on-failure",
  },
  projects: [{ name: "integration-chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Requires a prior `next build` with the Supabase env vars set. Reuses a server the CI
    // job already started.
    command: "pnpm start",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
