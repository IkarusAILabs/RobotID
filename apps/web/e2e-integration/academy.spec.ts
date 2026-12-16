import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers";

/*
 * (d) The Academy framework (ACA-12): the catalogue is public, so a visitor sees the five
 * competencies, the ranks, the eight core badges and the separate DREAMS & NIGHTMARES section.
 * Nothing is shown as earned, because nothing has been confirmed.
 */
test("(d) the Academy framework is public and shows badges and achievements", async ({ page }) => {
  await page.goto("/academy");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("The Academy framework");

  const framework = page.getByTestId("academy-framework");
  await expect(framework).toContainText("Five competencies");
  await expect(framework).toContainText("Evidence assessment");
  await expect(framework).toContainText("Responsible decision-making");

  const badges = page.getByTestId("academy-badges").getByRole("listitem");
  await expect(badges).toHaveCount(8);
  await expect(page.getByTestId("academy-badge-evidence_claims")).toContainText("Evidence & Claims · Apply");
  await expect(page.getByTestId("academy-badge-human_oversight")).toContainText("No lens unlock.");
  await expect(page.getByRole("img", { name: "Evidence & Claims, Apply: not earned yet" })).toBeVisible();
  await expect(page.getByTestId("academy-badges").getByRole("link", { name: "Sign in" })).toBeVisible();

  const achievements = page.getByTestId("academy-achievements");
  await expect(achievements.getByRole("listitem")).toHaveCount(6);
  await expect(achievements).toContainText("DREAMS & NIGHTMARES achievement");
  await expect(achievements).toContainText("criteria are still being calibrated");

  await expectNoAxeViolations(page);
});
