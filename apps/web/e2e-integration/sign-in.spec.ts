import { expect, test } from "@playwright/test";
import { ACCOUNTS, expectNoAxeViolations, signInWithEmailCode, waitForEmailCooldown } from "./helpers";

test("(c) learner signs in with an email code, sees the profile, is kept out of the Studio", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await expectNoAxeViolations(page);

  test.setTimeout(180_000);
  await waitForEmailCooldown(ACCOUNTS.learner); // registration.spec.ts signs in with it too
  await signInWithEmailCode(page, ACCOUNTS.learner);
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByTestId("profile-email")).toHaveText(ACCOUNTS.learner);
  await expectNoAxeViolations(page);

  // The header offers the profile instead of sign-in, on static pages too, and no Studio.
  await page.goto("/universe");
  const primary = page.getByRole("navigation", { name: "Primary" });
  await expect(primary.getByRole("link", { name: "Your profile" })).toBeVisible();
  await expect(primary.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(primary.getByRole("link", { name: "Create account" })).toHaveCount(0);
  await expect(primary.getByRole("link", { name: "Studio", exact: true })).toHaveCount(0);
  await page.goto("/profile");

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

  // PRF-03 display preferences: saved to the account, applied at once, kept across pages.
  const display = page.getByTestId("display-preferences");
  await display.getByRole("checkbox", { name: "Reduce motion" }).check();
  await display.getByRole("checkbox", { name: "Prefer 2D views" }).check();
  await display.getByRole("radio", { name: "Large", exact: true }).check();
  await display.getByRole("button", { name: "Save display settings" }).click();
  await expect(page.getByTestId("preferences-status")).toContainText("Saved");
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduced");
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
  await page.goto("/explore");
  await expect(page.locator("html")).toHaveAttribute("data-prefer2d", "true");
  await expect(page.getByRole("button", { name: "2D", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/profile");
  await expect(page.getByTestId("display-preferences").getByRole("checkbox", { name: "Prefer 2D views" })).toBeChecked();
  await expectNoAxeViolations(page);
  await display.getByRole("checkbox", { name: "Reduce motion" }).uncheck();
  await display.getByRole("checkbox", { name: "Prefer 2D views" }).uncheck();
  await display.getByRole("radio", { name: "Default" }).check();
  await display.getByRole("button", { name: "Save display settings" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-text-size", /.+/);

  // Non-staff never reach any Studio page, including the MFA page.
  for (const path of ["/studio", "/studio/mfa", "/studio/guide", "/studio/admin/roles"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/profile$/);
  }
  // The profile never mentions the Studio to readers without a staff role.
  await expect(page.getByTestId("profile-staff")).toHaveCount(0);

  // Sign out (POST), then /profile needs sign-in again.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/(\?signed-out=1)?$/);
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Sign in" })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("display-preferences"))).toBeNull();
  const left = (await page.context().cookies()).filter((c) => /auth-token(\.\d+)?$/.test(c.name) && c.value);
  expect(left.map((c) => c.name)).toEqual([]);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fprofile$/);
});

test("(c) sign-in does not reveal whether an address has an account", async ({ page }) => {
  await page.goto("/auth/sign-in");
  const nobody = `nobody-${Date.now()}@robotid.test`;
  await page.getByLabel("Email address").fill(nobody);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByTestId("signin-sent")).toHaveText(
    "If an account exists for that address, we have sent it a 6-digit code and a sign-in link.",
  );

  // Asking again at once is refused here too: a wait only for real accounts would give them away.
  await page.goto("/auth/sign-in");
  await page.getByLabel("Email address").fill(nobody);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByRole("alert", { name: "There is a problem" })).toContainText("You asked for a code for that address recently");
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
