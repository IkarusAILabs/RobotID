import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  acceptEditorialReview,
  done,
  expectNoAxeViolations,
  signInWithEmailCode,
  verifyTotp,
  waitForEmailCooldown,
} from "./helpers";

/*
 * Studio profile import: a file whose quote is not in the source text saves nothing; the
 * corrected file creates a draft with proposed claims, which another editor approves with
 * "Approve all claims". Import all is checked only up to its confirmation, because it copies
 * live maker pages. The file's two sources disagree about the payload, so the published page
 * must show both values (CAT-05). It also needs an external review (STU-14), is then flagged
 * 2D only (STU-11), and is withdrawn at the end. Uses a made-up test robot, never a prepared
 * profile of a real maker. The same two people then try a concept proposal (STU-08) and its
 * elements (STU-09). Named to run after studio.spec.ts, which signs the editor in first.
 */

test("(i) an editor imports a profile file; a quote that is not word for word saves nothing", async ({
  page,
  browser,
}) => {
  test.setTimeout(600_000);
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
        categories: ["research"],
        body_form: "robot_arm",
      },
      sources: [
        {
          key: "sheet",
          url: `https://example.test/${slug}`,
          publisher: "Test Maker",
          title: "Test data sheet",
          tier: "T2",
          fetch_mode: "full",
          text: "Test data sheet. Payload: 12 kg. Weight: 30 kg with battery. Designed to the made-up standard TEST 100.",
        },
        {
          key: "brochure",
          url: `https://example.test/${slug}/brochure`,
          publisher: "Test Reseller",
          title: "Test brochure",
          tier: "T2",
          fetch_mode: "full",
          text: "Test brochure. It carries 15 kg.",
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
        {
          property: "mass_kg",
          value: "30 kg, with battery",
          unit: "kg",
          evidence_class: "MD",
          confidence: "medium",
          quotes: [{ source: "sheet", quote: "Weight: 30 kg" }],
        },
        {
          property: "payload_kg",
          value: "15 kg",
          unit: "kg",
          evidence_class: "MD",
          confidence: "medium",
          quotes: [{ source: "brochure", quote: "It carries 15 kg" }],
        },
        {
          property: "safety_standard",
          value: "Designed to the made-up standard TEST 100",
          evidence_class: "MD",
          confidence: "medium",
          quotes: [{ source: "sheet", quote: "Designed to the made-up standard TEST 100" }],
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

  // Import all: the same confirmation is needed before anything is copied or saved.
  const all = page.getByTestId("import-all-form");
  await expect(all.getByRole("checkbox", { name: "Spot", exact: true })).toBeChecked();
  await all.getByRole("button", { name: /^Import (all|the ticked) as drafts$/ }).click();
  await expect(all.getByRole("alert")).toContainText("Confirm that you opened every page");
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
  // The file's placement came with it, and the author can change it on the draft.
  const placement = page.getByTestId("placement-form");
  await expect(placement.getByLabel("Research and education robots")).toBeChecked();
  await expect(placement.getByLabel("Body form")).toHaveValue("robot_arm");
  await placement.getByLabel("Industrial and logistics robots").check();
  await placement.getByRole("button", { name: "Save placement" }).click();
  await expect(page).toHaveURL(/\?done=placement-saved$/);
  await expect(page.getByTestId("placement-form").getByLabel("Industrial and logistics robots")).toBeChecked();
  // The author cannot approve their own claims, one by one or all at once.
  await expect(page.getByTestId("approve-all-claims")).toHaveCount(0);
  const profileUrl = page.url().replace(/\?.*$/, "");

  // Another editor approves every claim in one step, after confirming the comparison.
  const context = await browser.newContext();
  const reviewer = await context.newPage();
  await waitForEmailCooldown(ACCOUNTS.seniorEditor);
  await signInWithEmailCode(reviewer, ACCOUNTS.seniorEditor, new URL(profileUrl).pathname);
  await verifyTotp(reviewer, SEED_TOTP_SECRET);
  const approveAll = reviewer.getByTestId("approve-all-claims");
  await approveAll.getByRole("button", { name: "Approve all 4 claims" }).click();
  await expect(approveAll.getByRole("alert")).toContainText("Confirm that you compared every quote");
  await approveAll.getByRole("checkbox", { name: /I compared every quote/ }).check();
  await approveAll.getByRole("button", { name: "Approve all 4 claims" }).click();
  await expect(reviewer).toHaveURL(/\?done=claims-approved$/);
  await expect(reviewer.getByTestId("approve-all-claims")).toHaveCount(0);
  await expect(reviewer.getByTestId("review-claim")).toHaveCount(0);
  await expectNoAxeViolations(reviewer);

  // STU-11: the author writes what readers are told first, changes it, and another senior editor clears it.
  await page.goto(profileUrl);
  const distressing = page.getByTestId("flag-add");
  await distressing.getByText("Add a content-policy flag").click();
  await distressing.getByLabel("Flag", { exact: true }).selectOption("content_note");
  await distressing.getByLabel("Why it needs this flag").fill("The automated checks try this step.");
  await distressing.getByRole("button", { name: "Add flag" }).click();
  await expect(distressing.getByText("Say what the page mentions, in 20 to 500 characters.").first()).toBeVisible();
  await distressing.getByLabel("Flag", { exact: true }).selectOption("content_note");
  await distressing.getByLabel("Why it needs this flag").fill("The automated checks try this step.");
  await distressing.getByLabel("Note for readers").fill("This page mentions an injury at work.");
  await distressing.getByRole("button", { name: "Add flag" }).click();
  await done(page, "flag-added");
  await expect(page.getByTestId("reader-note")).toContainText("This page mentions an injury at work.");
  const changeNote = page.getByTestId("flag-note");
  await changeNote.getByText("Change the note for readers").click();
  await expect(changeNote.getByLabel("Note for readers")).toHaveValue("This page mentions an injury at work.");
  await expectNoAxeViolations(page);
  await changeNote.getByLabel("Note for readers").fill("This page mentions an injury. It does not describe it.");
  await changeNote.getByLabel("Why the page needs this note").fill("A clearer wording for the checks.");
  await changeNote.getByRole("button", { name: "Save note" }).click();
  await done(page, "flag-note-changed");
  await expect(page.getByTestId("reader-note")).toContainText("It does not describe it.");
  await reviewer.goto(profileUrl);
  const clearFlag = reviewer.getByTestId("flag-clear");
  await clearFlag.getByText("Clear a content-policy flag").click();
  await clearFlag.getByLabel("Flag", { exact: true }).selectOption("content_note");
  await clearFlag.getByLabel("Why the flag no longer applies").fill("It was only a check.");
  await clearFlag.getByRole("button", { name: "Clear flag" }).click();
  await done(reviewer, "flag-cleared");

  // CAT-05: once published, both payloads are shown side by side with their sources.
  // STU-14: this one also needs an outside reviewer, so an accepted review does not approve it yet.
  await page.goto(profileUrl);
  const requirement = page.getByTestId("external-requirement");
  await requirement.getByText("Require an external review").click();
  await requirement.getByLabel("Why it needs one").fill("The automated checks try this step.");
  await requirement.getByRole("button", { name: "Require it" }).click();
  await done(page, "external-required");

  // EVD-07: the author marks one payload as disputed. The mark needs the other side's answer, sends
  // the claim back for review, and the external review can no longer be dropped.
  const contested = page.getByTestId("claim").filter({ hasText: "15 kg" });
  await contested.getByText("Mark as a disputed allegation").click();
  await contested.getByLabel("Who disputes it, and what they say").fill("Too short");
  await contested.getByRole("button", { name: "Mark as disputed" }).click();
  await expect(contested.getByText("Say who disputes it and what they say, in 20 to 500 characters.").first()).toBeVisible();
  await contested.getByLabel("Who disputes it, and what they say").fill("The maker says this figure is wrong.");
  await contested.getByRole("button", { name: "Mark as disputed" }).click();
  await done(page, "claim-disputed");
  await expect(contested.getByTestId("claim-disputed")).toContainText("The maker says this figure is wrong.");
  await expect(contested.getByTestId("undispute-claim")).toHaveCount(0);
  await expect(page.getByTestId("external-disputed")).toBeVisible();
  await expect(page.getByTestId("external-requirement")).toHaveCount(0);
  await expectNoAxeViolations(page);
  await reviewer.goto(profileUrl);
  await expect(reviewer.getByTestId("undispute-claim")).toHaveCount(1);
  await reviewer.getByTestId("review-claim").getByRole("button", { name: "Approve claim" }).click();
  await done(reviewer, "claim-approved");
  await page.goto(profileUrl);
  await page.getByTestId("workflow").getByRole("button", { name: "Submit for review" }).click();
  await done(page, "submitted");
  await reviewer.goto(profileUrl);
  await acceptEditorialReview(reviewer, "reviewed");
  await page.goto(profileUrl);
  await expect(page.getByTestId("next-step")).toContainText("A senior editor must record the external review");
  const external = reviewer.getByTestId("external-review-form");
  await external.getByRole("button", { name: "Record external review" }).click();
  await expect(external.getByText("Confirm that you have the signed review.").first()).toBeVisible();
  await expectNoAxeViolations(reviewer);
  await external.getByLabel("Reviewer's name").fill("Test Adviser");
  await external.getByLabel("Reviewer's role").fill("Safeguarding adviser");
  await external.getByLabel("What they reviewed").fill("The whole made-up profile.");
  await external.getByLabel("Date on the signed review").fill("2026-01-05");
  await external.getByLabel("Where the signed review is kept").fill("Test reviews folder");
  await external.getByLabel("Passed", { exact: true }).check();
  await external.getByLabel("I have the signed review, and it is of this version").check();
  await external.getByRole("button", { name: "Record external review" }).click();
  await done(reviewer, "review-approved");
  await expect(reviewer.getByTestId("external-reviews")).toContainText("Test Adviser, Safeguarding adviser, 5 January 2026");
  await page.goto(profileUrl);
  const publish = page.getByTestId("publish-form");
  await publish.getByLabel("What this version contains").fill("First version: two payloads.");
  await publish.getByRole("button", { name: "Publish" }).click();
  await done(page, "published");

  const readerContext = await browser.newContext();
  const reader = await readerContext.newPage();
  await reader.goto(`/universe/${slug}`);
  const conflict = reader.getByTestId("claim-conflict");
  await expect(conflict.getByRole("heading", { name: "Payload: the published values differ" })).toBeVisible();
  await expect(conflict.getByTestId("public-claim")).toHaveCount(2);
  await expect(conflict.getByTestId("public-claim").filter({ hasText: "12 kg" })).toContainText("Test Maker, publication date not known");
  await expect(conflict.getByTestId("public-claim").filter({ hasText: "15 kg" })).toContainText("Test Reseller, publication date not known");
  const disputed = conflict.getByTestId("public-claim").filter({ hasText: "15 kg" });
  await expect(disputed.getByTestId("claim-disputed")).toHaveText("Allegation, disputed");
  await expect(disputed.getByTestId("claim-dispute-note")).toContainText("The maker says this figure is wrong.");
  await expect(reader.getByTestId("claim-disputed")).toHaveCount(1);
  await expect(reader.getByTestId("public-claim")).toHaveCount(4);
  // The safety statement is in its own section, with who made it and no verdict.
  const safety = reader.getByTestId("profile-safety");
  await expect(safety.getByTestId("public-claim")).toHaveCount(1);
  await expect(safety).toContainText("Stated by the maker.");
  await expect(safety.getByTestId("safety-empty")).toHaveCount(0);
  await expect(reader.getByTestId("conflict-summary").getByRole("link", { name: "Payload" })).toBeVisible();
  await expect(reader.getByTestId("profile-illustrative-model")).toContainText("Illustration: this is not");
  await expect(reader.getByTestId("profile-illustrative-model").locator("svg")).toBeVisible();
  await expect(reader.getByTestId("original-sources").getByRole("listitem")).toHaveCount(2);
  await expect(reader.getByTestId("source-links").getByRole("link", { name: "Maker’s page: example.test" })).toHaveAttribute(
    "href",
    `https://example.test/${slug}`,
  );
  await expectNoAxeViolations(reader);

  // STU-11: a "2D only" flag on the live profile takes the 3D view away at once.
  const addFlag = page.getByTestId("flag-add");
  await addFlag.getByText("Add a content-policy flag").click();
  await addFlag.getByRole("button", { name: "Add flag" }).click();
  await expect(addFlag.getByText("Choose a flag from the list.").first()).toBeVisible();
  await expectNoAxeViolations(page);
  await addFlag.getByLabel("Flag", { exact: true }).selectOption("sensitive_system_no_3d");
  await addFlag.getByLabel("Why it needs this flag").fill("The automated checks try this step.");
  await addFlag.getByRole("button", { name: "Add flag" }).click();
  await done(page, "flag-added");
  await expect(page.getByTestId("policy-flags")).toContainText("Sensitive system: 2D only");
  await expect(async () => {
    await reader.reload();
    await expect(reader.getByTestId("profile-media")).toContainText("Shown in 2D by policy", { timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect(reader.getByTestId("profile-illustrative-model")).toHaveCount(0);
  await readerContext.close();

  // Take the made-up robot off the site again, so later tests see the catalogue they expect.
  await reviewer.goto(profileUrl);
  const withdraw = reviewer.getByTestId("withdraw-profile");
  await withdraw.getByText("Withdraw from the public site").click();
  await withdraw.getByLabel("Public reason for withdrawing").fill("Test profile created by the automated checks.");
  await withdraw.getByLabel("Yes, take this profile off the public site now").check();
  await withdraw.getByRole("button", { name: "Withdraw profile" }).click();
  await done(reviewer, "withdrawn");

  // STU-08, with the same two people: a concept is proposed, and only the editorial lead (the
  // seeded senior editor) can let it be drafted.
  const codeName = `TEST CONCEPT ${stamp.toUpperCase()}`;
  await page.goto("/studio/concepts");
  const proposal = page.getByTestId("propose-concept");
  await proposal.getByLabel("Code name").fill(codeName);
  await proposal.getByRole("button", { name: "Propose concept" }).click();
  await expect(proposal.getByText("Choose how sensitive it is.").first()).toBeVisible();
  await proposal.getByLabel("Premise").fill("A made-up robot that exists only for the automated checks.");
  await proposal.getByLabel("Sensitivity").selectOption("standard");
  await proposal.getByLabel("Why it is worth doing").fill("It tries the approval step.");
  await proposal.getByRole("button", { name: "Propose concept" }).click();
  await done(page, "proposed");
  const mine = page.getByTestId("concepts").getByRole("article", { name: codeName });
  await expect(mine).toContainText("FICTIONAL. A made-up robot");
  await expect(mine.getByTestId("decide-concept")).toHaveCount(0);
  await expectNoAxeViolations(page);

  await reviewer.goto("/studio");
  await reviewer.getByTestId("studio-concepts-queue").getByRole("link", { name: "open concepts" }).click();
  const theirs = reviewer.getByTestId("concepts").getByRole("article", { name: codeName });
  const decision = theirs.getByTestId("decide-concept");
  await decision.getByLabel("Approve: it can be drafted").check();
  await decision.getByLabel("Reason for your decision").fill("Good enough for the automated checks.");
  await expectNoAxeViolations(reviewer);
  await decision.getByRole("button", { name: "Record decision" }).click();
  await done(reviewer, "approved");
  await expect(theirs).toContainText("Approved for drafting");

  // STU-09: the approved concept gets elements. Fiction needs no source; a real part does, word for word.
  await page.goto("/studio/concepts");
  await mine.getByRole("link", { name: "Work on its elements" }).click();
  const add = page.getByTestId("add-element");
  const elements = page.getByTestId("concept-elements").getByRole("article");
  await add.getByLabel("Element", { exact: true }).fill("A made-up lamp.");
  await add.getByLabel("What it is", { exact: true }).selectOption("component");
  await add.getByRole("button", { name: "Add element" }).click();
  await expect(add.getByText("Choose how real it is.").first()).toBeVisible();
  await expectNoAxeViolations(page);
  await add.getByLabel("How real it is").selectOption("fictional");
  await add.getByRole("button", { name: "Add element" }).click();
  await done(page, "element-saved");
  await expect(page.getByRole("article", { name: "A made-up lamp." }).locator("[data-tier=FIC]")).toBeVisible();
  await expect(add.getByLabel("Element", { exact: true })).toHaveValue("");

  const sheet = await add.getByLabel("Source", { exact: true }).locator("option", { hasText: "Test data sheet" }).first().getAttribute("value");
  await add.getByLabel("Element", { exact: true }).fill("An arm that carries 12 kg.");
  await add.getByLabel("What it is", { exact: true }).selectOption("capability_claim");
  await add.getByLabel("How real it is").selectOption("research_demonstrated:trl_5_7");
  await add.getByLabel("Source", { exact: true }).selectOption(sheet ?? "");
  await add.getByLabel("Quote", { exact: true }).fill("Payload: 13 kg");
  await add.getByRole("button", { name: "Add element" }).click();
  await expect(add.getByRole("alert")).toContainText("not word-for-word in the source text");
  await add.getByLabel("Quote", { exact: true }).fill("Payload: 12 kg");
  await add.getByRole("button", { name: "Add element" }).click();
  await expect(elements).toHaveCount(2);
  await expect(page.getByRole("article", { name: "An arm that carries 12 kg." }).getByRole("link", { name: "Test data sheet" })).toBeVisible();
  await expect(page.getByTestId("concept-gaps")).toContainText("at least six elements. It has 2.");
  await expectNoAxeViolations(page);

  // Its three perspectives may be saved unfinished; a safeguard that exists today cites a real document.
  await page.getByRole("link", { name: "Dream, Nightmare and Dual use texts, and safeguards" }).click();
  const dream = page.getByTestId("perspective-dream");
  await expect(dream).toContainText("Still missing: Positive applications; Human benefits");
  await dream.getByText("Write or change the Dream text").click();
  await dream.getByLabel("Positive applications").fill("It lights the way in the automated checks.");
  await expectNoAxeViolations(page);
  await dream.getByRole("button", { name: "Save Dream" }).click();
  await done(page, "perspective-saved");
  await expect(dream).toContainText("Still missing: Human benefits");

  const guard = page.getByTestId("add-safeguard");
  await guard.getByLabel("What it does").fill("Operators register the made-up lamp.");
  await guard.getByLabel("Kind of safeguard").selectOption("regulatory");
  await guard.getByLabel("Who acts").fill("A test regulator");
  await guard.getByLabel("Does it exist?").selectOption("today");
  await guard.getByRole("button", { name: "Add safeguard" }).click();
  await expect(guard.getByText("Name the real law, standard or guidance.").first()).toBeVisible();
  await guard.getByLabel("Law, standard or guidance").fill("Test Rule 1");
  await guard.getByRole("button", { name: "Add safeguard" }).click();
  await done(page, "safeguard-saved");
  await expect(page.getByTestId("safeguards").getByRole("heading", { name: "Operators register the made-up lamp." })).toBeVisible();
  await expectNoAxeViolations(page);

  // A science panel must cite an element of the concept.
  await page.getByRole("link", { name: `${codeName}: elements` }).click();
  await page.getByRole("link", { name: "Science panels" }).click();
  await expect(page.getByText("Still missing: 1 panel.")).toBeVisible();
  const panel = page.getByTestId("add-panel");
  await panel.getByLabel("Topic").fill("Why the made-up lamp is dim");
  await panel.getByLabel("Explanation").fill("A small lamp stores little energy, so it is dim.");
  await panel.getByLabel("What would have to be true").fill("It would have to store more energy.");
  await panel.getByRole("button", { name: "Add panel" }).click();
  await expect(panel.getByText("Tick the elements this panel rests on.").first()).toBeVisible();
  await expectNoAxeViolations(page);
  await panel.getByLabel("A made-up lamp.").check();
  await panel.getByRole("button", { name: "Add panel" }).click();
  await done(page, "panel-saved");
  await expect(page.getByRole("article", { name: "Why the made-up lamp is dim" }).locator("[data-tier=FIC]")).toBeVisible();
  await expectNoAxeViolations(page);

  // The rest of the concept, then its reviews by someone who did not write it.
  const conceptUrl = page.url().replace(/\/panels.*$/, "");
  await page.goto(`${conceptUrl}/review`);
  await expect(page.getByTestId("concept-next")).toContainText("It cannot be submitted yet");
  await page.goto(conceptUrl);
  for (let n = 3; n <= 6; n++) {
    await add.getByLabel("Element", { exact: true }).fill(`Made-up part ${n}.`);
    await add.getByLabel("What it is", { exact: true }).selectOption("component");
    await add.getByLabel("How real it is").selectOption("fictional");
    await add.getByRole("button", { name: "Add element" }).click();
    await expect(elements).toHaveCount(n);
    await expect(add.getByLabel("Element", { exact: true })).toHaveValue("");
  }
  await page.goto(`${conceptUrl}/perspectives`);
  for (const [key, label] of [["dream", "Dream"], ["nightmare", "Nightmare"], ["dual_use", "Dual use"]] as const) {
    const section = page.getByTestId(`perspective-${key}`);
    await section.getByText(`Write or change the ${label} text`).click();
    for (const field of await section.getByRole("textbox").all()) await field.fill("A made-up text for the checks.");
    await section.getByRole("button", { name: `Save ${label}` }).click();
    // The Nightmare still waits for its safeguards.
    await expect(section).toContainText(key === "nightmare" ? "Still missing: At least three safeguards." : "Complete: every part has a text.");
  }
  for (const n of [2, 3]) {
    await guard.getByLabel("What it does").fill(`Made-up safeguard ${n}.`);
    await guard.getByLabel("Kind of safeguard").selectOption("engineering");
    await guard.getByLabel("Who acts").fill("The operator");
    await guard.getByLabel("Does it exist?").selectOption("proposal");
    await guard.getByRole("button", { name: "Add safeguard" }).click();
    await expect(page.getByTestId("safeguards").getByRole("heading", { name: `Made-up safeguard ${n}.` })).toBeVisible();
    await expect(guard.getByLabel("What it does")).toHaveValue("");
  }
  // The main image: added by the editor, checked by someone else. The file is one pixel.
  await page.goto(`${conceptUrl}/images`);
  await expect(page.getByText("Still missing: an approved main image.")).toBeVisible();
  const addImage = page.getByTestId("add-image");
  await addImage.getByRole("button", { name: "Add image" }).click();
  await expect(addImage.getByText("Choose a PNG, WebP or JPEG image.").first()).toBeVisible();
  await expectNoAxeViolations(page);
  await addImage.getByLabel("Image file").setInputFiles({
    name: "lamp.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await addImage.getByLabel("Description").fill("One pixel, for the checks.");
  await addImage.getByLabel("How it was made").selectOption("none");
  await addImage.getByLabel("Who made it").fill("Test Artist");
  await addImage.getByLabel("What that person did").fill("Drew the pixel.");
  await addImage.getByLabel("Made on").fill("2026-01-05");
  await addImage.getByLabel("Terms or contract").fill("Contract T-1");
  await addImage.getByLabel("Rights we have").fill("All rights assigned to us.");
  await addImage.getByRole("button", { name: "Add image" }).click();
  await done(page, "image-added");
  const preview = page.getByRole("img", { name: "One pixel, for the checks." });
  // The signed link to the private file works.
  await expect.poll(() => preview.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBe(1);
  await expect(page.getByText("Artist's concept by Test Artist. Not a real device.")).toBeVisible();
  await expect(page.getByText("You added it, so another asset reviewer must check it.")).toBeVisible();

  // The dashboard reminds the reviewer of it.
  await reviewer.goto("/studio");
  await expectNoAxeViolations(reviewer);
  await reviewer.getByTestId("concept-images-waiting").getByRole("link", { name: codeName }).click();
  await expect(reviewer).toHaveURL(/\/images$/);
  const imageReview = reviewer.getByTestId("review-image");
  await expectNoAxeViolations(reviewer);
  for (const yes of await imageReview.getByLabel("Yes", { exact: true }).all()) await yes.check();
  await imageReview.getByRole("button", { name: "Record review" }).click();
  await done(reviewer, "image-approved");
  await expect(reviewer.getByRole("heading", { name: "Image 1 (main image)" })).toBeVisible();

  await page.goto(`${conceptUrl}/review`);
  await page.getByRole("button", { name: "Submit for review" }).click();
  await done(page, "submitted");
  await expect(page.getByTestId("review-concept")).toHaveCount(0);

  await reviewer.goto(`${conceptUrl}/review`);
  const conceptReview = reviewer.getByTestId("review-concept");
  await conceptReview.getByLabel("It passes").check();
  await conceptReview.getByLabel("I read every element").check();
  await conceptReview.getByRole("button", { name: "Record review" }).click();
  await expect(reviewer.getByRole("heading", { name: "In policy review" })).toBeVisible();
  await conceptReview.getByLabel("It passes").check();
  await conceptReview.getByLabel("I read every element").check();
  await conceptReview.getByLabel("Reasons").fill("Made-up texts for the automated checks.");
  await conceptReview.getByRole("button", { name: "Record review" }).click();
  await expect(conceptReview.getByText("Answer every question of the uplift test.").first()).toBeVisible();
  await expectNoAxeViolations(reviewer);
  for (const no of await conceptReview.getByLabel("No", { exact: true }).all()) await no.check();
  await conceptReview.getByRole("button", { name: "Record review" }).click();
  // The second approval needs a third person.
  await expect(reviewer.getByTestId("concept-next")).toContainText("another senior editor must give it");
  await expect(conceptReview).toHaveCount(0);
  await expectNoAxeViolations(reviewer);

  // DNX-01: a prepared draft fills another approved concept in one step.
  const importName = `TEST IMPORT ${stamp.toUpperCase()}`;
  await page.goto("/studio/concepts");
  await proposal.getByLabel("Code name").fill(importName);
  await proposal.getByLabel("Premise").fill("A made-up tent for the automated checks.");
  await proposal.getByLabel("Sensitivity").selectOption("standard");
  await proposal.getByLabel("Why it is worth doing").fill("It tries the import of a draft.");
  await proposal.getByRole("button", { name: "Propose concept" }).click();
  await done(page, "proposed");
  await reviewer.goto("/studio/concepts");
  const importDecision = reviewer.getByTestId("concepts").getByRole("article", { name: importName }).getByTestId("decide-concept");
  await importDecision.getByLabel("Approve: it can be drafted").check();
  await importDecision.getByLabel("Reason for your decision").fill("Good enough for the automated checks.");
  await importDecision.getByRole("button", { name: "Record decision" }).click();
  await done(reviewer, "approved");

  await page.goto("/studio/concepts");
  await page.getByTestId("concepts").getByRole("article", { name: importName }).getByRole("link", { name: "Work on its elements" }).click();
  await page.getByRole("link", { name: "Import a prepared draft" }).click();
  const draftFile = (name: string) => ({
    name: "draft.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "concept-draft-v1",
        code_name: name,
        sources: [{ key: "study", url: `https://example.test/tent-${stamp}`, title: "Tent study", publisher: "Test Lab", tier: "T1" }],
        elements: [
          { key: "opens", type: "capability_claim", tier: "research_demonstrated:trl_3_4", body: "A tent opened by itself.", source: "study", quote: "The tent opened by itself." },
          { key: "club", type: "scenario_element", tier: "fictional", body: "The made-up Tent Club." },
        ],
        perspectives: { dream: { human_benefits: "People stay dry." } },
        safeguards: [{ type: "engineering", response: "It stops when it is stuck.", actor: "Tent Club", exists_today: false }],
        panels: [{ topic: "Why tents are slow", body: "Opening takes time and energy.", would_need: "More energy.", elements: ["opens"] }],
      }),
    ),
  });
  await page.getByLabel("Draft file (JSON)").setInputFiles(draftFile("TEST OTHER"));
  await expect(page.getByText("This file is for TEST OTHER")).toBeVisible();
  await page.getByLabel("Draft file (JSON)").setInputFiles(draftFile(importName));
  const importForm = page.getByTestId("concept-import");
  await expect(importForm).toContainText("sources 1, elements 2, safeguards 1, science panels 1");
  await expectNoAxeViolations(page);
  await importForm.getByRole("button", { name: "Import this draft" }).click();
  await expect(importForm.getByRole("alert")).toContainText("Read “Tent study” and find its quotes");
  await importForm.getByLabel("I read this page and found its quotes").check();
  await importForm.getByLabel("Text of the page").fill("Tent study. The tent stayed closed.");
  await importForm.getByRole("button", { name: "Import this draft" }).click();
  await expect(importForm.getByRole("alert")).toContainText("not word for word in the text you pasted");
  await importForm.getByLabel("Text of the page").fill("Tent study. The tent opened by itself. It took a while.");
  await importForm.getByRole("button", { name: "Import this draft" }).click();
  await done(page, "imported");
  await expect(elements).toHaveCount(2);
  await expect(elements.first()).toContainText("The tent opened by itself.");
  await expect(page.getByRole("link", { name: "Import a prepared draft" })).toHaveCount(0);

  // A second senior editor approves it, records the signed external review and publishes it.
  const thirdContext = await browser.newContext();
  const third = await thirdContext.newPage();
  await signInWithEmailCode(third, ACCOUNTS.secondSeniorEditor, "/studio");
  await verifyTotp(third, SEED_TOTP_SECRET);
  await expect(third).toHaveURL(/\/studio$/);
  await third.goto(`${conceptUrl}/review`);
  const lastReview = third.getByTestId("review-concept");
  await lastReview.getByLabel("Approve it").check();
  await lastReview.getByLabel("I read every element").check();
  await lastReview.getByRole("button", { name: "Record review" }).click();
  await expect(third.getByRole("heading", { name: "Waiting for the external review" })).toBeVisible();
  const signed = third.getByTestId("external-review-form");
  await signed.getByLabel("Reviewer's name").fill("Test Adviser");
  await signed.getByLabel("Reviewer's role").fill("Content-policy adviser");
  await signed.getByLabel("What they reviewed").fill("Every text and image of the concept.");
  await third.locator("#external-date").fill("2026-01-05");
  await third.locator("#external-document").fill("Test reviews folder");
  await third.locator("#external-decision").getByRole("radio").first().check();
  await signed.getByLabel("I have the signed review, and it is of this version").check();
  await expectNoAxeViolations(third);
  await signed.getByRole("button", { name: "Record external review" }).click();
  await expect(third.getByRole("heading", { name: "Approved", exact: true })).toBeVisible();
  await third.getByRole("button", { name: "Publish concept" }).click();
  await done(third, "published");
  await expectNoAxeViolations(third);

  // Readers, signed out, find it on the hub and open it with its label, image and share card.
  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await expect(async () => {
    await visitor.goto("/dreams-nightmares");
    await expect(visitor.getByTestId("published-concepts").getByRole("link", { name: codeName })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expectNoAxeViolations(visitor);
  await visitor.getByTestId("published-concepts").getByRole("link", { name: codeName }).click();
  await expect(visitor.getByRole("heading", { level: 1, name: codeName })).toBeVisible();
  await expect(visitor.getByRole("region", { name: "Fiction notice" })).toContainText("SPECULATIVE CONCEPT — FICTIONAL");
  const picture = visitor.getByRole("img", { name: "One pixel, for the checks." });
  await expect.poll(() => picture.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBe(1);
  await expect(visitor.getByTestId("concept-nightmare")).toContainText("Made-up safeguard 3.");
  await expectNoAxeViolations(visitor);
  await visitor.getByText("What the labels mean").click();
  await expect(visitor.getByTestId("tier-legend").getByRole("link", { name: "How we label futures and fiction" })).toBeVisible();
  await expectNoAxeViolations(visitor);
  const publicUrl = visitor.url();
  const pictureUrl = await picture.evaluate((e) => (e as HTMLImageElement).src);
  expect((await visitor.request.get(`${publicUrl}/card`)).headers()["content-type"]).toContain("image/png");

  // DNM-08: its safeguards are in the index, where a real one is told apart from an invented one.
  await visitor.getByRole("link", { name: "See the safeguards of every concept" }).click();
  const safeguards = visitor.getByTestId("safeguard-index");
  await expect(async () => {
    await visitor.goto("/dreams-nightmares/safeguards");
    await expect(safeguards.getByRole("link", { name: codeName }).first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expectNoAxeViolations(visitor);
  const register = safeguards.getByRole("heading", { name: "Operators register the made-up lamp." });
  await visitor.getByLabel("Does it exist?").selectOption("proposal");
  await expect(register).toHaveCount(0);
  await visitor.getByLabel("Does it exist?").selectOption("today");
  await expect(register).toBeVisible();
  await expect(safeguards.getByText("Test Rule 1").first()).toBeVisible();
  await visitor.getByLabel("Kind of safeguard").selectOption("international");
  await expect(visitor.getByText("Choose another kind, or show all.")).toBeVisible();

  // DNM-07: only its real element is a foundation, with its source.
  const foundations = visitor.getByTestId("concept-foundations").filter({ has: visitor.getByRole("heading", { name: `Behind ${codeName}` }) });
  await expect(async () => {
    await visitor.goto("/dreams-nightmares/foundations");
    await expect(foundations).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expect(foundations.getByRole("listitem")).toHaveCount(1);
  await expect(foundations.getByRole("heading", { name: "An arm that carries 12 kg." })).toBeVisible();
  await expect(foundations.getByRole("link", { name: "Test data sheet" })).toBeVisible();
  const sheetUrl = (await foundations.getByRole("link", { name: "Test data sheet" }).getAttribute("href")) ?? "";
  await expectNoAxeViolations(visitor);

  // DNM-06: every surface carries the label: page, caption, link preview and the pixels of the share card.
  const label = "SPECULATIVE CONCEPT — FICTIONAL";
  for (const url of ["/dreams-nightmares", publicUrl, "/dreams-nightmares/safeguards", "/dreams-nightmares/foundations"]) {
    await visitor.goto(url);
    await expect(visitor.getByRole("main")).toContainText(codeName);
    await expect(visitor.getByRole("region", { name: "Fiction notice" })).toContainText(label);
    for (const shown of await visitor.locator('main img[src*="/dreams-nightmares/images/"]').all()) {
      await expect(shown.locator("xpath=ancestor::*[self::figure or self::li][1]")).toContainText(`${label}. `);
    }
  }
  await visitor.goto(publicUrl);
  for (const name of ["og:description", "og:image:alt"]) {
    await expect(visitor.locator(`meta[property="${name}"]`)).toHaveAttribute("content", new RegExp(`^${label}`));
  }
  // The label and its frame are the only amber on the card, so amber pixels show that it was drawn.
  const amber = await visitor.evaluate(async (src) => {
    const picture = new Image();
    picture.src = src;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(picture, 0, 0);
    // Inside the frame, where only the words are.
    const { data } = context.getImageData(90, 70, 600, 45);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! > 200 && data[i + 1]! > 160 && data[i + 2]! < 160) count++;
    return count;
  }, `${publicUrl}/card`);
  expect(amber).toBeGreaterThan(1_000);

  // DNM-13: a newer copy of the data sheet lost the quote, so the concept is due for review.
  await third.goto("/studio/sources");
  const newer = third.getByTestId("add-source");
  await newer.getByLabel("Address of the page you read").fill(sheetUrl);
  await newer.getByLabel("Title of the page or document").fill("Test data sheet");
  await newer.getByLabel("Kind of source").selectOption("T2");
  await newer.getByLabel("I read the full page").check();
  await newer.getByLabel("Text of the source").fill("Test data sheet, second edition. Payload: 11 kg.");
  await newer.getByRole("button", { name: "Save source" }).click();
  await done(third, "added");
  await third.goto("/studio");
  await third.getByTestId("studio-concepts-queue").getByRole("link", { name: codeName }).click();
  await expect(third.getByRole("heading", { name: "Due for review" })).toBeVisible();
  const evidence = third.getByTestId("concept-evidence");
  await expect(evidence).toContainText("Quote: “Payload: 12 kg”");
  await expectNoAxeViolations(third);
  // Readers keep the page, with a note beside that one statement.
  const note = visitor.getByTestId("source-under-review");
  for (const url of [publicUrl, "/dreams-nightmares/foundations"]) {
    await expect(async () => {
      await visitor.goto(url);
      await expect(note).toHaveCount(1, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(visitor.getByRole("listitem").filter({ has: note })).toContainText("An arm that carries 12 kg.");
    await expectNoAxeViolations(visitor);
  }
  await evidence.getByLabel("Why the concept still holds").fill("The made-up arm does not depend on the exact number.");
  await evidence.getByRole("button", { name: "It still holds" }).click();
  await done(third, "settled");
  await expect(third.getByRole("heading", { name: "Published", exact: true })).toBeVisible();
  await expect(evidence).toContainText("does not depend on the exact number");
  await expect(async () => {
    await visitor.goto(publicUrl);
    await expect(note).toHaveCount(0, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  // Withdrawn, it is gone, and so is its image.
  await third.getByText("Take it off the site").click();
  await third.getByLabel("Why it is withdrawn").fill("The automated checks are done with it.");
  await third.getByRole("button", { name: "Withdraw concept" }).click();
  await done(third, "withdrawn");
  // Its address keeps a notice, still labelled as fiction and without the internal reason.
  await expect(async () => {
    await visitor.goto(publicUrl);
    await expect(visitor.getByRole("heading", { level: 1, name: `${codeName} has been withdrawn` })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expect(visitor.getByRole("region", { name: "Fiction notice" })).toContainText(label);
  await expect(visitor.getByTestId("concept-withdrawn")).not.toContainText("automated checks");
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expectNoAxeViolations(visitor);
  expect((await visitor.request.get(pictureUrl)).status()).toBe(404);
  for (const list of ["safeguards", "foundations"]) {
    await expect.poll(async () => (await (await visitor.request.get(`/dreams-nightmares/${list}`)).text()).includes(codeName), { timeout: 30_000 }).toBe(false);
  }
  await visitorContext.close();
  await thirdContext.close();
  await context.close();
});
