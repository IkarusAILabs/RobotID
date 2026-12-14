import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, fillDob, uniqueEmail, waitForOtp } from "./helpers";

/*
 * (d) Data rights (PRF-04, PRF-05, PRF-07): a new reader downloads their data, makes a
 * complaint and gets a reference, then deletes their account and is signed out.
 */
test("(d) a reader downloads their data, complains, and deletes their account", async ({ page }) => {
  test.setTimeout(180_000);
  const email = uniqueEmail("rights");
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(new Date().getFullYear() - 30));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("6-digit code").fill(await waitForOtp(email, since));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expectNoAxeViolations(page);

  // ---- Export
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my data" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^my-data-\d{4}-\d{2}-\d{2}\.json$/);
  const exported = JSON.parse(await readFile(await download.path(), "utf8")) as {
    format?: string;
    account?: { email?: string };
    consents?: unknown[];
  };
  expect(exported.format).toBe("data-export-v1");
  expect(exported.account?.email).toBe(email);
  expect(exported.consents?.length).toBeGreaterThan(0);
  await expect(page.getByTestId("export-status")).toContainText("Downloaded");
  await page.getByRole("button", { name: "Download my data" }).click();
  await expect(page.getByTestId("export-status")).toContainText("less than an hour ago");

  // ---- Complaint, signed in
  await page.goto("/privacy#complaint");
  await page.getByLabel("Your complaint").fill("Testing that a complaint gets a reference number.");
  await page.getByRole("button", { name: "Send my complaint" }).click();
  await expect(page.getByTestId("complaint-reference")).toHaveText(/^DP-[0-9A-F]{12}$/);
  await expectNoAxeViolations(page);

  // ---- Deletion
  await page.goto("/profile");
  const form = page.getByTestId("delete-account");
  await form.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("Type DELETE to confirm.").first()).toBeVisible();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await form.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/auth\/deleted$/);
  await expect(page.getByTestId("account-deleted")).toContainText("14 days");
  await expectNoAxeViolations(page);

  await page.goto("/profile");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fprofile$/);
});
