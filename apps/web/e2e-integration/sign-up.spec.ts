import { expect, test } from "@playwright/test";
import { countMessagesTo, expectNoAxeViolations, fillDob, uniqueEmail, waitForOtp } from "./helpers";

const thisYear = new Date().getFullYear();

test("(a) adult sign-up: age screen → email + terms → code from Mailpit → /profile", async ({ page, context }) => {
  const email = uniqueEmail("new-user");

  await page.goto("/auth/sign-up");
  await expect(page.getByTestId("service-not-configured")).toHaveCount(0);
  await expectNoAxeViolations(page); // step 1

  await fillDob(page, "1", "1", String(thisYear - 30));
  const step2Heading = page.getByRole("heading", { name: "Your email address" });
  await expect(step2Heading).toBeVisible();
  await expect(step2Heading).toBeFocused();

  // The cookie holds an opaque UUID only: HttpOnly, Lax, path /auth, about 30 minutes.
  const cookie = (await context.cookies()).find((c) => c.name === "signup_age_screen");
  expect(cookie).toBeDefined();
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");
  expect(cookie?.path).toBe("/auth");
  expect(cookie?.value).toMatch(/^[0-9a-f-]{36}$/);
  const lifetime = (cookie?.expires ?? 0) - Date.now() / 1000;
  expect(lifetime).toBeGreaterThan(25 * 60);
  expect(lifetime).toBeLessThanOrEqual(30 * 60 + 5);

  // The terms box starts unticked and is required.
  const terms = page.getByRole("checkbox", { name: /I agree to the terms/ });
  await expect(terms).not.toBeChecked();
  await expect(page.getByRole("link", { name: "opt out of statistics" })).toHaveAttribute("href", "/privacy#analytics");
  await expectNoAxeViolations(page); // step 2

  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send my code" }).click();
  const summary = page.getByRole("alert", { name: "There is a problem" });
  await expect(summary).toBeFocused();
  await expect(summary.locator('a[href="#signup-terms"]')).toHaveCount(1);
  expect(await countMessagesTo(email)).toBe(0);

  const since = new Date();
  await terms.check();
  await page.getByRole("button", { name: "Send my code" }).click();
  await expect(page.getByRole("heading", { name: "Enter the code from your email" })).toBeVisible();
  await expectNoAxeViolations(page); // step 3

  const code = await waitForOtp(email, since);
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByTestId("profile-email")).toHaveText(email);
  // The age-screen id is single-use and is forgotten after sign-up.
  expect((await context.cookies()).find((c) => c.name === "signup_age_screen" && c.value)).toBeUndefined();
});

test("(a) a wrong code gets one neutral error and no session", async ({ page }) => {
  const email = uniqueEmail("wrong-code");
  await page.goto("/auth/sign-up");
  await fillDob(page, "2", "2", String(thisYear - 45));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  const real = await waitForOtp(email, since);
  const wrong = real === "000000" ? "111111" : "000000";
  await page.getByLabel("6-digit code").fill(wrong);
  await page.getByRole("button", { name: "Create account" }).click();
  const summary = page.getByRole("alert", { name: "There is a problem" });
  await expect(summary).toContainText("That code did not work");
  await expect(page).toHaveURL(/\/auth\/sign-up/);
});

test("(b) under-18: neutral refusal, no email step, no auth user, no email sent", async ({ page, context }) => {
  const email = uniqueEmail("minor");
  await page.goto("/auth/sign-up");
  await fillDob(page, "15", "6", String(thisYear - 15));
  await expect(page.getByTestId("age-screen-not-available")).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveCount(0);
  expect((await context.cookies()).find((c) => c.name === "signup_age_screen" && c.value)).toBeUndefined();

  // The only other door is sign-in, which never creates users: the response is the same
  // neutral message, and because no auth user exists, no email is sent.
  const since = new Date();
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByTestId("signin-sent")).toBeVisible();
  await page.waitForTimeout(3_000);
  expect(await countMessagesTo(email, since)).toBe(0);
});
