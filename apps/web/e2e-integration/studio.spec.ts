import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  expectNoAxeViolations,
  freshTotp,
  signInWithEmailCode,
  verifyTotp,
  waitForEmailCooldown,
} from "./helpers";

test("(d) editor at aal1 is sent to /studio/mfa, then reaches the Studio with a TOTP code", async ({ page }) => {
  await signInWithEmailCode(page, ACCOUNTS.editor, "/studio");
  await expect(page).toHaveURL(/\/studio\/mfa\?next=%2Fstudio$/);
  await expect(page.getByTestId("totp-verify")).toBeVisible();
  await expect(page.getByTestId("mfa-guide-link").getByRole("link", { name: "staff guide" })).toBeVisible();
  await expectNoAxeViolations(page);

  // The staff guide opens before two-step verification, and says it is the next step.
  await page.goto("/studio/guide");
  await expect(page).toHaveURL(/\/studio\/guide$/);
  await expect(page.getByRole("heading", { level: 1, name: /Studio$/ })).toBeVisible();
  await expect(page.getByTestId("guide-mfa-next")).toBeVisible();
  await expect(page.getByTestId("guide-progress")).toHaveText("2 of 9 steps done");
  await expectNoAxeViolations(page);

  // Still aal1: every other Studio page bounces back here.
  await page.goto("/studio/admin/roles");
  await expect(page).toHaveURL(/\/studio\/mfa/);

  // A wrong code is refused.
  await page.getByLabel("6-digit code from your authenticator app").fill("000000");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("alert", { name: "There is a problem" })).toBeVisible();

  await verifyTotp(page, SEED_TOTP_SECRET);
  await expect(page).toHaveURL(/\/studio\/admin\/roles$|\/studio$/);
  await page.goto("/studio");
  await expect(page.getByRole("heading", { level: 1, name: "Studio" })).toBeVisible();
  await expect(page.getByTestId("studio-queue")).toBeVisible();
  // The re-verification queue loads from the database (EVD-04); it is never a placeholder.
  const reverify = page.getByTestId("studio-reverify");
  await expect(reverify).toBeVisible();
  await expect(reverify).not.toContainText("could not be loaded");
  await expect(reverify).not.toContainText("Not built yet");
  await expectNoAxeViolations(page);

  // The guide is in the Studio menu. At aal2 two-step verification is ticked too, and the
  // editor path opens at the first step still to do.
  await page.getByRole("navigation", { name: "Studio" }).getByRole("link", { name: "Staff guide" }).click();
  await expect(page).toHaveURL(/\/studio\/guide$/);
  await expect(page.getByTestId("guide-progress")).toHaveText("3 of 9 steps done");
  await expect(page.getByRole("heading", { level: 2, name: "Find your way around" })).toBeVisible();
  await page.getByRole("button", { name: "Done, next step" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Write your first profile" })).toBeFocused();
  await expect(page.getByTestId("guide-progress")).toHaveText("4 of 9 steps done");
  await page.getByRole("button", { name: /^Admin/ }).click();
  await expect(page).toHaveURL(/\/studio\/guide#admin$/);
  await expect(page.getByRole("heading", { level: 2, name: "Check the sign-in code length" })).toBeVisible();
  await expectNoAxeViolations(page);

  // Staff see the Studio and the guide on their profile.
  await page.goto("/profile");
  await expect(page.getByTestId("profile-staff").getByRole("link", { name: "Staff guide" })).toBeVisible();

  // Staff see the Studio in the site header, next to their profile.
  await page.goto("/universe");
  const primary = page.getByRole("navigation", { name: "Primary" });
  await expect(primary.getByRole("link", { name: "Studio", exact: true })).toBeVisible();
  await expect(primary.getByRole("link", { name: "Your profile" })).toBeVisible();
  await expect(primary.getByRole("link", { name: "Sign in" })).toHaveCount(0);

  // Licence records have their own page. A folded card opens from the list of what is waiting.
  await page.goto("/studio/models");
  await expect(page.getByRole("heading", { level: 1, name: "3D models" })).toBeVisible();
  await expect(page.getByTestId("models-queue")).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole("navigation", { name: "3D models and licences" }).getByRole("link", { name: /^Licence records/ }).click();
  await expect(page).toHaveURL(/\/studio\/models\/licences$/);
  await expect(page.getByRole("heading", { level: 1, name: "Licence records" })).toBeVisible();
  const source = `https://example.test/models-${Date.now()}`;
  await page.getByText("Record a licence", { exact: true }).click();
  await page.locator("#licence-source-new").fill(source);
  await page.locator("#licence-pinned-new").fill("v1");
  await page.getByTestId("licence-form-new").getByRole("button", { name: "Save licence record" }).click();
  await expect(page).toHaveURL(/done=licence-saved&item=licence-/);
  const queue = page.getByTestId("models-queue");
  const finish = queue.getByRole("link", { name: `Finish the licence record: ${source}` });
  await expect(finish).toBeVisible();
  const record = page.getByTestId("studio-licence").filter({ hasText: source });
  await expect(record.getByRole("heading", { name: "Models that use this record" })).toBeVisible();
  await record.locator("summary").first().click();
  await expect(record.getByRole("heading", { name: "Models that use this record" })).toBeHidden();
  await finish.click();
  await expect(record.getByRole("heading", { name: "Models that use this record" })).toBeVisible();
  await expectNoAxeViolations(page);

  // Once it is filled in, it waits for a reviewer who did not write it.
  await record.getByText("Edit this record").click();
  await record.getByLabel("Licence", { exact: true }).selectOption("MIT");
  await record.locator("input[type=file]").setInputFiles({ name: "LICENSE", mimeType: "text/plain", buffer: Buffer.from("   A made-up licence text.\n\nSecond line.\n") });
  await record.locator("input[id^=licence-attribution-]").fill("Test Lab");
  await record.locator("textarea[id^=licence-changes-]").fill("Nothing: made up by the automated checks.");
  await record.locator("select[id^=licence-logos-]").selectOption("yes");
  await record.getByRole("button", { name: "Save licence record" }).click();
  await expect(finish).toHaveCount(0);
  await queue.getByText(/^Waiting for someone or something else/).click();
  await expect(queue.getByRole("link", { name: "Wait for the licence review: Test Lab" }).first()).toBeVisible();

  // Editing it again without choosing the file keeps the text that matches the file's hash.
  await page.goto("/studio/models/licences");
  await record.locator("summary").first().click();
  await expect(record).toContainText("The text matches the hash.");
  await record.getByText("Edit this record").click();
  await record.locator("textarea[id^=licence-trademarks-]").fill("No marks. Edited by the automated checks.");
  await record.getByRole("button", { name: "Save licence record" }).click();
  await expect(page).toHaveURL(/done=licence-saved/);
  await expect(record).toContainText("No marks. Edited by the automated checks.");
  await expect(record).toContainText("The text matches the hash.");

  // Editors are not admins: the roles page is not theirs.
  await page.goto("/studio/admin/roles");
  await expect(page).toHaveURL(/\/studio$/);
});

test("(e) staff without MFA enrol TOTP (QR + secret text), verify, and reach the Studio", async ({ page }) => {
  await signInWithEmailCode(page, ACCOUNTS.staffNoMfa, "/studio");
  await expect(page).toHaveURL(/\/studio\/mfa/);

  // On a re-run against the same database the factor already exists and its secret is
  // unknown to the test.
  test.skip(
    await page.getByTestId("totp-verify").isVisible(),
    "staff-nomfa already has a verified factor (database not reset since the last run)",
  );

  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Set up an authenticator app" }).click();
  await expect(page.getByTestId("totp-setup")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Add this account to your authenticator app" })).toBeFocused();
  const qr = page.getByTestId("totp-qr");
  await expect(qr).toHaveAttribute("src", /^data:image\/svg\+xml;base64,/);
  await expect(qr).toHaveAttribute("alt", /QR code/);
  const secret = ((await page.getByTestId("totp-secret").textContent()) ?? "").replace(/\s+/g, "");
  expect(secret).toMatch(/^[A-Z2-7]+=*$/);
  await expectNoAxeViolations(page);

  await page.getByLabel("6-digit code from your authenticator app").fill(await freshTotp(secret));
  await page.getByRole("button", { name: "Confirm and continue" }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByRole("heading", { level: 1, name: "Studio" })).toBeVisible();
});

test("(f) admin at aal2 sees the staff directory and the grant form; confirm dialog is accessible", async ({
  page,
}) => {
  test.setTimeout(150_000);
  // An earlier spec (rights-queue) signs the admin in too; one email per minute per address.
  await waitForEmailCooldown(ACCOUNTS.admin);
  await signInWithEmailCode(page, ACCOUNTS.admin, "/studio/admin/roles");
  await expect(page).toHaveURL(/\/studio\/mfa/);
  await verifyTotp(page, SEED_TOTP_SECRET);
  await expect(page).toHaveURL(/\/studio\/admin\/roles$/);

  await expect(page.getByRole("heading", { level: 1, name: "Staff roles" })).toBeVisible();
  const table = page.getByRole("table");
  await expect(table).toContainText(ACCOUNTS.admin);
  await expect(table).toContainText(ACCOUNTS.editor);
  await expectNoAxeViolations(page);

  // Grant (change) the senior editor's role: the dialog opens, starts on Cancel, and
  // Cancel sends nothing.
  await page.getByLabel("Email address of an existing account").fill(ACCOUNTS.seniorEditor);
  await page.getByLabel("Role", { exact: true }).selectOption("senior_editor");
  await page.getByRole("checkbox", { name: "Policy review" }).check();
  await page.getByRole("checkbox", { name: "Creation approval" }).check();
  await page.getByRole("checkbox", { name: "Asset review" }).check();
  await page.getByRole("button", { name: "Grant role" }).click();
  const dialog = page.getByRole("dialog", { name: "Confirm role change" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(ACCOUNTS.seniorEditor);
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expectNoAxeViolations(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Grant role" })).toBeFocused();

  // Confirming saves (same role and capabilities as the seed, so the data is unchanged).
  await page.getByRole("button", { name: "Grant role" }).click();
  await dialog.getByRole("button", { name: "Yes, change role" }).click();
  await expect(page).toHaveURL(/\/studio\/admin\/roles\?done=granted$/);
  await expect(page.getByTestId("roles-status")).toHaveText("Role saved.");

  // An unknown email is a field error, not a crash.
  await page.getByLabel("Email address of an existing account").fill(`nobody-${Date.now()}@robotid.test`);
  await page.getByLabel("Role", { exact: true }).selectOption("editor");
  await page.getByRole("button", { name: "Grant role" }).click();
  await page.getByRole("dialog", { name: "Confirm role change" }).getByRole("button", { name: "Yes, change role" }).click();
  await expect(page.getByRole("alert", { name: "There is a problem" })).toContainText("No account uses that email address");

  // The marketplace switch (ADR-018): off until an admin changes it, with a reason.
  await page.goto("/studio/admin/marketplace");
  await expect(page.getByTestId("marketplace-current")).toHaveText("Off: nobody can use it");
  await expectNoAxeViolations(page);
  await page.getByRole("radio", { name: /^Preview/ }).check();
  await page.getByRole("button", { name: "Change the setting" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, change it" }).click();
  await expect(page.getByRole("alert", { name: "There is a problem" })).toContainText("Give a reason of 10 to 500 characters");
  // Opening it needs a decision, and for people outside the team everything in ADR-018 (ADR-023).
  await expect(page.getByRole("alert", { name: "There is a problem" })).toContainText("Say who the preview is for");
  await page.getByRole("radio", { name: /^Pilot companies/ }).check();
  await page.getByLabel("Reason for the change").fill("Should not open: nothing is confirmed");
  await page.getByRole("button", { name: "Change the setting" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Yes, change it" }).click();
  await expect(page.getByRole("alert", { name: "There is a problem" })).toContainText("Everything in the list has to be done");
  await expectNoAxeViolations(page);
  await page.goto("/studio/admin/marketplace");
  await expect(page.getByTestId("marketplace-current")).toHaveText("Off: nobody can use it");
  await expect(page.getByRole("radio", { name: /^On/ })).toHaveCount(0);

  // The admin's own row has no revoke button.
  const ownRow = table.getByRole("row").filter({ hasText: ACCOUNTS.admin });
  await expect(ownRow.getByRole("button", { name: "Revoke" })).toHaveCount(0);
});
