import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, fillDob, uniqueEmail, waitForOtp } from "./helpers";

/*
 * (c) Assessed checks: a new reader takes the seeded sample check, the score-attempt Edge Function
 * scores it and records provisional evidence, and My Journey shows the pending re-check and the
 * entry milestone. (The 7-day confirmation is covered by pgTAP 018.)
 */
test("(c) passing an assessed check records a pending re-check and the entry milestone", async ({ page }) => {
  test.setTimeout(180_000);

  // Visitors can see the checks but must sign in to take one.
  await page.goto("/ready/checks");
  await expect(page.getByTestId("checks-list")).toContainText("Sample check: evidence assessment");
  await expect(page.getByTestId("checks-list")).toContainText("Sign in to take this check");
  await expectNoAxeViolations(page);

  const email = uniqueEmail("checks");
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(new Date().getFullYear() - 30));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("6-digit code").fill(await waitForOtp(email, since));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/profile$/);

  await page.goto("/ready/checks/sample-check");
  await expect(page.getByTestId("check-state")).toContainText("3 attempts left");
  await page.getByRole("button", { name: "Start the check" }).click();
  const questions = page.getByTestId("check-question");
  await expect(questions).toHaveCount(3);
  // Submitting early asks for every answer.
  await page.getByRole("button", { name: "Submit my answers" }).click();
  await expect(page.getByTestId("check-status")).toContainText("Answer every question first (3 to go)");
  for (let i = 0; i < 3; i += 1) await questions.nth(i).getByLabel(/^Sample answer/).check();
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Submit my answers" }).click();
  await expect(page.getByTestId("check-result")).toContainText("Passed. 3 of 3 right.");
  await expect(page.getByTestId("check-result")).toContainText("take the re-check from");

  // The check now waits for the re-check; it cannot be started again yet.
  await page.reload();
  await expect(page.getByTestId("check-state")).toContainText("Take the re-check from");
  await expect(page.getByRole("button", { name: "Start the check" })).toHaveCount(0);

  await page.goto("/journey");
  const levels = page.getByTestId("journey-levels");
  await expect(levels).toContainText("Your milestone: Level 1 · Robotics Explorer");
  await expect(page.getByTestId("level-evidence_assessment")).toContainText("Recognise passed, re-check from");
  await expect(page.getByTestId("level-critical_thinking")).toContainText("No confirmed level yet");
  await expect(page.getByTestId("rank-reached-robotics_explorer")).toContainText("your current level");
  // Badges load for a signed-in reader, with special achievements in a row of their own (PRF-02).
  await expect(page.getByTestId("journey-badges")).toContainText("No badges yet");
  await expect(page.getByTestId("journey-badges").getByRole("link", { name: "assessed check", exact: true })).toHaveAttribute(
    "href",
    "/ready/checks",
  );
  await expect(page.getByTestId("journey-special-achievements")).toContainText("None can be earned yet");
  await expectNoAxeViolations(page);
});
