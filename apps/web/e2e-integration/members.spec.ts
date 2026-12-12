import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, fillDob, uniqueEmail, waitForOtp } from "./helpers";

test("(m) early-access readiness content is for signed-in readers only", async ({ page }) => {
  // Signed out: every members page sends the visitor to sign in and back.
  for (const path of ["/ready/members", "/ready/members/sample-guide", "/ready/members/cases/sample-case"]) {
    await page.goto(path);
    const next = encodeURIComponent(path).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(page).toHaveURL(new RegExp(`/auth/sign-in\\?next=${next}$`));
  }
  // The reader functions refuse visitors without an account.
  const anon = await page.request.post(
    `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321").replace(/\/$/, "")}/rest/v1/rpc/member_documents`,
    { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", "Content-Type": "application/json" }, data: {} },
  );
  expect(anon.ok()).toBe(false);

  // A brand-new adult account (its own address, so no other test's email limit applies).
  const email = uniqueEmail("member");
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(new Date().getFullYear() - 30));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("6-digit code").fill(await waitForOtp(email, since));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/profile$/);

  await page.goto("/ready/members");
  await expect(page.getByTestId("early-access")).toBeVisible();
  await page.getByRole("link", { name: "Sample early-access guide" }).click();
  await expect(page).toHaveURL(/\/ready\/members\/sample-guide$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sample early-access guide" })).toBeVisible();
  await expect(page.getByText("This placeholder stands in")).toBeVisible();
  // Reviewers' notes never reach readers, not even in the page source.
  expect(await page.content()).not.toContain("Sample reviewer note");
  await expectNoAxeViolations(page);

  await page.goto("/ready/members");
  await page.getByRole("link", { name: "Sample early-access case" }).click();
  const step = page.getByTestId("case-step");
  await step.getByLabel("Check the facts first.").check();
  await step.getByRole("button", { name: "Decide" }).click();
  await expect(page.getByTestId("case-feedback")).toContainText("Strong choice");
  await expectNoAxeViolations(page);

  // A guide slug is not a case and vice versa.
  const wrong = await page.goto("/ready/members/cases/sample-guide");
  expect(wrong?.status()).toBe(404);
});
