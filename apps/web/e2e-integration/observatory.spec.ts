import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "./helpers";

test("(o) the home page asks about one published robot and keeps the answer closed", async ({ page }) => {
  await page.goto("/");
  const question = page.getByTestId("home-daily-question");
  await expect(question.getByRole("heading", { name: /Demo or deployment: how far has .+ got\?/ })).toBeVisible();
  await expect(question.getByRole("link", { name: /Read the full profile/ })).toBeHidden();
  await question.getByText("Show what the evidence says").click();
  await expect(question).toContainText("Deployment status:");
  await expect(question.getByRole("link", { name: /Read the full profile/ })).toBeVisible();
  await expectNoAxeViolations(page);
});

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
