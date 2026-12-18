import { appendFileSync } from "node:fs";
import process from "node:process";
import { expect, test, devices, type BrowserContext, type Page } from "@playwright/test";

/**
 * PERF-01 lab check for LCP and CLS (architecture_overview.md §11.1: LCP ≤ 2.5 s, CLS ≤ 0.1).
 * A phone-sized Chromium with 4× CPU slowdown and a throttled "fast 3G/slow 4G" link stands in
 * for a mid-range phone. A CI runner is not a reference device, so this catches regressions;
 * real-device budgets are PRD-03 and real-user numbers OBS-04. INP needs real users and is not
 * measured here.
 */
const ROUTES = ["/", "/universe", "/academy", "/explore", "/ready", "/journey"];
const LCP_MS = 2500;
const CLS = 0.1;

test.use({ ...devices["Pixel 5"], browserName: "chromium" });

/** Writes one row to the GitHub job summary when running in Actions. */
function report(row: string) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, `- ${row}\n`);
}

async function measure(page: Page, context: BrowserContext, route: string, prefs?: object) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await page.addInitScript(
    (stored) => {
      if (stored) window.localStorage.setItem("display-preferences", stored);
      const w = window as unknown as { __lcp: number; __cls: number };
      w.__lcp = 0;
      w.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!e.hadRecentInput) w.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    },
    prefs ? JSON.stringify(prefs) : null,
  );
  await page.goto(route, { waitUntil: "load" });
  // Settled: no network for 500 ms, then two animation frames for late layout work.
  await page.waitForLoadState("networkidle");
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  return page.evaluate(() => {
    const w = window as unknown as { __lcp: number; __cls: number };
    return { lcp: w.__lcp, cls: w.__cls };
  });
}

function check(label: string, { lcp, cls }: { lcp: number; cls: number }) {
  const line = `${label} | LCP ${Math.round(lcp)} ms | CLS ${cls.toFixed(3)}`;
  console.log(line);
  report(line);
  expect(lcp, "LCP was not recorded").toBeGreaterThan(0);
  expect(lcp).toBeLessThanOrEqual(LCP_MS);
  expect(cls).toBeLessThanOrEqual(CLS);
}

for (const route of ROUTES) {
  test(`LCP and CLS within budget on ${route}`, async ({ page, context }) => {
    check(route, await measure(page, context, route));
  });
}

// PRF-03: saved Large text and reduced motion are applied in <head>, so the page does not reflow.
test("saved display settings apply before first paint (no layout shift)", async ({
  page,
  context,
}) => {
  const result = await measure(page, context, "/", {
    reducedMotion: true,
    prefer2d: true,
    textSize: "x_large",
  });
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "x_large");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  check("/ (Extra large text, reduced motion, 2D)", result);
});
