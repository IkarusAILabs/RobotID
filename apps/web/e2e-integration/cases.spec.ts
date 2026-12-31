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
  // The content note is a choice first: read a summary, start, or skip.
  await expect(page.getByTestId("study-note")).toContainText("Sample content note.");
  await page.getByRole("button", { name: "Read a summary first" }).click();
  await expect(page.getByTestId("study-note")).toContainText("Sample summary to read first.");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByTestId("study-step")).toContainText("Sample decision 1");
  // Deciding too early asks for a reason and an option.
  await page.getByRole("button", { name: "Decide" }).click();
  await expect(page.getByTestId("study-step")).toContainText("Choose at least one.");
  await expect(page.getByTestId("study-step")).toContainText("Choose an option.");
  await expectNoAxeViolations(page);
  await decide(page, ["Good reason one"], "Carry on");
  // A note on one stage: skipping goes to the debrief, with nothing to score.
  await expect(page.getByTestId("study-stage-note")).toContainText("Sample note on one stage.");
  await page.getByRole("button", { name: "Skip to the debrief" }).click();
  await expect(page.getByTestId("study-skipped")).toBeVisible();
  await expect(page.getByTestId("study-scoring")).toHaveCount(0);
  await expect(page.getByTestId("study-evidence")).toContainText("Boston Dynamics Spot");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Work through it again" }).click();
  await decide(page, ["Good reason one"], "Carry on");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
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
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await decide(page, ["Good reason one", "Good reason two", "Good reason three"], "Carry on");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await decide(page, ["Good reason one", "Weak reason one"], "Stop");
  await decide(page, ["Weak reason one"], "Ask for more information");
  await page.getByRole("button", { name: "Score my reasons" }).click();
  const feedback = page.getByTestId("study-scoring").getByTestId("study-feedback");
  await expect(feedback).toContainText("Issue recognition: Advanced");
  await expect(feedback).toContainText("Use of evidence: Developing");
  await expect(feedback).toContainText("Proportionate, actionable decision: Beginning");
  await expectNoAxeViolations(page);

  // A private reflection is kept, and can be deleted (CSE-04).
  const reflection = page.getByTestId("study-reflection");
  await reflection.getByRole("textbox").fill("Ask who can stop the robot.");
  await reflection.getByRole("button", { name: "Save my note" }).click();
  await expect(reflection).toContainText("Saved. Only you can see it.");

  await page.reload();
  await expect(page.getByTestId("case-last-result")).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await decide(page, ["Good reason one"], "Carry on");
  await page.getByRole("button", { name: "Skip to the debrief" }).click();
  await expect(reflection.getByRole("textbox")).toHaveValue("Ask who can stop the robot.");
  await reflection.getByRole("button", { name: "Delete my note" }).click();
  await expect(reflection).toContainText("Deleted.");
  await expect(reflection.getByRole("button", { name: "Delete my note" })).toHaveCount(0);

  // PRF-03: with content notes folded, the case starts at once and each note is one line to open.
  await page.goto("/profile");
  const settings = page.getByTestId("display-preferences");
  await expect(settings.getByRole("checkbox", { name: "Show content notes in full" })).toBeChecked();
  await settings.getByRole("checkbox", { name: "Show content notes in full" }).uncheck();
  await settings.getByRole("button", { name: "Save display settings" }).click();
  await expect(page.getByTestId("preferences-status")).toContainText("Saved");
  await page.goto("/case-studies/sample-case");
  await expect(page.getByTestId("study-step")).toContainText("Sample decision 1");
  await expect(page.getByTestId("study-note")).toHaveCount(0);
  const line = page.getByTestId("content-note-line");
  await line.getByText("Content note", { exact: true }).click();
  await expect(line.getByText("Sample content note.")).toBeVisible();
  await expectNoAxeViolations(page);
  await decide(page, ["Good reason one"], "Carry on");
  await line.getByText("Content note", { exact: true }).click();
  await expect(line.getByText("Sample note on one stage.")).toBeVisible();
  await line.getByRole("button", { name: "Skip to the debrief" }).click();
  await expect(page.getByTestId("study-skipped")).toBeVisible();
  await expect(page.getByTestId("support-note")).toBeVisible();

  await page.goto("/journey");
  await expect(page.getByTestId("rank-reached-robotics_explorer")).toContainText("your current level");
});
