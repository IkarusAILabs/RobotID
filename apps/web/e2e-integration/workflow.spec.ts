import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  expectNoAxeViolations,
  signInWithEmailCode,
  verifyTotp,
  waitForEmailCooldown,
} from "./helpers";

/*
 * (g) J18 end to end: an editor builds a profile with a sourced claim; a senior editor (four
 * eyes) approves the claim and does the editorial review; the editor publishes; anyone can
 * read the public profile with its verbatim quote. Named to run after studio.spec.ts.
 */

async function staffPage(browser: Browser, email: string, next: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await waitForEmailCooldown(email);
  await signInWithEmailCode(page, email, next);
  await verifyTotp(page, SEED_TOTP_SECRET);
  return page;
}

function done(page: Page, code: string) {
  // Work on one claim returns to the claims, so its address ends in #claims.
  return expect(page).toHaveURL(new RegExp(`\\?done=${code}(#claims)?$`));
}

/** Accepting the editorial review of a profile that is not sensitive also approves it. */
async function acceptEditorialReview(page: Page) {
  const review = page.getByTestId("review-editorial");
  await review.getByLabel("Every quote matches its source").check();
  await review.getByLabel("Evidence classes and confidence are right").check();
  await review.getByLabel("Accept: the claims, quotes and wording are right").check();
  await review.getByRole("button", { name: "Record editorial review" }).click();
  await done(page, "review-approved");
}

