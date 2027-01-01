import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";

test.describe("on a phone-sized screen", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test("the menu folds behind a button, opens, and closes after navigating", async ({ page }) => {
    await page.goto("/");
    const menu = page.getByRole("button", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    const primary = page.getByRole("navigation", { name: "Primary" });
    await expect(primary.getByRole("link", { name: "Readiness Academy" })).toBeHidden();

    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await primary.getByRole("link", { name: "Readiness Academy" }).click();
    await expect(page).toHaveURL(/\/ready$/);
    await expect(page.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
    await expect(primary.getByRole("link", { name: "Readiness Academy" })).toBeHidden();
  });

  for (const route of ROUTES) {
    test(`${route} fits the screen without sideways scrolling`, async ({ page }) => {
      await page.goto(route);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("the open menu passes axe", async ({ page }) => {
    // Reduced motion removes the page's looping animations, which made contrast readings vary.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Readiness Academy" })).toBeVisible();
    // Contrast is only meaningful once the menu has finished fading in (this check was flaky).
    await page.evaluate(() =>
      Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => undefined))),
    );
    await page.waitForTimeout(300);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

test("desktop shows the full menu and no Menu button", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Readiness Academy" })).toBeVisible();
});

test("home carries search and sharing metadata", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https?:\/\/[^/]+\/?$/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Understand their evidence/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute("href", /icon/);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}") as {
    "@graph"?: { "@type": string }[];
  };
  expect(ld["@graph"]?.map((n) => n["@type"])).toEqual(["WebSite", "Organization"]);
});

test("each public page has its own canonical address", async ({ page }) => {
  await page.goto("/ready");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/ready$/);
  await page.goto("/universe");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/universe$/);
});

test("robots.txt keeps private areas out and points to the sitemap", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Allow: /");
  for (const p of ["/studio", "/auth", "/profile", "/workspace", "/solutions", "/trust", "/ready/members"]) expect(body).toContain(`Disallow: ${p}`);
  expect(body).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
});

test("the sitemap lists the public pages and no private ones", async ({ request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/ready</loc>", "/ready/demo-or-deployment</loc>", "/universe</loc>", "/methods</loc>"]) expect(body).toContain(p);
  expect(body).not.toContain("/studio");
  expect(body).not.toContain("/auth");
  expect(body).not.toContain("/workspace");
  expect(body).not.toContain("/solutions");
  expect(body).not.toContain("/ready/members");
  expect(body).not.toContain("drone-over-your-garden");
});

test("icons, manifest and social image are served", async ({ request }) => {
  for (const path of ["/icon.png", "/apple-icon.png", "/favicon.ico", "/brand/ikarus-ai-labs.png", "/opengraph-image"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
  }
  const manifest = (await (await request.get("/manifest.webmanifest")).json()) as { icons?: { src: string }[] };
  expect(manifest.icons?.[0]?.src).toBe("/icon.png");
});

test.describe("without JavaScript", () => {
  test.use({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  test("the full menu is shown and there is no Menu button", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Robotics Universe" })).toBeVisible();
  });
});

test("/health answers without a database and is never cached (OBS-02)", async ({ request }) => {
  const res = await request.get("/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["x-request-id"]).toBeTruthy();
  const body = await res.json();
  expect(body).toMatchObject({ status: "ok", database: "not_configured" });
  expect(Object.keys(body).sort()).toEqual(["checkedAt", "commit", "database", "maintenance", "status"]);
});
