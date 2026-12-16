import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";

test("the policy allows no inline or third-party scripts", async ({ request }) => {
  const res = await request.get("/");
  const csp = res.headers()["content-security-policy"] ?? "";
  const scriptSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src")) ?? "";
  expect(scriptSrc).toBe("script-src 'self'");
});

for (const route of ROUTES) {
  test(`no CSP violations on ${route}`, async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (msg) => {
      if (/content security policy/i.test(msg.text())) violations.push(msg.text());
    });
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        console.error(`Content Security Policy violation: ${e.violatedDirective} ${e.blockedURI}`);
      });
    });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    expect(violations).toEqual([]);
  });
}
