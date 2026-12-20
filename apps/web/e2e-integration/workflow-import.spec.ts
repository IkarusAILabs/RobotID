import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  expectNoAxeViolations,
  signInWithEmailCode,
  verifyTotp,
  waitForEmailCooldown,
} from "./helpers";

/*
 * Studio profile import: a file whose quote is not in the source text saves nothing; the
 * corrected file creates a draft with proposed claims. Uses a made-up test robot, never a
 * prepared profile of a real maker. Named to run after studio.spec.ts, which signs the
 * editor in first.
 */

test("(i) an editor imports a profile file; a quote that is not word for word saves nothing", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const stamp = Date.now().toString(36);
  const slug = `test-import-${stamp}`;
  const file = (quote: string) =>
    JSON.stringify({
      format: "profile-draft-v1",
      entity: {
        canonical_name: `Test Import ${stamp}`,
        slug,
        deployment_status_code: "prototype",
        summary: "A made-up robot for the import test.",
        non_affiliation_name: "Test Maker",
      },
      sources: [
        {
          key: "sheet",
          url: `https://example.test/${slug}`,
          publisher: "Test Maker",
          title: "Test data sheet",
          tier: "T2",
          fetch_mode: "full",
          text: "Test data sheet. Payload: 12 kg. Weight: 30 kg with battery.",
        },
      ],
      claims: [
        {
          property: "payload_kg",
          value: "12 kg",
          unit: "kg",
          evidence_class: "MD",
          confidence: "medium",
          quotes: [{ source: "sheet", quote }],
        },
      ],
    });

  await waitForEmailCooldown(ACCOUNTS.editor);
  await signInWithEmailCode(page, ACCOUNTS.editor, "/studio/import");
  await verifyTotp(page, SEED_TOTP_SECRET);
  await expect(page).toHaveURL(/\/studio\/import$/);
  await expect(page.getByRole("heading", { level: 1, name: "Import a profile" })).toBeVisible();
  await expect(page.getByTestId("import-prepared-list").getByRole("link")).not.toHaveCount(0);
  await expectNoAxeViolations(page);

  const form = page.getByTestId("import-file-form");
  await form.getByLabel("Profile file (JSON)").fill(file("Payload: 13 kg"));
  // Without the read confirmation nothing is imported.
  await form.getByRole("button", { name: "Import as a draft" }).click();
  await expect(form.getByRole("alert")).toContainText("Confirm that you opened each page");
  await form.getByLabel("I opened every source in the file and found each quote on it.").check();
  await form.getByRole("button", { name: "Import as a draft" }).click();
  await expect(form.getByRole("alert")).toContainText("does not contain “Payload: 13 kg”");
  await expectNoAxeViolations(page);

  await form.getByLabel("Profile file (JSON)").fill(file("Payload: 12 kg"));
  await form.getByRole("button", { name: "Import as a draft" }).click();
  await expect(page).toHaveURL(/\/studio\/entities\/[0-9a-f-]+\?done=imported$/);
  await expect(page.getByTestId("entity-status")).toContainText("Draft");
  await expect(page.getByText("Payload: 12 kg").first()).toBeVisible();
});
