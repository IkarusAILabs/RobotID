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

test("(o) a profile's share card is its own image, described in words (CAT-15)", async ({ page, request }) => {
  await page.goto("/universe/boston-dynamics-spot");
  const og = page.locator('meta[property="og:image"]');
  await expect(og).toHaveCount(1);
  await expect(og).toHaveAttribute("content", /\/universe\/boston-dynamics-spot\/card\?v=1$/);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute("content", /\/universe\/boston-dynamics-spot\/card\?v=1$/);
  const alt = page.locator('meta[property="og:image:alt"]');
  await expect(alt).toHaveAttribute("content", /Maturity: Existing\./);
  await expect(alt).toHaveAttribute("content", /Not affiliated with, endorsed by or sponsored by Boston Dynamics\./);

  const card = await request.get((await page.getByTestId("share-card-link").getAttribute("href")) ?? "");
  expect(card.status()).toBe(200);
  expect(card.headers()["content-type"]).toContain("image/png");
  expect((await card.body()).length).toBeGreaterThan(5_000);
  expect((await request.get("/universe/no-such-robot/card")).status()).toBe(404);
});
