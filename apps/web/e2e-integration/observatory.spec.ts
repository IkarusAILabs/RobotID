import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers";

test("(o) the Observatory counts published profiles with denominators, and says what is missing", async ({ page }) => {
  await page.goto("/universe");
  await page.getByRole("link", { name: "See what changed, and what we have not covered" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Observatory" })).toBeVisible();
  await expect(page.getByTestId("observatory-month").first()).toContainText("published now");
  await expect(page.getByTestId("observatory-board").getByRole("link", { name: /Spot/ })).toBeVisible();
  await expect(page.getByTestId("observatory-gaps")).toContainText("categories have no published profile");
  await expect(page.getByTestId("observatory-caption").first()).toContainText("not the state of the world");
  await expectNoAxeViolations(page);
});
