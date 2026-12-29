import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  expectNoAxeViolations,
  fillDob,
  signInWithEmailCode,
  uniqueEmail,
  verifyTotp,
  waitForEmailCooldown,
  waitForOtp,
} from "./helpers";

/*
 * (p) Phase 4 increment 1: a senior editor publishes the lesson checks; a reader saves their
 * answers, the score-attempt Edge Function scores them, and only that reader sees the result on
 * My Journey.
 */
test("(p) saved lesson answers are scored on the server and shown privately on My Journey", async ({ browser }) => {
  test.setTimeout(300_000);

  // ---- Senior editor publishes the checks
  const staffContext = await browser.newContext();
  const staff = await staffContext.newPage();
  await waitForEmailCooldown(ACCOUNTS.seniorEditor);
  await signInWithEmailCode(staff, ACCOUNTS.seniorEditor, "/studio/lessons");
  await verifyTotp(staff, SEED_TOTP_SECRET);
  await expect(staff).toHaveURL(/\/studio\/lessons$/);
  await expect(staff.getByRole("heading", { level: 1, name: "Lesson checks" })).toBeVisible();
  await staff.getByLabel(/I have read the questions and answers/).check();
  await staff.getByRole("button", { name: "Publish lesson checks" }).click();
  await expect(staff).toHaveURL(/\?done=published$/);
  await expect(staff.getByTestId("lesson-check-demo-or-deployment")).toContainText("Published and up to date (2 questions)");
  await expectNoAxeViolations(staff);

  // The same editor chooses the case study for the home page, then takes it off again (HOME-04).
  await staff.goto("/studio/cases");
  await staff.getByRole("button", { name: "Feature “Sample case: a placeholder” on the home page" }).click();
  await expect(staff).toHaveURL(/\?done=featured$/);
  await expect(staff.getByRole("button", { name: "Stop featuring “Sample case: a placeholder”" })).toBeVisible();
  await expectNoAxeViolations(staff);
  await staff.goto("/");
  const featured = staff.getByTestId("home-featured-case");
  await expect(featured).toContainText("A fictionalised case. It has a content note");
  await expectNoAxeViolations(staff);
  await featured.getByRole("link", { name: "Sample case: a placeholder" }).click();
  await expect(staff).toHaveURL(/\/case-studies\/sample-case$/);
  await staff.goto("/studio/cases");
  await staff.getByRole("button", { name: "Stop featuring “Sample case: a placeholder”" }).click();
  await expect(staff).toHaveURL(/\?done=unfeatured$/);
  await staff.goto("/");
  await expect(staff.getByTestId("home-featured-case")).toHaveCount(0);
  await staffContext.close();

  // ---- A new reader answers lesson 1 and saves: right on question 1, wrong on question 2
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = uniqueEmail("practice");
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(new Date().getFullYear() - 30));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("6-digit code").fill(await waitForOtp(email, since));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/profile$/);

  // Home points a new reader to the first lesson (HOME-02).
  await page.goto("/");
  await expect(page.getByTestId("continue-learning")).toContainText("Lesson 1 of 5");

  await page.goto("/journey");
  await expect(page.getByTestId("journey-practice")).toContainText("0 of 5 lesson checks saved");

  await page.goto("/ready/work/path/demo-or-deployment");
  const questions = page.getByTestId("retrieval-question");
  await questions.nth(0).getByLabel("Only demonstrated").check();
  await questions.nth(1).getByLabel("Deployed").check();
  await page.getByRole("button", { name: "Save my answers to My Journey" }).click();
  await expect(page.getByTestId("practice-save-status")).toContainText("Saved. 1 of 2 right this time.");
  await expectNoAxeViolations(page);

  await page.getByRole("link", { name: "See My Journey" }).click();
  await expect(page).toHaveURL(/\/journey$/);
  const record = page.getByTestId("journey-practice");
  await expect(record).toContainText("1 of 5 lesson checks saved");
  await expect(record).toContainText("1 of 2 right, saved");
  await expectNoAxeViolations(page);

  // Home now points to the next lesson.
  await page.goto("/");
  const next = page.getByTestId("continue-learning");
  await expect(next).toContainText("Lesson 2 of 5");
  await next.getByRole("link", { name: "Open the lesson" }).click();
  await expect(page).toHaveURL(/\/ready\/work\/path\/reading-a-claim$/);
  await expect(page.getByRole("heading", { level: 1, name: "Reading a robot claim" })).toBeVisible();
  await context.close();

  // ---- Signed out, the page shows no one's record
  const anon = await browser.newPage();
  await anon.goto("/journey");
  await expect(anon.getByTestId("journey-practice")).toHaveCount(0);
  await expect(anon.getByTestId("journey-status")).toContainText("Sign in");
  await anon.goto("/");
  await expect(anon.getByTestId("home-dod")).toBeVisible();
  await expect(anon.getByTestId("continue-learning")).toHaveCount(0);
  await anon.close();
});
