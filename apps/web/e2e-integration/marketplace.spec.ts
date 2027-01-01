import { createHash } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  expectNoAxeViolations,
  fillDob,
  freshTotp,
  signInWithEmailCode,
  uniqueEmail,
  verifyTotp,
  waitForEmailCooldown,
  waitForOtp,
} from "./helpers";

const API = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** The person's own access token, as a script of theirs could use it. */
async function tokenOf(page: Page): Promise<string> {
  const parts = (await page.context().cookies())
    .filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const value = parts.map((c) => c.value).join("");
  const json = value.startsWith("base64-") ? Buffer.from(value.slice(7), "base64url").toString() : decodeURIComponent(value);
  return (JSON.parse(json) as { access_token: string }).access_token;
}

/** Calls the image store directly, past the website. */
async function store(page: Page, method: "GET" | "POST" | "DELETE", path: string, body?: Buffer<ArrayBuffer>): Promise<Response> {
  const kind = method === "GET" ? "object/authenticated" : "object";
  return fetch(`${API}/storage/v1/${kind}/marketplace-media/${path}`, {
    method,
    headers: { apikey: KEY, authorization: `Bearer ${await tokenOf(page)}`, ...(body ? { "content-type": "image/png" } : {}) },
    ...(body ? { body } : {}),
  });
}

