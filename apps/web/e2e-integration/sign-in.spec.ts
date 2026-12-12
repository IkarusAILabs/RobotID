import { expect, test } from "@playwright/test";
import { ACCOUNTS, expectNoAxeViolations, signInWithEmailCode } from "./helpers";

test("(c) learner signs in with an email code, sees the profile, is kept out of the Studio", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await expectNoAxeViolations(page);

  await signInWithEmailCode(page, ACCOUNTS.learner);
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByTestId("profile-email")).toHaveText(ACCOUNTS.learner);
  await expectNoAxeViolations(page);

  // Analytics opt-out round trip.
  const optOut = page.getByRole("checkbox", { name: "Opt out of statistics" });
  await optOut.check();
  await page.getByRole("button", { name: "Save statistics setting" }).click();
  await expect(page.getByTestId("analytics-status")).toContainText("opted out");
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Opt out of statistics" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Opt out of statistics" }).uncheck();
  await page.getByRole("button", { name: "Save statistics setting" }).click();
  await expect(page.getByTestId("analytics-status")).toContainText("may be counted");

  // Non-staff never reach any Studio page, including the MFA page.
  for (const path of ["/studio", "/studio/mfa", "/studio/admin/roles"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/profile$/);
  }

  // Sign out (POST), then /profile needs sign-in again.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/(\?signed-out=1)?$/);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fprofile$/);
});

test("(c) sign-in does not reveal whether an address has an account", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email address").fill(`nobody-${Date.now()}@robotid.test`);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByTestId("signin-sent")).toHaveText(
    "If an account exists for that address, we have sent it a 6-digit code and a sign-in link.",
  );
});

test("signed-out visitors are sent to sign-in with a safe next parameter", async ({ page }) => {
  await page.goto("/studio/admin/roles");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fstudio%2Fadmin%2Froles$/);
  await page.goto("/auth/sign-in?next=https://evil.example/");
  await expect(page.locator('input[name="next"]')).toHaveValue("/profile");
});

test("an expired or reused magic link lands on sign-in with a plain message", async ({ page }) => {
  await page.goto("/auth/callback?token_hash=not-a-real-token&type=email");
  await expect(page).toHaveURL(/\/auth\/sign-in\?error=link$/);
  await expect(page.getByTestId("callback-error")).toContainText("expired or has been used already");
});
