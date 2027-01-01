import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { expectOwnOriginsOnly } from "./origins";
import { ROUTES } from "./routes";
import { expectOnlyListedStorage } from "./storage";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const route of ROUTES) {
  test(`no axe violations (WCAG 2.2 AA tags) and no third-party requests on ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("main#main-content")).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    const summary = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      targets: v.nodes.map((n) => n.target.join(" ")),
    }));
    expect(summary).toEqual([]);
    await expectOwnOriginsOnly(page);
    await expectOnlyListedStorage(page);
  });
}

test("every route has lang en-GB, a title and a single h1", async ({ page }) => {
  // One test visits every route in turn: budget per route, not a flat 30 s for the whole list.
  test.setTimeout(ROUTES.length * 3_000);
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
    await expect(page).toHaveTitle(/RobotID/);
    await expect(page.locator("h1")).toHaveCount(1);
  }
});
