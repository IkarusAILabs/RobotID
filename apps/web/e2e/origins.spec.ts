import { expect, test, type Page } from "@playwright/test";
import { expectOwnOriginsOnly } from "./origins";

/*
 * SEC-08: every page in a11y.spec.ts and every page the integration tests check for accessibility
 * is also checked for third-party requests. These tests show that the check can fail, and that
 * the content security policy stops a tracker that got past it. Nothing leaves the test machine.
 */
const TRACKER = "https://tracker.example/pixel.png";

const addPixel = (page: Page) =>
  page.evaluate(
    (src) =>
      new Promise<string>((done) => {
        document.addEventListener("securitypolicyviolation", (e) => done(`blocked ${e.blockedURI}`));
        const img = new Image();
        img.onload = () => done("loaded");
        img.onerror = () => setTimeout(() => done("failed"), 500);
        img.src = src;
        document.body.append(img);
      }),
    TRACKER,
  );

test.describe("without the content security policy", () => {
  test.use({ bypassCSP: true });
  test("the check notices a tracking pixel", async ({ page }) => {
    await page.route("https://tracker.example/**", (route) =>
      route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' }),
    );
    await page.goto("/about");
    await expectOwnOriginsOnly(page);
    expect(await addPixel(page)).toBe("loaded");
    await expect(expectOwnOriginsOnly(page)).rejects.toThrow(/tracker\.example/);
  });
});

test("the content security policy blocks a tracking pixel", async ({ page }) => {
  await page.route("https://tracker.example/**", (route) => route.abort());
  await page.goto("/about");
  expect(await addPixel(page)).toContain("blocked https://tracker.example");
});
