import { expect, test } from "@playwright/test";
import { ACCOUNTS, SEED_TOTP_SECRET, expectNoAxeViolations, signInWithEmailCode, verifyTotp, waitForEmailCooldown } from "./helpers";

/* The clean-up is off, needs an approval before it can be switched on, and ends this test off. */
test("an admin approves the periods, switches the clean-up on, and a new period stops it", async ({ page }) => {
  test.setTimeout(240_000);
  await waitForEmailCooldown(ACCOUNTS.admin);
  await signInWithEmailCode(page, ACCOUNTS.admin, "/studio/admin/retention");
  await verifyTotp(page, SEED_TOTP_SECRET);
  await expect(page.getByRole("heading", { level: 1, name: "Data retention" })).toBeVisible();
  await expect(page.getByTestId("retention-current")).toHaveText("Off: nothing is removed");
  await expect(page.getByTestId("retention-approval")).toContainText("Nobody has approved them");
  await expect(page.getByTestId("switch-form")).toHaveCount(0);
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Record the approval" }).click();
  await expect(page.getByRole("link", { name: "Say who approved the periods" })).toBeVisible();
  await page.getByLabel("Who approved the periods").fill("Test Approver, test role");
  await page.getByLabel("Where the approval is recorded").fill("Integration test, not a real approval");
  await page.getByRole("button", { name: "Record the approval" }).click();
  await expect(page).toHaveURL(/done=approved/);
  await expect(page.getByTestId("retention-current")).toHaveText("Off: nothing is removed");

  await page.getByLabel("Reason for switching it on").fill("Integration test: on");
  await page.getByRole("button", { name: "Switch the clean-up on" }).click();
  await expect(page.getByRole("dialog")).toContainText("cannot be undone");
  await expectNoAxeViolations(page);
  await page.getByRole("dialog").getByRole("button", { name: "Yes, switch it on" }).click();
  await expect(page).toHaveURL(/done=on/);
  await expect(page.getByTestId("retention-current")).toHaveText("On");

  await page.getByLabel(/^Sign-in log/).fill("5");
  await page.getByLabel("Reason for these periods").fill("Integration test: too short");
  await page.getByRole("button", { name: "Save these periods" }).click();
  await expect(page.getByTestId("periods-form")).toContainText("must be 30 to 730 days");
  await page.getByLabel(/^Sign-in log/).fill("60");
  await page.getByRole("button", { name: "Save these periods" }).click();
  await expect(page).toHaveURL(/done=periods/);
  await expect(page.getByTestId("retention-current")).toHaveText("Off: nothing is removed");
  await expect(page.getByTestId("retention-approval")).toContainText("Nobody has approved them");
});