test("(g) an editor writes a profile, another editor reviews it, and it is published", async ({ browser }) => {
  test.setTimeout(600_000);
  const stamp = Date.now().toString(36);
  const name = `Test Walker ${stamp}`;
  const slug = `test-walker-${stamp}`;

  // ---- Editor: draft profile, source, claim, quote
  const editor = await staffPage(browser, ACCOUNTS.editor, "/studio/entities/new");
  await expect(editor).toHaveURL(/\/studio\/entities\/new$/);
  await expect(editor.getByRole("heading", { level: 1, name: "New profile" })).toBeVisible();
  await expectNoAxeViolations(editor);

  const create = editor.getByTestId("new-entity");
  await create.getByLabel("Name", { exact: true }).fill(name);
  await create.getByLabel("Web address (slug)").fill(slug);
  await create.getByLabel("Deployment status", { exact: true }).selectOption("commercially_available");
  await create.getByLabel("Name for the non-affiliation notice").fill("Test Maker");
  await create.getByRole("button", { name: "Create draft profile" }).click();
  await done(editor, "created");
  const entityPath = new URL(editor.url()).pathname;
  await expect(editor.getByTestId("entity-status")).toContainText("Draft");

  await editor.getByText("Add a page you read for this profile").click();
  const source = editor.getByTestId("inline-source");
  await source.getByLabel("Address of the page you read").fill(`https://example.test/${slug}`);
  await source.getByLabel("Publisher").fill("Test Maker");
  await source.getByLabel("Title of the page or document").fill(`${name} data sheet`);
  await source.getByLabel("Kind of source").selectOption("T2");
  await source.getByLabel("I read the full page").check();
  await source
    .getByLabel("Text of the source")
    .fill(`${name} data sheet.\n\nThe robot carries a payload of 14 kg on flat ground for up to 2 hours.`);
  await source.getByRole("button", { name: "Save source" }).click();
  await done(editor, "source-added");

  await editor.getByText("Add a claim", { exact: true }).click();
  const claimForm = editor.getByTestId("add-claim");
  await claimForm.getByLabel("What the claim is about").selectOption("payload_kg");
  await claimForm.getByLabel("Value, as the source states it").fill("14 kg");
  await claimForm.getByLabel("Unit (optional)").fill("kg");
  await claimForm.getByLabel("Evidence class").selectOption("MD");
  await claimForm.getByLabel("Confidence").selectOption("medium");
  await claimForm.getByLabel("Kind of work (optional)").selectOption("warehousing_logistics");
  await claimForm.getByRole("button", { name: "Add claim" }).click();
  await done(editor, "claim-added");
  await expect(editor.getByTestId("claim-task-group")).toHaveText("Kind of work: Warehousing and logistics");

  // A quote that is not in the source is refused; the real one is accepted and verified.
  await editor.getByText("Add a quote", { exact: true }).click();
  const quoteForm = editor.getByTestId("add-quote");
  await quoteForm.getByLabel("Source", { exact: true }).selectOption({ index: 1 });
  await quoteForm.getByLabel("Quote", { exact: true }).fill("carries a payload of 20 kg");
  await quoteForm.getByRole("button", { name: "Add quote" }).click();
  await expect(editor.getByRole("alert", { name: "There is a problem" })).toContainText("not word-for-word");
  await quoteForm.getByLabel("Quote", { exact: true }).fill("carries a payload of 14 kg");
  await quoteForm.getByRole("button", { name: "Add quote" }).click();
  await done(editor, "quote-added");
  await expect(editor.getByTestId("claim")).toContainText("quote checked against the source");
  await expect(editor.getByTestId("claim")).toContainText("another editor must review it");

  // EVD-05: autonomy is assessed per use, and may honestly be "not established".
  await editor.getByText("Add an assessment").click();
  const autonomy = editor.getByTestId("add-autonomy");
  await autonomy.getByLabel("Where it is used").selectOption("commercial");
  await autonomy.getByLabel("Which use (optional)").fill("carrying loads");
  await autonomy.getByLabel("Why the evidence supports this").fill("The data sheet does not say who controls the robot.");
  await autonomy.getByRole("button", { name: "Add assessment" }).click();
  await done(editor, "autonomy-saved");
  await expect(editor.getByTestId("autonomy-assessment")).toContainText("Not established");

  // Submitting now fails the automated checks: the claim is not approved yet.
  await editor.getByTestId("workflow").getByRole("button", { name: "Submit for review" }).click();
  await done(editor, "checks-failed");
  await expect(editor.getByTestId("submit-checks")).toContainText("Every claim must be reviewed");
  await expect(editor.getByTestId("next-step")).toContainText("Waiting for someone else");
  await expectNoAxeViolations(editor);

  // ---- Senior editor: approve the claim
  const senior = await staffPage(browser, ACCOUNTS.seniorEditor, entityPath);
  await expect(senior).toHaveURL(new RegExp(`${entityPath}$`));
  await expect(senior.getByTestId("next-step")).toContainText("Review 1 claim");
  await senior.getByTestId("review-claim").getByRole("button", { name: "Approve claim" }).click();
  await done(senior, "claim-approved");
  await expect(senior.getByTestId("claim-status")).toContainText("Approved");
  await expect(senior.getByTestId("done-message")).toBeInViewport();

  // ---- Editor: submit for review
  await editor.goto(entityPath);
  await editor.getByTestId("workflow").getByRole("button", { name: "Submit for review" }).click();
  await done(editor, "submitted");
  await expect(editor.getByTestId("entity-status")).toContainText("Editorial review");
  await expect(editor.getByTestId("workflow")).toContainText("another editor must review it");

  // ---- Senior editor: accepting the editorial review approves it
  await senior.goto(entityPath);
  await expect(senior.getByTestId("next-step")).toContainText("Do the editorial review");
  await acceptEditorialReview(senior);
  await expect(senior.getByTestId("entity-status")).toContainText("Approved");
  await expect(senior.getByTestId("next-step")).toContainText("Publish version 1");
  await expectNoAxeViolations(senior);

  // ---- A change after approval cancels it: the page says so and leads back through review
  await editor.goto(entityPath);
  const details = editor.getByTestId("entity-details");
  await details.getByLabel("Summary (optional)").fill("A test robot that carries loads.");
  await details.getByRole("button", { name: "Save details" }).click();
  await done(editor, "saved");
  await expect(editor.getByTestId("next-step")).toContainText("it changed after it was reviewed");
  await expect(editor.getByTestId("publish-form")).toHaveCount(0);
  await editor.getByTestId("return-form").getByLabel("Why it goes back to draft").fill("The summary changed");
  await editor.getByTestId("return-form").getByRole("button", { name: "Return to draft" }).click();
  await done(editor, "returned");
  await editor.getByTestId("workflow").getByRole("button", { name: "Submit for review" }).click();
  await done(editor, "submitted");
  await senior.goto(entityPath);
  await acceptEditorialReview(senior);

  // ---- Editor: publish
  await editor.goto(entityPath);
  const publish = editor.getByTestId("publish-form");
  await publish.getByLabel("What this version contains").fill("First version: payload.");
  await publish.getByRole("button", { name: "Publish" }).click();
  await done(editor, "published");
  await expect(editor.getByTestId("entity-status")).toContainText("Published");

  // ---- Anyone: the public profile, from the published version
  const reader = await (await browser.newContext()).newPage();
  await reader.goto(`/universe/${slug}`);
  await expect(reader.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(reader.getByTestId("public-claim")).toContainText("14 kg");
  await expect(reader.getByTestId("evidence-mix")).toContainText("1 claim");
  await expect(reader.getByTestId("non-affiliation")).toContainText("Test Maker");
  await expect(reader.getByTestId("profile-autonomy")).toContainText("Commercial use: carrying loads");
  await expect(reader.getByTestId("profile-autonomy")).toContainText("Not established");
  await reader.getByText(/^Source: /).click();
  await expect(reader.getByText(/^Kind of source: /)).toBeVisible();
  await expect(reader.getByText("“carries a payload of 14 kg”")).toBeVisible();
  await expect(reader.getByText(/read in full/)).toBeVisible();
  await expectNoAxeViolations(reader);

  await reader.goto("/universe");
  await expect(reader.getByRole("link", { name })).toBeVisible();
  // CAT-01/CAT-02: search by maker, filter state kept in the URL, an honest empty result.
  const filters = reader.getByTestId("universe-filters");
  await filters.getByLabel("Search by name or maker").fill("Test Maker");
  await expect(reader.getByRole("link", { name })).toBeVisible();
  await expect(reader).toHaveURL(/q=Test\+Maker/);
  await filters.getByLabel("Deployment status").selectOption("commercially_available");
  await expect(reader.getByRole("link", { name })).toBeVisible();
  await reader.reload();
  await expect(filters.getByLabel("Deployment status")).toHaveValue("commercially_available");
  await expect(filters.getByLabel("Search by name or maker")).toHaveValue("Test Maker");
  await filters.getByLabel("Search by name or maker").fill("zz no such robot");
  await expect(reader.getByTestId("universe-no-match")).toBeVisible();
  await filters.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(reader.getByRole("link", { name })).toBeVisible();
  await expectNoAxeViolations(reader);
  // CAT-06: one published robot is not enough to compare; the profile links to Compare.
  await reader.goto(`/universe/${slug}`);
  await reader.getByTestId("compare-link").click();
  await expect(reader).toHaveURL(new RegExp(`/universe/compare\\?ids=${slug}$`));
  await expect(reader.getByRole("heading", { level: 1, name: "Compare robots" })).toBeVisible();
  await expectNoAxeViolations(reader);

  // ---- A reader reports an error on the profile; an editor closes the report
  await reader.goto(`/universe/${slug}`);
  await reader.getByRole("link", { name: "report an error on this profile" }).click();
  await expect(reader.getByRole("heading", { level: 1, name: "Report an error" })).toBeVisible();
  const reportForm = reader.getByTestId("report-form");
  await expect(reportForm.getByLabel("What is the error about?")).toHaveValue(slug);
  await expectNoAxeViolations(reader);
  const reportText = `The payload looks too low (integration test ${stamp}).`;
  await reportForm.getByLabel("What is wrong, and how do you know?").fill(reportText);
  await reportForm.getByRole("button", { name: "Send report" }).click();
  await expect(reader).toHaveURL(/\/corrections\/report\/sent$/);
  await expect(reader.getByText(/Our editors will check it/)).toBeVisible();

  await senior.goto("/studio/reports");
  const reportCard = senior.getByTestId("error-report").filter({ hasText: reportText });
  await expect(reportCard).toContainText(name);
  await expect(reportCard).toContainText("anonymous");
  await expectNoAxeViolations(senior);
  await reportCard.getByLabel(/What was done/).fill("Checked against the data sheet: 14 kg is right.");
  await reportCard.getByRole("button", { name: "No change needed" }).click();
  await expect(senior).toHaveURL(/\/studio\/reports\?done=updated$/);
  await expect(senior.getByTestId("error-report").filter({ hasText: reportText }).getByTestId("report-status")).toHaveText(
    "No change needed",
  );

  // ---- Work and career: the tagged claim appears under its kind of work
  await reader.goto("/ready/work");
  const warehouse = reader.locator("#warehousing_logistics");
  await expect(warehouse.getByTestId("work-status")).toContainText("Furthest: Deployed");
  await warehouse.getByText("Show the evidence").click();
  await expect(warehouse.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(warehouse).toContainText("“carries a payload of 14 kg”");
  await expectNoAxeViolations(reader);

  // ---- Be ready: the published robot counts and appears in Demo or deployment?
  await reader.goto("/ready");
  await expect(reader.getByTestId("ready-today")).toContainText("deployed");
  await expectNoAxeViolations(reader);

  await reader.goto("/ready/demo-or-deployment");
  const item = reader.getByTestId("dod-item");
  for (let i = 0; i < 50; i += 1) {
    if ((await item.getByRole("heading", { level: 2 }).textContent()) === name) break;
    await item.getByLabel(/^Piloted/).check();
    await item.getByRole("button", { name: "Check my answer" }).click();
    await item.getByRole("button", { name: /Next robot|Start again/ }).click();
  }
  await expect(item.getByRole("heading", { level: 2, name })).toBeVisible();
  await item.getByRole("button", { name: "Check my answer" }).click();
  await expect(item.getByRole("alert")).toContainText("Choose an answer first");
  await item.getByLabel(/^Deployed/).check();
  await item.getByRole("button", { name: "Check my answer" }).click();
  const result = reader.getByTestId("dod-result");
  await expect(result.getByRole("heading", { level: 3 })).toBeFocused();
  await expect(result).toContainText("The evidence says: Deployed");
  await expect(result).toContainText("Your answer matches the evidence.");
  await expect(result).toContainText("Commercially available");
  await expectNoAxeViolations(reader);

  // ---- Version 2: the editor reopens the profile with a correction
  const correction = "The payload was given as 14 kg; the maker's data sheet says 16 kg.";
  await editor.goto(entityPath);
  await editor.getByTestId("update-profile").getByText("Update this profile").click();
  const reopen = editor.getByTestId("reopen-form");
  await reopen.getByLabel("What this update is for").fill("Payload misread");
  await reopen.getByLabel(/public correction/).fill(correction);
  await reopen.getByRole("button", { name: "Reopen as a draft" }).click();
  await done(editor, "reopened");
  await expect(editor.getByTestId("entity-status")).toContainText("Draft");
  await expect(editor.getByTestId("next-version-note")).toContainText("Version 1 is live");
  await expectNoAxeViolations(editor);

  // Readers still see version 1 while version 2 is drafted.
  await reader.goto(`/universe/${slug}`);
  await expect(reader.getByTestId("public-claim")).toContainText("14 kg");

  // A new source, the old claim retired, the replacement claim quoted.
  await editor.getByText("Add a page you read for this profile").click();
  const source2 = editor.getByTestId("inline-source");
  await source2.getByLabel("Address of the page you read").fill(`https://example.test/${slug}/v2`);
  await source2.getByLabel("Publisher").fill("Test Maker");
  await source2.getByLabel("Title of the page or document").fill(`${name} data sheet v2`);
  await source2.getByLabel("Kind of source").selectOption("T2");
  await source2.getByLabel("I read the full page").check();
  await source2.getByLabel("Text of the source").fill(`${name} data sheet, revised.\n\nThe robot carries a payload of 16 kg on flat ground.`);
  await source2.getByRole("button", { name: "Save source" }).click();
  await done(editor, "source-added");

  const oldClaim = editor.getByTestId("claim").filter({ hasText: "14 kg" });
  await oldClaim.getByText("Retire from the next version").click();
  await oldClaim.getByLabel("Why it leaves the next version").fill("Misread: the data sheet says 16 kg");
  await oldClaim.getByRole("button", { name: "Retire claim" }).click();
  await done(editor, "claim-retired");
  await expect(editor.getByTestId("claim-retired")).toContainText("Misread");

  await editor.getByText("Add a claim", { exact: true }).click();
  const claimForm2 = editor.getByTestId("add-claim");
  await claimForm2.getByLabel("What the claim is about").selectOption("payload_kg");
  await claimForm2.getByLabel("Value, as the source states it").fill("16 kg");
  await claimForm2.getByLabel("Unit (optional)").fill("kg");
  await claimForm2.getByLabel("Evidence class").selectOption("MD");
  await claimForm2.getByLabel("Confidence").selectOption("medium");
  await claimForm2.getByLabel("Kind of work (optional)").selectOption("warehousing_logistics");
  await claimForm2.getByRole("button", { name: "Add claim" }).click();
  await done(editor, "claim-added");

  await editor.getByText("Add a quote", { exact: true }).click();
  const quote2 = editor.getByTestId("add-quote");
  const sourceSelect = quote2.getByLabel("Source", { exact: true });
  const v2Value = await sourceSelect.locator("option", { hasText: "data sheet v2" }).first().getAttribute("value");
  await sourceSelect.selectOption(v2Value ?? "");
  await quote2.getByLabel("Quote", { exact: true }).fill("carries a payload of 16 kg");
  await quote2.getByRole("button", { name: "Add quote" }).click();
  await done(editor, "quote-added");

  // ---- Version 2 goes through the same four-eyes review
  await senior.goto(entityPath);
  await senior.getByTestId("review-claim").getByRole("button", { name: "Approve claim" }).click();
  await done(senior, "claim-approved");
  await editor.goto(entityPath);
  await editor.getByTestId("workflow").getByRole("button", { name: "Submit for review" }).click();
  await done(editor, "submitted");
  await senior.goto(entityPath);
  await acceptEditorialReview(senior);
  await editor.goto(entityPath);
  const publish2 = editor.getByTestId("publish-form");
  await publish2.getByLabel("What this version contains").fill("Version 2: payload corrected.");
  await publish2.getByRole("button", { name: "Publish" }).click();
  await done(editor, "published");
  await expect(editor.getByTestId("studio-corrections")).toContainText("public since version 2");

  // ---- Readers see version 2 and the correction
  await reader.goto(`/universe/${slug}`);
  await expect(reader.getByTestId("public-claim")).toHaveCount(1);
  await expect(reader.getByTestId("public-claim")).toContainText("16 kg");
  await expect(reader.getByTestId("profile-corrections")).toContainText(correction);
  // The replaced value stays in the history with its dates (EVD-03); the editors' note does not.
  await expect(reader.getByTestId("retired-claim")).toContainText("Payload: 14 kg (published");
  await expect(reader.getByTestId("profile-history")).not.toContainText("Misread");
  await expect(reader.getByText(/^Version 2, published/)).toBeVisible();
  await expectNoAxeViolations(reader);

  // Home lists the correction once, as upkeep (HOME-03).
  await reader.goto("/");
  await expect(reader.getByTestId("home-upkeep").getByRole("listitem").filter({ hasText: name })).toHaveCount(1);
  await expect(reader.getByTestId("home-upkeep")).toContainText(correction);

  await reader.goto("/corrections");
  const log = reader.getByTestId("corrections-list");
  await expect(log.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(log).toContainText(correction);
  await expectNoAxeViolations(reader);

  // ---- A senior editor withdraws the profile: it leaves the site, the reason is logged
  await senior.goto(entityPath);
  const withdraw = senior.getByTestId("withdraw-profile");
  await withdraw.getByText("Withdraw from the public site").click();
  await withdraw.getByLabel("Public reason for withdrawing").fill("Test profile created by the automated checks.");
  await withdraw.getByLabel("Yes, take this profile off the public site now").check();
  await withdraw.getByRole("button", { name: "Withdraw profile" }).click();
  await done(senior, "withdrawn");
  await expect(senior.getByTestId("entity-status")).toContainText("Withdrawn");

  // The address keeps a withdrawal notice with the public reason (STU-12), not indexed.
  await reader.goto(`/universe/${slug}`);
  const notice = reader.getByTestId("profile-withdrawn");
  await expect(notice).toContainText("has been withdrawn");
  await expect(notice).toContainText("Test profile created by the automated checks.");
  await expect(reader.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expectNoAxeViolations(reader);
  await reader.goto("/corrections");
  await expect(reader.getByTestId("corrections-list")).toContainText("Test profile created by the automated checks.");
});
