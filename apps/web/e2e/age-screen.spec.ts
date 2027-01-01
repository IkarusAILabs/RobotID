import { expect, test, type Page } from "@playwright/test";
import { storedNames } from "./storage";

const thisYear = new Date().getFullYear();

async function fillDob(page: Page, day: string, month: string, year: string) {
  await page.getByLabel("Day").fill(day);
  await page.getByLabel("Month").fill(month);
  await page.getByLabel("Year").fill(year);
  await page.getByRole("button", { name: "Continue" }).click();
}

test("the age screen is neutral: three labelled fields, nothing pre-filled, no cut-off hint", async ({
  page,
}) => {
  await page.goto("/auth/sign-up");
  for (const label of ["Day", "Month", "Year"]) {
    await expect(page.getByLabel(label)).toHaveValue("");
  }
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  const form = page.locator("form");
  await expect(form).not.toContainText("18");
  await expect(page.getByTestId("service-not-configured")).toBeVisible();
});

test("an under-18 date of birth shows the neutral not-available message", async ({ page }) => {
  await page.goto("/auth/sign-up");
  await fillDob(page, "15", "6", String(thisYear - 10));
  const message = page.getByTestId("age-screen-not-available");
  await expect(message).toBeVisible();
  await expect(message).toContainText("We can't create an account for you");
  await expect(message).toContainText("You can still read public pages");
  // No threshold, countdown or retry hint.
  await expect(message).not.toContainText("18");
  await expect(message).not.toContainText(/try again|come back|years/i);
  // The form is gone.
  await expect(page.getByLabel("Year")).toHaveCount(0);
});

test("re-entering the age screen after a not-available outcome shows the same message", async ({
  page,
}) => {
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(thisYear - 5));
  await expect(page.getByTestId("age-screen-not-available")).toBeVisible();
  await page.goto("/auth/sign-up");
  await expect(page.getByTestId("age-screen-not-available")).toBeVisible();
});

test("a refusal also holds in a tab that still shows the form", async ({ page, context }) => {
  const second = await context.newPage();
  await second.goto("/auth/sign-up");
  await expect(second.getByLabel("Year")).toBeVisible();

  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(thisYear - 5));
  await expect(page.getByTestId("age-screen-not-available")).toBeVisible();

  await fillDob(second, "1", "1", String(thisYear - 40));
  await expect(second.getByTestId("age-screen-not-available")).toBeVisible();
});

test("the hold is a 24-hour cookie that says nothing about the visitor, and the date is kept nowhere", async ({
  page,
  context,
}) => {
  await page.goto("/auth/sign-up");
  await fillDob(page, "23", "11", String(thisYear - 9));
  await expect(page.getByTestId("age-screen-not-available")).toBeVisible();

  const cookies = await context.cookies();
  expect(cookies.map((c) => c.name)).toEqual(["age_screen_hold"]);
  expect(cookies[0]).toMatchObject({ value: "1", httpOnly: true, sameSite: "Lax", path: "/auth" });
  const hours = ((cookies[0]?.expires ?? 0) - Date.now() / 1000) / 3600;
  expect(hours).toBeGreaterThan(23.9);
  expect(hours).toBeLessThanOrEqual(24.01);

  const { local, session } = await storedNames(page);
  expect([...local, ...session]).toEqual([]);
  expect(page.url()).not.toContain("?");

  // A known limit (docs/compliance/age-screen.md): without the cookie the step starts again.
  await context.clearCookies();
  await page.goto("/auth/sign-up");
  await expect(page.getByLabel("Year")).toHaveValue("");
});

test("an adult date of birth without a configured service shows the not-configured state", async ({
  page,
}) => {
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(thisYear - 40));
  await expect(page.getByTestId("age-screen-not-configured")).toBeVisible();
});

test("a future date is a validation error, not a refusal", async ({ page }) => {
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(thisYear + 1));
  await expect(page.getByRole("alert", { name: "There is a problem" })).toContainText("There is a problem");
  await expect(page.getByTestId("age-screen-not-available")).toHaveCount(0);
});

test("malformed input lists errors linked to the fields", async ({ page }) => {
  await page.goto("/auth/sign-up");
  await fillDob(page, "", "13x", "90");
  const alert = page.getByRole("alert", { name: "There is a problem" });
  await expect(alert).toContainText("There is a problem");
  await expect(alert.locator('a[href="#dob-day"]')).toHaveCount(1);
  await expect(alert.locator('a[href="#dob-year"]')).toHaveCount(1);
});