/** Calls a database function directly, past the website. */
async function callAs(page: Page, name: string, body: unknown): Promise<Response> {
  return fetch(`${API}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: KEY, authorization: `Bearer ${await tokenOf(page)}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** One pixel, with a made-up position hidden in a text block before the end. */
function pixelWithPosition(): Buffer<ArrayBuffer> {
  const pixel = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  const text = Buffer.from("Location\0MADE-UP-PLACE");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(text.length);
  const end = pixel.length - 12;
  return Buffer.concat([pixel.subarray(0, end), length, Buffer.from("tEXt"), text, Buffer.alloc(4), pixel.subarray(end)]);
}

/*
 * Companies and their solutions (ADR-018, ADR-019, ADR-021, ADR-022, ADR-023, ADR-024): closed until an admin opens the preview; set up by invitation; what
 * members may do; another company sees only what is published. The Studio spec expects the marketplace to be off,
 * so this one always switches it off again.
 */
async function setMode(admin: Page, label: RegExp, reason: string): Promise<void> {
  await admin.goto("/studio/admin/marketplace");
  await admin.getByRole("radio", { name: label }).check();
  if (label.source.includes("Preview")) {
    // Made-up answers: this is a throw-away database.
    await admin.getByRole("radio", { name: /^Pilot companies/ }).check();
    for (const box of await admin.getByTestId("assessments").getByRole("checkbox").all()) await box.check();
    await admin.getByLabel("Who decided, when, and where the documents are").fill("Integration test, nothing was assessed");
  }
  await admin.getByLabel("Reason for the change").fill(reason);
  await admin.getByRole("button", { name: "Change the setting" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Yes, change it" }).click();
  await expect(admin).toHaveURL(/done=mode/);
  await expect(admin.getByTestId("marketplace-current")).toHaveText(label);
}

async function signUp(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(new Date().getFullYear() - 30));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("6-digit code").fill(await waitForOtp(email, since));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  return page;
}

async function inviteFounder(admin: Page, email: string): Promise<void> {
  await admin.goto("/studio/admin/marketplace");
  await admin.getByLabel("Email address").fill(email);
  await admin.getByRole("button", { name: "Invite this address" }).click();
  await expect(admin).toHaveURL(/done=invited/);
  await expect(admin.getByTestId("company-invites")).toContainText(email);
}

async function setUpCompany(page: Page, name: string): Promise<string> {
  await page.goto("/workspace");
  await page.getByLabel("Company name").fill(name);
  await page.getByLabel("Country").selectOption("GB");
  await page.getByRole("button", { name: "Set up the company" }).click();
  await expect(page).toHaveURL(/\/workspace\/[0-9a-f-]{36}\?done=created$/);
  return new URL(page.url()).pathname;
}

async function expectClosed(page: Page, path: string): Promise<void> {
  const response = await page.goto(path);
  expect(response?.status()).toBe(404);
}

test("companies: closed, then by invitation, with roles that hold and nothing shared between companies", async ({
  browser,
}) => {
  test.setTimeout(900_000);
  const stamp = Date.now().toString(36);
  const [ownerEmail, memberEmail, rivalEmail] = [uniqueEmail("owner"), uniqueEmail("member"), uniqueEmail("rival")];
  const owner = await signUp(browser, ownerEmail);
  const member = await signUp(browser, memberEmail);
  const rival = await signUp(browser, rivalEmail);

  // ---- Off: the workspace does not exist, and the profile does not mention it
  await expectClosed(owner, "/workspace");
  await expectClosed(owner, "/solutions");
  await owner.goto("/profile");
  await expect(owner.getByTestId("profile-companies")).toHaveCount(0);

  const admin = await (await browser.newContext()).newPage();
  await waitForEmailCooldown(ACCOUNTS.admin);
  await signInWithEmailCode(admin, ACCOUNTS.admin, "/studio/admin/marketplace");
  await verifyTotp(admin, SEED_TOTP_SECRET);
  await expect(admin.getByRole("heading", { level: 1, name: "Marketplace" })).toBeVisible();

  try {
    await setMode(admin, /^Preview/, "Integration test: preview");
    await expectClosed(owner, "/workspace");
    await inviteFounder(admin, ownerEmail);
    await inviteFounder(admin, rivalEmail);
    await expectNoAxeViolations(admin);

    // ---- The invited person sets up a company and describes it
    await owner.goto("/workspace");
    await expectNoAxeViolations(owner);
    const name = `Example Robotics ${stamp}`;
    const path = await setUpCompany(owner, name);
    await owner.getByLabel("Website").fill("http://example.test");
    await owner.getByRole("button", { name: "Save the profile" }).click();
    await expect(owner.getByRole("alert", { name: "There is a problem" })).toContainText("https://");
    await owner.getByLabel("Website").fill("https://example.test");
    await owner.getByLabel("Summary").fill("Arms for small workshops.");
    await owner.getByRole("button", { name: "Save the profile" }).click();
    await expect(owner).toHaveURL(/done=saved$/);
    await expect(owner.getByLabel("Summary")).toHaveValue("Arms for small workshops.");
    await expectNoAxeViolations(owner);

    // ---- They invite a contributor, who reads and cannot change anything
    await owner.goto(`${path}/members`);
    await expect(owner.getByTestId("owner-mfa")).toBeVisible();
    await owner.getByLabel("Email address").fill(memberEmail);
    await owner.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(owner).toHaveURL(/done=invited$/);
    await expect(owner.getByTestId("sent-invites")).toContainText(memberEmail);
    await expectNoAxeViolations(owner);

    await member.goto("/profile");
    await member.getByTestId("profile-companies").getByRole("link").click();
    await expect(member.getByTestId("my-invites")).toContainText(name);
    await expectNoAxeViolations(member);
    await member.getByRole("button", { name: "Accept" }).click();
    await expect(member).toHaveURL(/done=joined$/);
    await expect(member.getByTestId("company-profile-text")).toContainText("Arms for small workshops.");
    await expect(member.getByTestId("company-profile-text")).toContainText("Not provided");
    await expect(member.getByRole("button", { name: "Save the profile" })).toHaveCount(0);
    await expectNoAxeViolations(member);
    await member.goto(`${path}/members`);
    await expect(member.getByTestId("members")).toContainText(ownerEmail);
    await expect(member.getByTestId("invite-member")).toHaveCount(0);
    await expect(member.getByTestId("company-history")).toHaveCount(0);

    // ---- Another company's owner cannot open it
    const rivalPath = await setUpCompany(rival, `Rival Robotics ${stamp}`);
    expect(rivalPath).not.toBe(path);
    await expectClosed(rival, path);
    await expectClosed(rival, `${path}/members`);

    // ---- The contributor writes a solution; what is missing stays visible
    await member.goto(`${path}/solutions`);
    await expectNoAxeViolations(member);
    await member.getByLabel("Name of the solution").fill("Bench Arm");
    await member.getByRole("button", { name: "Add it" }).click();
    await expect(member).toHaveURL(/\/solutions\/[0-9a-f-]{36}\?done=created$/);
    const solution = new URL(member.url()).pathname;
    const gaps = member.getByTestId("solution-gaps");
    await expect(gaps).toContainText("the problem it solves");
    await expect(member.getByTestId("delete-solution")).toHaveCount(0);
    await member.getByLabel("Demonstration video").fill("http://example.test/video");
    await member.getByRole("button", { name: "Save the details" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("https://");
    await member.getByLabel("Demonstration video").fill("https://example.test/video");
    await member.getByLabel("The problem", { exact: true }).fill("Small parts are sorted by hand.");
    await member.getByLabel("Development stage").selectOption("prototype");
    await member.getByLabel("Manufacturing", { exact: true }).check();
    await member.getByRole("button", { name: "Save the details" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await expect(gaps).not.toContainText("the problem it solves");
    await expect(gaps).toContainText("a summary");
    await expect(member.getByLabel("Manufacturing", { exact: true })).toBeChecked();
    await expectNoAxeViolations(member);

    await member.goto(`${solution}/capabilities`);
    await member.getByLabel("Autonomy: your answer").selectOption("stated");
    await member.getByRole("button", { name: "Save the capabilities" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Describe what it can do");
    await member.getByLabel("Autonomy: description").fill("Sorts alone. A person refills it.");
    await member.getByLabel("Use of AI: your answer").selectOption("not_disclosed");
    await member.getByRole("button", { name: "Save the capabilities" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await expectNoAxeViolations(member);

    await member.goto(`${solution}/specifications`);
    const saveRows = async () => {
      const revision = member.getByTestId("solution-specifications").locator("input[name=revision]");
      const before = await revision.inputValue();
      await member.getByRole("button", { name: "Save the specifications" }).click();
      await expect(revision).not.toHaveValue(before);
    };
    for (const [n, measure, value, basis] of [[1, "reach", "900", "measured"], [2, "payload", "2.5", "target"]] as const) {
      await member.getByLabel(`Measure ${n}`, { exact: true }).selectOption(measure);
      await member.getByLabel(`Value ${n}`, { exact: true }).fill(value);
      await member.getByLabel(`How ${n} is known`).selectOption(basis);
    }
    await saveRows();
    // Clearing the first row moves the second up, on the screen as in the database.
    await member.getByLabel("Measure 1", { exact: true }).selectOption("");
    await member.getByLabel("Value 1", { exact: true }).fill("");
    await member.getByLabel("How 1 is known").selectOption("");
    await saveRows();
    await expect(member.getByLabel("Measure 1", { exact: true })).toHaveValue("payload");
    await expect(member.getByLabel("Value 1", { exact: true })).toHaveValue("2.5");
    await expect(member.getByLabel("How 1 is known")).toHaveValue("target");
    await expect(member.getByLabel("Value 2", { exact: true })).toHaveValue("");
    await saveRows();
    await expectNoAxeViolations(member);

    // ---- An image: described, allowed to be published, and without the place it was taken
    await member.goto(`${solution}/images`);
    await member.getByRole("button", { name: "Add the image" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Confirm that you may publish");
    await member.getByLabel("Image file").setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(11 * 1024 * 1024) });
    await member.getByRole("button", { name: "Add the image" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("over 5 MB");
    await member.getByLabel("Image file").setInputFiles({ name: "arm.png", mimeType: "image/png", buffer: pixelWithPosition() });
    await member.getByLabel("Describe the image").fill("One pixel, for the checks.");
    await member.getByLabel(/^We may publish this image/).check();
    await member.getByRole("button", { name: "Add the image" }).click();
    await expect(member).toHaveURL(/done=added$/);
    const picture = member.getByRole("img", { name: "One pixel, for the checks." });
    await expect.poll(() => picture.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(1);
    await expectNoAxeViolations(member);
    // The next file needs its own description and permission.
    await expect(member.getByLabel("Describe the image")).toHaveValue("");
    await expect(member.getByLabel(/^We may publish this image/)).not.toBeChecked();
    const file = /marketplace-media\/([^?]+)/.exec((await picture.getAttribute("src")) ?? "")?.[1] ?? "";
    expect(file).toMatch(/^[0-9a-f-]{36}\/[0-9a-f]{64}\.png$/);
    const kept = await store(member, "GET", file);
    expect(kept.ok).toBe(true);
    expect(Buffer.from(await kept.arrayBuffer()).toString("latin1")).not.toContain("MADE-UP-PLACE");

    await member.goto(`${solution}/preview`);
    const view = member.getByTestId("solution-view");
    await expect(view).toContainText("2.5 kg");
    await expect(view).toContainText("Target, not measured");
    await expect(view).not.toContainText("900");
    await expect(view).toContainText("Not disclosed");
    await expect(view).toContainText("Not provided");
    await expectNoAxeViolations(member);

    // ---- The other company cannot open it, or reach the store past the website
    for (const p of [`${path}/solutions`, solution, `${solution}/images`, `${solution}/preview`]) await expectClosed(rival, p);
    await expectClosed(rival, `${rivalPath}/solutions/${solution.split("/").pop()}`);
    expect((await store(rival, "GET", file)).ok).toBe(false);
    const other = file.replace(/[0-9a-f]{64}/, "0".repeat(64));
    expect((await store(rival, "POST", other, pixelWithPosition())).ok).toBe(false);
    await store(rival, "DELETE", file);
    // Nor can a staff admin, while a solution uses the file.
    expect((await store(admin, "GET", file)).ok).toBe(false);
    // Nor can a member delete a file that a solution still uses.
    await store(member, "DELETE", file);
    expect((await store(member, "GET", file)).ok).toBe(true);

    // ---- Roles need the authenticator app
    await owner.goto(`${path}/members`);
    await expect(owner.getByRole("button", { name: "Change role" })).toHaveCount(0);
    await owner.getByTestId("owner-mfa").getByRole("link").click();
    await expectNoAxeViolations(owner);
    await owner.getByRole("button", { name: "Set up an authenticator app" }).click();
    const secret = ((await owner.getByTestId("totp-secret").textContent()) ?? "").replace(/\s+/g, "");
    await owner.getByLabel("6-digit code from your authenticator app").fill(await freshTotp(secret));
    await owner.getByRole("button", { name: "Confirm and continue" }).click();
    await expect(owner).toHaveURL(new RegExp(`${path}/members$`));
    await owner.getByLabel(`Role of ${memberEmail}`).selectOption("admin");
    await owner.getByRole("button", { name: "Change role" }).click();
    await owner.getByRole("dialog").getByRole("button", { name: "Yes, change it" }).click();
    await expect(owner).toHaveURL(/done=role$/);
    await expect(owner.getByTestId("company-history")).toContainText("from a contributor to an admin");
    await expectNoAxeViolations(owner);

    // ---- The new admin edits; the owner's older form does not overwrite it
    await owner.goto(path);
    await member.goto(path);
    await member.getByLabel("Summary").fill("Arms for workshops of any size.");
    await member.getByRole("button", { name: "Save the profile" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await owner.getByLabel("Summary").fill("An older text.");
    await owner.getByRole("button", { name: "Save the profile" }).click();
    await expect(owner.getByRole("alert", { name: "There is a problem" })).toContainText("This was changed after you opened it");

    // ---- Submitting: what is missing is said, for the company as well
    await member.goto(`${solution}/publish`);
    await expect(member.getByTestId("listing-state")).toContainText("Nothing is published");
    await expect(member.getByTestId("company-gaps")).toContainText("the legal name");
    await expect(member.getByTestId("submit-solution")).toHaveCount(0);
    await expectNoAxeViolations(member);
    await member.goto(path);
    await member.getByLabel("Legal name").fill(`${name} Limited`);
    await member.getByRole("button", { name: "Save the profile" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await member.goto(solution);
    await member.getByLabel("Summary").fill("Sorts small parts.");
    await member.getByLabel("Description", { exact: true }).fill("An arm with a tray.");
    await member.getByLabel("How the solution works").fill("It picks parts up one by one.");
    await member.getByLabel("Known limitations").fill("Dry parts only.");
    await member.getByLabel("Picking orders", { exact: true }).check();
    await member.getByLabel("Robot arm", { exact: true }).check();
    await member.getByRole("button", { name: "Save the details" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await member.goto(`${solution}/capabilities`);
    for (const answer of await member.getByLabel(/: your answer$/).all())
      if ((await answer.inputValue()) === "") await answer.selectOption("not_disclosed");
    await member.getByRole("button", { name: "Save the capabilities" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await expect(gaps).toContainText("Nothing required is missing");

    const submit = async (page: Page) => {
      await page.goto(`${solution}/publish`);
      await expect(page.getByTestId("submit-copy")).toContainText("Dry parts only.");
      await page.getByLabel(/^What we say here is true/).check();
      await page.getByRole("button", { name: "Submit it to be checked" }).click();
      await expect(page).toHaveURL(/done=submitted$/);
    };
    await member.goto(`${solution}/publish`);
    await member.getByRole("button", { name: "Submit it to be checked" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Confirm the statement");
    await expectNoAxeViolations(member);
    await submit(member);
    await expect(member.getByTestId("listing-state")).toContainText("Version 1 is waiting to be checked");
    await expectNoAxeViolations(member);

    // ---- The draft moves on; the copy does not
    await member.goto(solution);
    await member.getByLabel("Summary").fill("A line nobody outside may see.");
    await member.getByRole("button", { name: "Save the details" }).click();
    await expect(member).toHaveURL(/done=saved$/);

    // ---- A moderator: refused without the right, then checks the copy
    const moderator = await (await browser.newContext()).newPage();
    await waitForEmailCooldown(ACCOUNTS.secondSeniorEditor);
    await signInWithEmailCode(moderator, ACCOUNTS.secondSeniorEditor, "/studio/marketplace");
    await verifyTotp(moderator, SEED_TOTP_SECRET);
    await expect(moderator.getByTestId("moderation-closed")).toBeVisible();
    await admin.goto("/studio/admin/roles");
    await admin.getByLabel("Email address of an existing account").fill(ACCOUNTS.secondSeniorEditor);
    await admin.getByLabel("Role", { exact: true }).selectOption("senior_editor");
    await admin.getByLabel("Marketplace moderation").check();
    await admin.getByRole("button", { name: "Grant role" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Yes, change role" }).click();
    await expect(admin).toHaveURL(/\/studio\/admin\/roles\?/);
    await moderator.goto("/studio");
    await moderator.getByTestId("studio-listings").getByRole("link").click();
    await expect(moderator.getByTestId("listings-waiting")).toContainText(name);
    await expectNoAxeViolations(moderator);
    const openWaiting = async () => {
      await moderator.goto("/studio/marketplace");
      await moderator.getByTestId("listings-waiting").getByRole("listitem").filter({ hasText: name }).getByRole("link").click();
      await expect(moderator.getByTestId("solution-view")).toBeVisible();
    };
    await openWaiting();
    await expect(moderator.getByTestId("solution-view")).toContainText("Sorts small parts.");
    await expect(moderator.getByTestId("solution-view")).not.toContainText("nobody outside");
    await expect(moderator.getByTestId("publish-blocked")).toContainText("Check the company first");
    await expect(moderator.getByTestId("company-check")).toContainText(`${name} Limited`);
    await expectNoAxeViolations(moderator);
    const shown = moderator.getByRole("img", { name: "One pixel, for the checks." });
    await expect.poll(() => shown.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(1);

    // ---- They ask for changes; the company reads why and submits again
    await moderator.getByRole("button", { name: "Ask for changes" }).click();
    await expect(moderator.getByRole("alert", { name: "There is a problem" })).toContainText("Choose at least one reason");
    await moderator.getByLabel("A buyer cannot tell what it does").check();
    await moderator.getByLabel("Message to the company").fill("Say which parts it can pick up.");
    await moderator.getByRole("button", { name: "Ask for changes" }).click();
    await expect(moderator).toHaveURL(/done=changes$/);
    await member.goto(`${solution}/publish`);
    await expect(member.getByTestId("listing-answer")).toContainText("Say which parts it can pick up.");
    await expectNoAxeViolations(member);

    // ---- The company objects; the moderator who decided cannot answer, and another one does
    await member.getByText("Object to this decision").click();
    await member.getByRole("button", { name: "Send the objection" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Say why you disagree");
    await expectNoAxeViolations(member);
    await member.getByLabel("Why you disagree").fill(`The summary says small parts, ${stamp}.`);
    await member.getByRole("button", { name: "Send the objection" }).click();
    await expect(member).toHaveURL(/done=objected$/);
    await expect(member.getByTestId("objection-state")).toContainText("waiting for our answer");
    await expect(member.getByTestId("objection")).toHaveCount(0);
    await expectNoAxeViolations(member);
    await moderator.goto("/studio/marketplace");
    await expect(moderator.getByTestId("objections").getByRole("listitem").filter({ hasText: stamp })).toContainText(
      "somebody else has to answer",
    );
    await admin.goto("/studio/admin/roles");
    await admin.getByLabel("Email address of an existing account").fill(ACCOUNTS.seniorEditor);
    await admin.getByLabel("Role", { exact: true }).selectOption("senior_editor");
    // What the seed gives them stays: other tests need it.
    for (const right of ["Policy review", "Creation approval", "Asset review", "Marketplace moderation"])
      await admin.getByRole("checkbox", { name: right }).check();
    await admin.getByRole("button", { name: "Grant role" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Yes, change role" }).click();
    await expect(admin).toHaveURL(/\/studio\/admin\/roles\?/);
    const second = await (await browser.newContext()).newPage();
    await waitForEmailCooldown(ACCOUNTS.seniorEditor);
    await signInWithEmailCode(second, ACCOUNTS.seniorEditor, "/studio/marketplace");
    await verifyTotp(second, SEED_TOTP_SECRET);
    const objection = second.getByTestId("objections").getByRole("listitem").filter({ hasText: `The summary says small parts, ${stamp}.` });
    await expect(objection).toContainText("Say which parts it can pick up.");
    await expect(objection).not.toContainText(memberEmail);
    await objection.getByRole("link", { name: /^Read version 1/ }).click();
    await expect(second.getByTestId("objection-decision")).toContainText("Say which parts it can pick up.");
    await expect(second.getByTestId("publish-listing")).toHaveCount(0);
    await expectNoAxeViolations(second);
    await second.goto("/studio/marketplace");
    await objection.getByRole("button", { name: "Save the answer" }).click();
    await expect(objection.getByRole("alert", { name: "There is a problem" })).toContainText("Say whether you agree");
    await expectNoAxeViolations(second);
    await objection.getByLabel("No, the decision stays").check();
    await objection.getByLabel("Answer to the company").fill("The summary does not say how heavy they can be.");
    await objection.getByRole("button", { name: "Save the answer" }).click();
    await expect(second).toHaveURL(/done=objection$/);
    await expect(objection).toHaveCount(0);
    await member.goto(`${solution}/publish`);
    await expect(member.getByTestId("listing-answer")).toContainText("The summary does not say how heavy they can be.");
    await expectNoAxeViolations(member);
    await member.goto(solution);
    await member.getByLabel("Summary").fill("Sorts dry parts under 2 kg.");
    await member.getByRole("button", { name: "Save the details" }).click();
    await expect(member).toHaveURL(/done=saved$/);

    // ---- A member puts a file with a position in the store, past the website
    const sent = pixelWithPosition();
    const hidden = `${path.split("/").pop()}/${createHash("sha256").update(sent).digest("hex")}.png`;
    expect((await store(member, "POST", hidden, sent)).ok).toBe(true);
    const added = await callAs(member, "add_solution_image", {
      p_solution_id: solution.split("/").pop(),
      p_path: hidden,
      p_alt_text: "The same pixel, with a position in it.",
      p_rights_confirmed: true,
    });
    expect(added.ok).toBe(true);
    await submit(member);

    // ---- The company is found in a register; the listing is not published with that image
    await openWaiting();
    await moderator.getByLabel("Register where you found it").fill("Made-up register");
    await moderator.getByRole("button", { name: "Save the check" }).click();
    await expect(moderator).toHaveURL(/done=company$/);
    await expect(moderator.getByTestId("check-state")).toContainText("Made-up register");
    const publish = async () => {
      await moderator.getByTestId("publish-listing").getByRole("button", { name: "Publish it", exact: true }).click();
      await moderator.getByRole("dialog").getByRole("button", { name: "Yes, publish it" }).click();
    };
    await publish();
    await expect(moderator.getByRole("alert", { name: "There is a problem" })).toContainText("Image 2 was not added through the website");
    await moderator.getByLabel("An image does not show the product").check();
    await moderator.getByLabel("Message to the company").fill("Remove image 2 and add it again on the page Images.");
    await moderator.getByRole("button", { name: "Ask for changes" }).click();
    await expect(moderator).toHaveURL(/done=changes$/);
    await member.goto(`${solution}/images`);
    await member.getByRole("button", { name: "Remove image 2" }).click();
    await member.getByRole("dialog").getByRole("button", { name: /^Yes/ }).click();
    await expect(member).toHaveURL(/done=removed$/);
    await submit(member);
    await openWaiting();
    await publish();
    await expect(moderator).toHaveURL(/done=published$/);
    await expect(moderator.getByTestId("listings-published")).toContainText(name);

    // ---- Another company reads it: whose statement it is, and what it does not say
    await rival.goto("/solutions");
    await expect(rival.getByTestId("preview-notice")).toBeVisible();
    await expectNoAxeViolations(rival);
    await rival.getByTestId("listings").getByRole("listitem").filter({ hasText: name }).getByRole("link").click();
    await expect(rival).toHaveURL(/\/solutions\/example-robotics-/);
    const listing = new URL(rival.url()).pathname;
    await expect(rival.getByTestId("listing-status")).toContainText("stated by the company");
    await expect(rival.getByTestId("listing-status")).toContainText("Made-up register");
    await expect(rival.getByTestId("solution-view")).toContainText("Sorts dry parts under 2 kg.");
    await expect(rival.getByTestId("listing-not-asked")).toContainText("Cybersecurity");
    await expect(rival.getByTestId("listing-company")).not.toContainText("Limited");
    await expectNoAxeViolations(rival);
    expect((await store(rival, "GET", file)).ok).toBe(true);
    await expectClosed(rival, `${solution}/publish`);
    await expectClosed(rival, "/solutions/nothing-at-this-address");
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(listing);
    await expect(visitor).toHaveURL(/\/auth\/sign-in/);

    // ---- The other company reports it; a moderator answers; the company is not told
    await rival.goto(listing);
    await rival.getByRole("link", { name: "Report this listing" }).click();
    await expect(rival).toHaveURL(/\/report$/);
    await rival.getByRole("button", { name: "Send the report" }).click();
    await expect(rival.getByRole("alert", { name: "There is a problem" })).toContainText("Choose what is wrong");
    await expectNoAxeViolations(rival);
    await rival.getByLabel("What is wrong").selectOption("misleading");
    await rival.getByLabel("Describe the problem").fill(`The weight is wrong, ${stamp}.`);
    await rival.getByRole("button", { name: "Send the report" }).click();
    await expect(rival.getByTestId("report-sent")).toBeVisible();
    await expect(rival.getByTestId("my-reports")).toContainText("Waiting for our answer");
    await expectNoAxeViolations(rival);
    await moderator.goto("/studio/marketplace");
    const report = moderator.getByTestId("reports").getByRole("listitem").filter({ hasText: stamp });
    await expect(report).toContainText(`The weight is wrong, ${stamp}.`);
    await expect(report).not.toContainText(rivalEmail);
    await expectNoAxeViolations(moderator);
    await report.getByRole("button", { name: "Save the answer" }).click();
    await expect(report.getByRole("alert", { name: "There is a problem" })).toContainText("Say whether you acted on it");
    await report.getByLabel("Nothing had to change").check();
    await report.getByLabel("Answer to the person who reported").fill("The listing says under 2 kg, which is correct.");
    await report.getByRole("button", { name: "Save the answer" }).click();
    await expect(moderator).toHaveURL(/done=answered$/);
    await rival.goto("/solutions");
    await expect(rival.getByTestId("my-reports")).toContainText("The listing says under 2 kg, which is correct.");
    await expectNoAxeViolations(rival);
    await owner.goto(`${path}/members`);
    await expect(owner.getByTestId("company-history")).not.toContainText(/report/i);

    // ---- A member reports something inside the company
    await member.goto(`${path}/report`);
    await expectNoAxeViolations(member);
    await member.getByLabel("What is wrong").selectOption("personal_data");
    await member.getByLabel("Describe the problem").fill("Somebody is in the second picture of a draft.");
    await member.getByRole("button", { name: "Send the report" }).click();
    await expect(member.getByTestId("report-sent")).toBeVisible();
    await expectClosed(rival, `${path}/report`);

    // ---- An admin suspends the company: closed at once for members and readers, and back again
    await admin.goto("/studio/admin/marketplace");
    await expect(admin.getByTestId("open-reports")).toContainText(/Open reports: [1-9]/);
    const row = admin.getByTestId("admin-companies").getByRole("listitem").filter({ hasText: name });
    await row.getByText("Suspend this company").click();
    await row.getByLabel(`Message to ${name}`).fill("Please write to us about your listing.");
    await expectNoAxeViolations(admin);
    await row.getByRole("button", { name: `Suspend ${name}` }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Yes, suspend it" }).click();
    await expect(admin).toHaveURL(/done=suspended$/);
    await expectClosed(owner, path);
    await owner.goto("/workspace");
    await expect(owner.getByTestId("suspension-note")).toContainText("Please write to us about your listing.");
    await expectNoAxeViolations(owner);
    await owner.getByText("Object to this decision").click();
    await owner.getByLabel("Why you disagree").fill("You did not say what is wrong with it.");
    await owner.getByRole("button", { name: "Send the objection" }).click();
    await expect(owner.getByTestId("workspace-done")).toBeVisible();
    await expect(owner.getByTestId("objection-state")).toContainText("waiting for our answer");
    await expectNoAxeViolations(owner);
    await rival.goto(listing);
    await expect(rival.getByTestId("listing-withdrawn")).toBeVisible();
    expect((await store(rival, "GET", file)).ok).toBe(false);
    expect((await store(member, "GET", file)).ok).toBe(false);
    await admin.goto("/studio/admin/marketplace");
    await expect(admin.getByTestId("objections").getByRole("listitem").filter({ hasText: name })).toContainText(
      "somebody else has to answer",
    );
    await expectNoAxeViolations(admin);
    await row.getByRole("button", { name: `Restore ${name}` }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Yes, restore it" }).click();
    await expect(admin).toHaveURL(/done=restored$/);
    await owner.goto("/workspace");
    await expect(owner.getByTestId("objection-state")).toContainText("We have restored the company.");
    await expectNoAxeViolations(owner);
    await rival.goto(listing);
    await expect(rival.getByTestId("solution-view")).toBeVisible();

    // ---- Published, it cannot be deleted; withdrawn, its address says so and its image closes
    await owner.goto(solution);
    await expect(owner.getByTestId("delete-solution")).toHaveCount(0);
    await owner.goto(`${solution}/publish`);
    await expect(owner.getByTestId("listing-state")).toContainText("Version 3 is published");
    await owner.getByTestId("withdraw-listing").getByRole("button", { name: "Withdraw the listing", exact: true }).click();
    await owner.getByRole("dialog").getByRole("button", { name: "Yes, withdraw it" }).click();
    await expect(owner).toHaveURL(/done=withdrawn$/);
    await expectNoAxeViolations(owner);
    await rival.goto(listing);
    await expect(rival.getByTestId("listing-withdrawn")).toBeVisible();
    await expectNoAxeViolations(rival);
    expect((await store(rival, "GET", file)).ok).toBe(false);

    // ---- Switched off, the store closes as well
    await setMode(admin, /^Off/, "Integration test: the store closes");
    expect((await store(member, "GET", file)).ok).toBe(false);
    await setMode(admin, /^Preview/, "Integration test: preview again");
    expect((await store(member, "GET", file)).ok).toBe(true);

    // ---- An owner deletes the solution, and its file goes with it
    await owner.goto(solution);
    await owner.getByLabel("Type the name of the solution to confirm").fill("Bench Arm");
    await owner.getByTestId("delete-solution").getByRole("button", { name: "Delete the solution", exact: true }).click();
    await owner.getByRole("dialog").getByRole("button", { name: "Yes, delete it" }).click();
    await expect(owner).toHaveURL(/\/solutions\?done=deleted$/);
    await expectNoAxeViolations(owner);
    expect((await store(owner, "GET", file)).ok).toBe(false);

    // ---- Leaving, the warning before deleting an account, and deleting the company
    await member.goto(`${path}/members`);
    await member.getByRole("button", { name: "Leave the company" }).click();
    await member.getByRole("dialog").getByRole("button", { name: "Yes, leave" }).click();
    await expect(member.getByTestId("profile-done")).toHaveText("You have left the company.");
    await expectClosed(member, path);
    await owner.goto("/profile");
    await expect(owner.getByTestId("only-owner-warning")).toContainText(name);
    await expectNoAxeViolations(owner);
    await owner.goto(`${path}/members`);
    await owner.getByLabel("Type the company name to confirm").fill(name);
    await owner.getByTestId("delete-company").getByRole("button", { name: "Delete the company", exact: true }).click();
    await owner.getByRole("dialog").getByRole("button", { name: "Yes, delete it" }).click();
    await expect(owner.getByTestId("profile-done")).toHaveText("The company is deleted.");
    await expectClosed(owner, path);
  } finally {
    await setMode(admin, /^Off/, "Integration test: off again");
  }
  await expectClosed(rival, "/workspace");
});
