import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations, fillDob, uniqueEmail, waitForOtp } from "./helpers";

/*
 * Scored case studies: a visitor can work through the seeded sample case but not have it scored; a
 * signed-in reader gets feedback per criterion from the score-attempt Edge Function, which replays
 * the path. (Import, versions and privacy are covered by pgTAP 028.)
 */
async function decide(page: Page, reasons: string[], option: string) {
  const step = page.getByTestId("study-step");
  for (const r of reasons) await step.getByLabel(r).check();
  await step.getByLabel(option).check();
  await step.getByRole("button", { name: "Decide" }).click();
  await expect(page.getByTestId("study-consequence")).toContainText("Sample consequence.");
  await page.getByTestId("study-consequence").getByRole("button").click();
}

test("a case study is playable by anyone and scored for a signed-in reader", async ({ page }) => {
  test.setTimeout(180_000);

  await page.goto("/case-studies");
  await page.getByTestId("case-studies-list").getByRole("link", { name: "Sample case: a placeholder" }).click();
  await expect(page.getByTestId("study-step")).toContainText("Sample decision 1");
  // Deciding too early asks for a reason and an option.
  await page.getByRole("button", { name: "Decide" }).click();
  await expect(page.getByTestId("study-step")).toContainText("Choose at least one.");
  await expect(page.getByTestId("study-step")).toContainText("Choose an option.");
  await expectNoAxeViolations(page);
  await decide(page, ["Good reason one"], "Carry on");
  await decide(page, ["Good reason one"], "Stop");
  await decide(page, ["Good reason one"], "Ask for more information");
  await expect(page.getByTestId("study-debrief")).toContainText("Sample point to take away.");
  await expect(page.getByTestId("study-scoring")).toContainText("Sign in");
  await expect(page.getByRole("button", { name: "Score my reasons" })).toHaveCount(0);

  const email = uniqueEmail("cases");
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(new Date().getFullYear() - 30));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("6-digit code").fill(await waitForOtp(email, since));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/profile$/);

  await page.goto("/case-studies/sample-case");
  await decide(page, ["Good reason one", "Good reason two", "Good reason three"], "Carry on");
  await decide(page, ["Good reason one", "Weak reason one"], "Stop");
  await decide(page, ["Weak reason one"], "Ask for more information");
  await page.getByRole("button", { name: "Score my reasons" }).click();
  const feedback = page.getByTestId("study-scoring").getByTestId("study-feedback");
  await expect(feedback).toContainText("Issue recognition: Advanced");
  await expect(feedback).toContainText("Use of evidence: Developing");
  await expect(feedback).toContainText("Proportionate, actionable decision: Beginning");
  await expectNoAxeViolations(page);

  await page.reload();
  await expect(page.getByTestId("case-last-result")).toBeVisible();
  await page.goto("/journey");
  await expect(page.getByTestId("rank-reached-robotics_explorer")).toContainText("your current level");
});
