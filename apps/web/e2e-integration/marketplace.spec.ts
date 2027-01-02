import { execFileSync } from "node:child_process";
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

/** Calls a file store directly, past the website. */
async function store(
  page: Page,
  method: "GET" | "POST" | "DELETE",
  path: string,
  body?: Buffer<ArrayBuffer>,
  bucket: "marketplace-media" | "marketplace-evidence" = "marketplace-media",
): Promise<Response> {
  const kind = method === "GET" ? "object/authenticated" : "object";
  const type = path.endsWith(".pdf") ? "application/pdf" : "image/png";
  return fetch(`${API}/storage/v1/${kind}/${bucket}/${path}`, {
    method,
    headers: { apikey: KEY, authorization: `Bearer ${await tokenOf(page)}`, ...(body ? { "content-type": type } : {}) },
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
 * Companies and their solutions (ADR-018, ADR-019, ADR-021, ADR-022, ADR-023, ADR-024, ADR-025): closed until an admin opens the preview; set up by invitation; what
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

/**
 * Opens the marketplace to everyone, or back to the preview. The site refuses that (ADR-029), so this
 * changes the setting in the local test database, with the password that every local stack has.
 */
function setOpen(open: boolean): void {
  expect(new URL(API).hostname).toBe("127.0.0.1");
  const sql = `update editorial.policy_parameters set value_json = '"${open ? "on" : "preview"}"' where key = 'marketplace_mode'`;
  execFileSync("psql", ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-c", sql], {
    env: { ...process.env, PGPASSWORD: "postgres" },
    stdio: "pipe",
  });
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
  await expectClosed(owner, "/solutions/compare");
  await expectClosed(owner, "/profile/enquiries");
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

    // ---- Standards and cybersecurity: stated by the company, and labelled so
    await member.goto(`${solution}/standards`);
    await member.getByRole("button", { name: "Add the statement" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Choose what you state about it");
    await expect(member.getByLabel("Standard, law or marking").locator("option", { hasText: "ISO 9001" })).toHaveCount(0);
    await member.getByLabel("Standard, law or marking").selectOption("iso_12100");
    await member.getByLabel("What you state").selectOption("third_party");
    await member.getByLabel("Edition, part or level").fill("2010");
    await member.getByLabel(/^Why it matters here/).fill("The arm moves beside people. All of it is covered.");
    await member.getByRole("button", { name: "Add the statement" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    const statement = member.getByTestId("statements").getByRole("listitem").filter({ hasText: "ISO 12100" }).first();
    await expect(statement.getByTestId("assurance-label")).toHaveText("Supplier-declared");
    await expect(gaps).toContainText("the product version");
    await expectNoAxeViolations(member);

    await member.goto(`${solution}/security`);
    await member.getByLabel("Secure start-up (secure boot): your answer").selectOption("implemented");
    await member.getByRole("button", { name: "Save the answers" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Say how it is done");
    await member.getByLabel("Secure start-up (secure boot): how it is done").fill("Only signed images start.");
    await member.getByRole("button", { name: "Save the answers" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await expectNoAxeViolations(member);

    // ---- Openness and terms are words in the draft; the numbers are for an admin
    await member.goto(`${solution}/openness`);
    await member.getByLabel("Software: your answer").selectOption("open");
    await member.getByLabel("Software: licence").fill("Apache-2.0");
    await member.getByLabel("Hardware design: your answer").selectOption("closed");
    await member.getByRole("button", { name: "Save the answers" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("say where the source is published");
    await expectNoAxeViolations(member);
    await member.getByLabel("Software: where the source is published").fill("https://code.example/bench-arm");
    await member.getByRole("button", { name: "Save the answers" }).click();
    await expect(member).toHaveURL(/done=saved$/);
    await member.goto(`${solution}/commercial`);
    await expect(member.getByTestId("numbers-read-only")).toContainText("An admin or owner");
    await expect(member.getByTestId("solution-offer-form")).toHaveCount(0);
    await member.getByLabel("Warranty", { exact: true }).fill("Two years on everything but the gripper pads.");
    await member.getByLabel("Worldwide", { exact: true }).check();
    await member.getByLabel("Asia", { exact: true }).check();
    await member.getByRole("button", { name: "Save the terms" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Worldwide");
    await member.getByLabel("Worldwide", { exact: true }).uncheck();
    await member.getByRole("button", { name: "Save the terms" }).click();
    await expect(member).toHaveURL(/done=terms$/);
    await expect(member.getByLabel("Asia", { exact: true })).toBeChecked();
    await expectNoAxeViolations(member);
    await expectClosed(rival, `${solution}/commercial`);

    // ---- A document: what it is by its content, and only for the company
    await member.goto(`${path}/evidence`);
    await member.getByRole("button", { name: "Add the document" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Say who issued it");
    await member.getByLabel("File", { exact: true }).setInputFiles({ name: "certificate.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ not a document") });
    await member.getByLabel("Kind of document").selectOption("certificate");
    await member.getByLabel("Title", { exact: true }).fill("Certificate of the arm");
    await member.getByLabel("Issued by").fill("Example Test House");
    await member.getByLabel("What it covers").fill("Bench Arm, version 2, all sizes.");
    await member.getByLabel("Issued on").fill("2026-01-10");
    await member.getByLabel(/^We may give you this document/).check();
    await member.getByRole("button", { name: "Add the document" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Choose a PDF, PNG or JPEG file");
    await expectNoAxeViolations(member);
    const certificate = Buffer.from(`%PDF-1.4\n% made up for the checks, ${stamp}\n%%EOF\n`);
    await member.getByLabel("File", { exact: true }).setInputFiles({ name: "certificate.pdf", mimeType: "application/pdf", buffer: certificate });
    await member.getByRole("button", { name: "Add the document" }).click();
    await expect(member).toHaveURL(/done=added$/);
    await expect(member.getByLabel("Title", { exact: true })).toHaveValue("");
    const proof = `${path.split("/").pop()}/${createHash("sha256").update(certificate).digest("hex")}.pdf`;
    const download = member.getByTestId("evidence-documents").getByRole("link", { name: /^Download Certificate of the arm/ });
    const link = (await download.getAttribute("href")) ?? "";
    const opened = await member.request.get(link);
    expect(opened.ok()).toBe(true);
    expect(opened.headers()["content-disposition"]).toContain("attachment");
    expect((await opened.body()).equals(certificate)).toBe(true);
    await expectNoAxeViolations(member);
    const evidenceStore = (page: Page, method: "GET" | "POST" | "DELETE", file: string, body?: Buffer<ArrayBuffer>) =>
      store(page, method, file, body, "marketplace-evidence");
    expect((await rival.request.get(link)).status()).toBe(404);
    await expectClosed(rival, `${path}/evidence`);
    await expectClosed(rival, `${solution}/standards`);
    await expectClosed(rival, `${solution}/security`);
    expect((await evidenceStore(rival, "GET", proof)).ok).toBe(false);
    expect((await evidenceStore(rival, "POST", proof.replace(/[0-9a-f]{64}/, "0".repeat(64)), certificate)).ok).toBe(false);
    expect((await evidenceStore(admin, "GET", proof)).ok).toBe(false);
    // Nobody can delete a file that a document uses, or put another in its place.
    await evidenceStore(rival, "DELETE", proof);
    await evidenceStore(member, "DELETE", proof);
    expect((await evidenceStore(member, "POST", proof, certificate)).ok).toBe(false);
    expect((await evidenceStore(member, "GET", proof)).ok).toBe(true);

    await member.goto(`${solution}/standards`);
    await member.getByText("Choose documents for ISO 12100").click();
    await member.getByLabel(/^Certificate of the arm, Example Test House/).check();
    await member.getByRole("button", { name: "Save the documents" }).click();
    await expect(member).toHaveURL(/done=documents$/);
    await expect(statement.getByTestId("assurance-label").first()).toHaveText("Document supplied");
    await expectNoAxeViolations(member);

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

    // ---- The new admin gives the numbers: each with its date, and a plan is not output
    await member.goto(`${solution}/commercial`);
    await member.getByLabel("Price", { exact: true }).selectOption("stated");
    await member.getByLabel("Indicative price, without tax").fill("12,500");
    await member.getByLabel("Smallest order", { exact: true }).selectOption("stated");
    await member.getByLabel("Smallest order in units").fill("1");
    await member.getByRole("button", { name: "Save price and delivery" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("Choose the currency");
    await expectNoAxeViolations(member);
    await member.getByLabel("How it is sold").selectOption("purchase");
    await member.getByLabel("Currency").selectOption("GBP");
    await member.getByRole("button", { name: "Save price and delivery" }).click();
    await expect(member).toHaveURL(/done=offer$/);
    await member.getByLabel("Possible now: your answer").selectOption("stated");
    await member.getByLabel("Possible now: units").fill("20");
    await member.getByLabel("Possible now: in which time").selectOption("month");
    await member.getByLabel("Planned: your answer").selectOption("stated");
    await member.getByLabel("Planned: units").fill("200");
    await member.getByLabel("Planned: in which time").selectOption("month");
    await member.getByLabel("Planned: from which day").fill("2020-01-01");
    await member.getByRole("button", { name: "Save production capacity" }).click();
    await expect(member.getByRole("alert", { name: "There is a problem" })).toContainText("after today");
    const planned = new Date(Date.now() + 200 * 86_400_000).toISOString().slice(0, 10);
    await member.getByLabel("Planned: from which day").fill(planned);
    await member.getByRole("button", { name: "Save production capacity" }).click();
    await expect(member).toHaveURL(/done=production$/);
    await expectNoAxeViolations(member);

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
    await member.getByLabel("Product version").fill("2");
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
    await admin.getByLabel("Supplier evidence review").check();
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
    for (const right of ["Policy review", "Creation approval", "Asset review", "Marketplace moderation", "Supplier evidence review"])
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
    await expect(rival.getByTestId("solution-offer")).toContainText("About GBP 12,500 for one unit, without tax");
    await expect(rival.getByTestId("solution-offer")).toContainText("not a promise of delivery");
    await expect(rival.getByTestId("solution-offer")).toContainText(String(new Date().getFullYear()));
    await expect(rival.getByTestId("solution-production")).toContainText("20 units a month");
    await expect(rival.getByTestId("solution-production")).toContainText("200 units a month, planned from");
    await expect(rival.getByTestId("solution-production")).toContainText("Not provided");
    await expect(rival.getByTestId("solution-terms")).toContainText("Two years on everything but the gripper pads.");
    await expect(rival.getByTestId("solution-openness")).toContainText("Apache-2.0");
    await expect(rival.getByTestId("solution-standards")).toContainText("product version 2");
    await expect(rival.getByTestId("solution-standards").getByTestId("assurance-label").first()).toHaveText("Document supplied");
    await expect(rival.getByTestId("solution-standards")).toContainText("Example Test House");
    await expect(rival.getByTestId("solution-security")).toContainText("Only signed images start.");
    await expect(rival.getByTestId("solution-security")).toContainText("Not provided");
    expect((await rival.request.get(link)).status()).toBe(404);
    await expect(rival.getByTestId("listing-company")).not.toContainText("Limited");
    await expectNoAxeViolations(rival);
    expect((await store(rival, "GET", file)).ok).toBe(true);
    await expectClosed(rival, `${solution}/publish`);
    await expectClosed(rival, "/solutions/nothing-at-this-address");
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(listing);
    await expect(visitor).toHaveURL(/\/auth\/sign-in/);

    // ---- A new price is public at once. A new text is not
    await member.goto(`${solution}/commercial`);
    await expect(member.getByTestId("numbers-notice")).toContainText("buyers see them at once");
    await member.getByLabel("Indicative price, without tax").fill("13000");
    await member.getByRole("button", { name: "Save price and delivery" }).click();
    await expect(member).toHaveURL(/done=offer$/);
    await member.getByLabel("Warranty", { exact: true }).fill("None.");
    await member.getByRole("button", { name: "Save the terms" }).click();
    await expect(member).toHaveURL(/done=terms$/);
    await rival.goto(listing);
    await expect(rival.getByTestId("solution-offer")).toContainText("About GBP 13,000");
    await expect(rival.getByTestId("solution-terms")).toContainText("Two years");

    // ---- A second listing, made past the website, to search for and to compare with
    const made = async (by: Page, call: string, body: Record<string, unknown>): Promise<unknown> => {
      const r = await callAs(by, call, body);
      const text = await r.text();
      expect(r.ok, `${call}: ${text}`).toBe(true);
      return text ? JSON.parse(text) : null;
    };
    const cartName = `Cart ${stamp}`;
    const cart = { p_solution_id: await made(member, "create_solution", { p_company_id: path.split("/").pop(), p_name: cartName }) };
    type Draft = { revision: number; options: { code: string; kind: string }[]; listing: { content_hash: string } };
    const draft = async () => (await made(member, "solution_workspace", cart)) as Draft;
    await made(member, "update_solution", {
      ...cart,
      p_revision: (await draft()).revision,
      p_fields: {
        name: cartName,
        summary: "Counts what is on the shelves.",
        description: "A small cart with a camera.",
        stage: "concept",
        problem: "People count by hand at night.",
        how_it_solves: "It drives between the shelves.",
        limitations: "Flat floors only.",
      },
      p_terms: ["logistics", "site_inspection", "mobile_robot"],
    });
    const fresh = await draft();
    await made(member, "update_solution_capabilities", {
      ...cart,
      p_revision: fresh.revision,
      p_answers: Object.fromEntries(fresh.options.filter((o) => o.kind === "capability").map((o) => [o.code, { answer: "not_disclosed" }])),
    });
    const photo = Buffer.concat([pixelWithPosition(), Buffer.from("cart")]);
    const photoPath = `${path.split("/").pop()}/${createHash("sha256").update(photo).digest("hex")}.png`;
    expect((await store(member, "POST", photoPath, photo)).ok).toBe(true);
    await made(member, "add_solution_image", { ...cart, p_path: photoPath, p_alt_text: "One pixel in place of a cart.", p_rights_confirmed: true });
    const hash = (await draft()).listing.content_hash;
    const version = await made(member, "submit_solution", { ...cart, p_content_hash: hash, p_confirmed: true });
    await made(moderator, "studio_decide_listing", { p_version_id: version, p_content_hash: hash, p_publish: true, p_reasons: [], p_note: null });

    // ---- A buyer starts with a problem, in their own words. What does not say is counted, not hidden
    await rival.goto("/solutions");
    await rival.getByTestId("problems").getByRole("link", { name: "Inspecting sites and equipment" }).click();
    await expect(rival.getByTestId("listings")).toContainText(cartName);
    await expect(rival.getByTestId("listings")).not.toContainText("Sorts dry parts");
    // The form shows what the link chose, and keeps it when a filter is added.
    await expect(rival.getByLabel("Kind of problem")).toHaveValue("site_inspection");
    await rival.getByLabel("Concept: an idea or design, nothing built yet").check();
    await rival.getByRole("button", { name: "Use the filters" }).click();
    await expect(rival).toHaveURL(/problem=site_inspection.*stage=concept/);
    await rival.getByRole("link", { name: "Clear the search" }).click();
    // Wait for the new page: what is typed into the old one is lost.
    await expect(rival).toHaveURL(/\/solutions$/);
    await expect(rival.getByLabel("Kind of problem")).toHaveValue("");
    await rival.getByLabel("What problem do you want to solve?").fill("stock counting in a warehouse");
    await rival.getByTestId("search-form").getByRole("button", { name: "Search", exact: true }).click();
    await expect(rival).toHaveURL(/q=stock/);
    await expect(rival.getByTestId("listings")).toContainText(cartName);
    await expect(rival.getByTestId("listings")).toContainText("Has 3 of your 3 words");
    await rival.goto("/solutions");
    await rival.getByTestId("filters").locator("summary").click();
    await rival.getByLabel("Starts at no more than, without tax").fill("20,000");
    await rival.getByRole("button", { name: "Use the filters" }).click();
    await expect(rival.getByTestId("ignored-filters")).toContainText("The price");
    await expectNoAxeViolations(rival);
    await rival.getByLabel("Currency").selectOption("GBP");
    await rival.getByLabel("How it is sold").selectOption("purchase");
    await rival.getByRole("button", { name: "Use the filters" }).click();
    await expect(rival.getByTestId("listings")).toContainText("About GBP 13,000");
    await expect(rival.getByTestId("listings")).not.toContainText(cartName);
    await rival.getByTestId("unstated").getByRole("link", { name: "Show them as well" }).click();
    const found = (text: string) => rival.getByTestId("listings").getByRole("listitem").filter({ hasText: text });
    await expect(found("Counts what is on the shelves.")).toContainText("Does not say, or cannot be compared");

    // ---- Side by side: nothing missing becomes a zero, and a concept is not for sale
    await found("Counts what is on the shelves.").getByRole("checkbox").check();
    await found("Sorts dry parts").getByRole("checkbox").check();
    await rival.getByRole("button", { name: "Compare the chosen ones" }).click();
    await expect(rival).toHaveURL(/\/solutions\/compare\?/);
    await expect(rival.getByTestId("compare-about")).toContainText("Concept: an idea or design");
    await expect(rival.getByTestId("compare-commercial").getByRole("row", { name: /^Indicative price/ })).toContainText("About GBP 13,000");
    await expect(rival.getByTestId("compare-commercial").getByRole("row", { name: /^Indicative price/ })).toContainText("Not provided");
    await expect(rival.getByTestId("compare-assurance").getByTestId("assurance-label").first()).toHaveText("Document supplied");
    await expectNoAxeViolations(rival);
    await made(member, "withdraw_solution", cart);
    await rival.reload();
    await expect(rival.getByTestId("compare-gone")).toBeVisible();
    await expect(rival.getByTestId("compare-few")).toContainText("Choose another one");
    await made(member, "delete_solution", { ...cart, p_name: cartName });
    await store(member, "DELETE", photoPath);

    // ---- Two reviewers look at the document; one alone does not make it independently assessed
    await rival.goto(listing);
    await rival.getByTestId("listing-status").getByRole("link", { name: "What the labels mean" }).click();
    await expect(rival.getByTestId("trust-limits")).toContainText("does not test, certify or approve");
    await expect(rival.getByTestId("trust-frameworks")).toContainText("ISO 12100");
    await expectNoAxeViolations(rival);
    const review = async (page: Page) => {
      await page.goto("/studio");
      await page.getByTestId("studio-evidence").getByRole("link").click();
      await expect(page).toHaveURL(/\/evidence$/);
      const item = page.getByRole("listitem").filter({ hasText: name }).filter({ hasText: "Certificate of the arm" });
      await expectNoAxeViolations(page);
      await item.getByRole("link").click();
      await expect(page.getByTestId("evidence-claim")).toContainText("All of it is covered.");
      await expect(page.getByTestId("evidence-document")).toContainText("10 January 2026");
      await page.getByLabel("Independently assessed", { exact: true }).check();
    };
    const assess = async (page: Page) => {
      for (const box of await page.getByTestId("review-evidence").getByRole("checkbox").all()) await box.check();
      await page.getByRole("button", { name: "Save the review" }).click();
    };
    await review(moderator);
    const file1 = await moderator.request.get(link);
    expect(file1.ok()).toBe(true);
    await moderator.getByRole("button", { name: "Save the review" }).click();
    await expect(moderator.getByRole("alert", { name: "There is a problem" })).toContainText("Confirm all six");
    await expectNoAxeViolations(moderator);
    await assess(moderator);
    await expect(moderator).toHaveURL(/done=second$/);
    await expectNoAxeViolations(moderator);
    await rival.goto(listing);
    const label = rival.getByTestId("solution-standards").getByTestId("assurance-label").first();
    await expect(label).toHaveText("Document verified");
    await review(second);
    await assess(second);
    await expect(second).toHaveURL(/done=reviewed$/);
    await rival.goto(listing);
    await expect(label).toHaveText("Independently assessed");
    await expect(rival.getByTestId("solution-standards")).toContainText("Issued 10 January 2026");
    await expectNoAxeViolations(rival);
    await member.goto(`${path}/evidence`);
    await expect(member.getByTestId("evidence-answers")).toContainText("Independently assessed: Certificate of the arm");
    await expectNoAxeViolations(member);

    // ---- The company withdraws the document: the published page says so at once, and the file is gone
    await member.getByRole("button", { name: "Withdraw Certificate of the arm" }).click();
    await member.getByRole("dialog").getByRole("button", { name: "Yes, withdraw it" }).click();
    await expect(member).toHaveURL(/done=withdrawn$/);
    await expectNoAxeViolations(member);
    await rival.goto(listing);
    await expect(label).toHaveText("Supplier-declared");
    await expect(rival.getByTestId("solution-standards").getByTestId("assurance-label").nth(1)).toHaveText("Withdrawn");
    expect((await evidenceStore(member, "GET", proof)).ok).toBe(false);
    expect((await moderator.request.get(link)).status()).toBe(404);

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

    // ---- A buyer writes to the company. Its owner reads it, replies elsewhere and says so
    await rival.goto(listing);
    await rival.getByRole("link", { name: /^Write to / }).click();
    await expect(rival).toHaveURL(/\/enquire$/);
    await rival.getByLabel("What problem do you want to solve?").fill(`We sort parts by hand at night, ${stamp}.`);
    await rival.getByLabel("Country where it will be used").selectOption("DE");
    await rival.getByLabel("How many you expect to need (optional)").fill("3");
    await rival.getByLabel("Budget up to (optional)").fill("25,000");
    await rival.getByLabel("Your name").fill("Sam Example");
    await rival.getByRole("button", { name: "Send the enquiry" }).click();
    const wrong = rival.getByRole("alert", { name: "There is a problem" });
    await expect(wrong).toContainText("Choose the currency of the budget");
    await expect(wrong).toContainText("Agree that the company gets this");
    await expectNoAxeViolations(rival);
    await rival.getByLabel("Currency of the budget").selectOption("EUR");
    await rival.getByRole("checkbox", { name: /^I agree that / }).check();
    await rival.getByRole("button", { name: "Send the enquiry" }).click();
    await expect(rival).toHaveURL(/\/profile\/enquiries\?done=sent$/);
    await expect(rival.getByTestId("my-enquiries")).toContainText("The company has not said that it replied");
    await rival.getByText("What you wrote", { exact: true }).click();
    await expect(rival.getByTestId("enquiry-facts")).toContainText("Up to EUR 25,000");
    await expect(rival.getByTestId("enquiry-facts")).toContainText("Not provided");
    await expectNoAxeViolations(rival);
    await expectClosed(rival, `${path}/enquiries`);
    await owner.goto("/workspace");
    await owner.getByRole("link", { name: "1 new enquiry" }).click();
    await expect(owner.getByTestId("enquiries")).toContainText("Germany");
    await expectNoAxeViolations(owner);
    await owner.getByTestId("enquiries").getByRole("link", { name: /^Sam Example about / }).click();
    await expect(owner.getByTestId("enquiry-address")).toHaveText(rivalEmail);
    await expect(owner.getByTestId("enquiry-facts")).toContainText(stamp);
    const received = new URL(owner.url()).pathname;
    await owner.getByLabel("State", { exact: true }).selectOption("replied");
    await owner.getByTestId("enquiry-state").getByRole("button", { name: "Save" }).click();
    await expect(owner.getByTestId("enquiry-done")).toBeVisible();
    await expectNoAxeViolations(owner);
    await expectClosed(rival, received);
    await rival.goto("/profile");
    await rival.getByTestId("profile-enquiries").getByRole("link").click();
    await expect(rival.getByTestId("my-enquiries")).toContainText("The company says that it has replied");

    // ---- Our staff read an enquiry only once the company reports it, and without the address
    await owner.getByText("If it is abusive, unlawful or unwanted advertising").click();
    await owner.getByTestId("report-enquiry").getByLabel("What is wrong").selectOption("other");
    await owner.getByTestId("report-enquiry").getByLabel("Describe the problem").fill(`Unwanted advertising, ${stamp}.`);
    await owner.getByRole("button", { name: "Send the report" }).click();
    await expect(owner.getByTestId("enquiries-done")).toBeVisible();
    await moderator.goto("/studio/marketplace");
    const advert = moderator.getByTestId("reports").getByRole("listitem").filter({ hasText: `Unwanted advertising, ${stamp}.` });
    await expect(advert).toContainText("An enquiry to ");
    await expect(advert).not.toContainText("We sort parts by hand");
    await advert.getByRole("link", { name: /^Read the enquiry/ }).click();
    await expect(moderator.getByTestId("enquiry-facts")).toContainText("We sort parts by hand");
    await expect(moderator.locator("main")).not.toContainText(rivalEmail);
    await expectNoAxeViolations(moderator);

    // ---- The buyer takes it back: gone for the company at once
    await rival.getByRole("button", { name: /^Take back the enquiry about / }).click();
    await rival.getByRole("dialog").getByRole("button", { name: "Yes, take it back" }).click();
    await expect(rival).toHaveURL(/done=taken-back$/);
    await expect(rival.getByText("You have sent none.")).toBeVisible();
    await expectNoAxeViolations(rival);
    await expectClosed(owner, received);
    await moderator.goto("/studio/marketplace");
    await advert.getByLabel("Nothing had to change").check();
    await advert.getByLabel("Answer to the person who reported").fill("It asks about your product, so we leave it.");
    await advert.getByRole("button", { name: "Save the answer" }).click();
    await expect(moderator).toHaveURL(/done=answered$/);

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
    // Before the restoring, which also renews the pages that are kept for everybody.
    setOpen(true);
    await row.getByRole("button", { name: `Restore ${name}` }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Yes, restore it" }).click();
    await expect(admin).toHaveURL(/done=restored$/);
    await owner.goto("/workspace");
    await expect(owner.getByTestId("objection-state")).toContainText("We have restored the company.");
    await expectNoAxeViolations(owner);
    await rival.goto(listing);
    await expect(rival.getByTestId("solution-view")).toBeVisible();

    // ---- Open to everyone: a visitor without an account finds and reads it, and search engines may too
    const anyone = await (await browser.newContext()).newPage();
    await expect(async () => {
      await anyone.goto("/");
      await expect(anyone.getByTestId("marketplace-home")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    await expect(anyone.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Industries" })).toBeVisible();
    await expect(anyone.getByRole("navigation", { name: "More on this site" }).getByRole("link", { name: "Readiness Academy" })).toBeVisible();
    await expectNoAxeViolations(anyone);
    await anyone.getByRole("button", { name: "Find a solution" }).click();
    await expect(anyone).toHaveURL(/\/solutions\?q=$/);
    await expect(anyone.getByTestId("preview-notice")).toHaveCount(0);
    await expect(anyone.getByTestId("listings")).toContainText(name);
    await expectNoAxeViolations(anyone);
    await anyone.goto("/solutions/industries");
    await expectNoAxeViolations(anyone);
    await anyone.getByTestId("industries").getByRole("link").first().click();
    await expect(anyone).toHaveURL(/\/solutions\/industries\/[a-z_]+$/);
    await expectNoAxeViolations(anyone);
    await anyone.getByTestId("industry-listings").getByRole("listitem").filter({ hasText: name }).getByRole("link").click();
    await expect(anyone).toHaveURL(new RegExp(`${listing}$`));
    await expect(anyone.getByTestId("solution-view")).toBeVisible();
    await expect(anyone).toHaveTitle(new RegExp(name));
    await expect(anyone.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${listing}$`));
    await expect(anyone.locator('meta[name="robots"]')).toHaveCount(0);
    expect(await anyone.locator('script[type="application/ld+json"]').textContent()).toContain('"ItemPage"');
    const openImage = anyone.getByTestId("solution-view").locator("img").first();
    await openImage.scrollIntoViewIfNeeded();
    await expect.poll(() => openImage.evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expectNoAxeViolations(anyone);
    const shareCard = await anyone.request.get(`${listing}/card`);
    expect([shareCard.status(), shareCard.headers()["content-type"]]).toEqual([200, "image/png"]);
    await expect(async () => {
      expect(await (await anyone.request.get("/sitemap.xml")).text()).toContain(`${listing}</loc>`);
      expect(await (await anyone.request.get("/robots.txt")).text()).not.toMatch(/^Disallow: \/solutions$/m);
    }).toPass({ timeout: 60_000 });
    for (const open of ["/trust", "/solutions/for-developers", `/solutions/compare?s=${listing.split("/").pop()}`]) {
      await anyone.goto(open);
      await expect(anyone).toHaveURL(new RegExp(`${open.split("?")[0]}`));
      await expectNoAxeViolations(anyone);
    }
    // About and Methods say what the marketplace is, and that their text is a draft.
    for (const [page, section, last] of [
      ["/about", "Who says what", "Name status"],
      ["/methods", "The order of search results", "Glossary"],
    ] as const) {
      await expect(async () => {
        await anyone.goto(page);
        await expect(anyone.getByRole("heading", { level: 2, name: section })).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 60_000 });
      await expect(anyone.getByRole("heading", { level: 2, name: last })).toBeVisible();
      await expect(anyone.getByTestId("policy-note")).toContainText("Draft.");
      await expect(anyone.locator("main")).not.toContainText("It is not open yet");
      await expectNoAxeViolations(anyone);
    }
    // Writing to the company still needs an account.
    await anyone.goto(`${listing}/enquire`);
    await expect(anyone).toHaveURL(/\/auth\/sign-in\?next=/);

    // ---- Reporting does not: the visitor gets a number, a moderator answers, and the number opens the answer
    await anyone.goto(listing);
    await anyone.getByRole("link", { name: "Report this listing" }).click();
    await expect(anyone).toHaveURL(/\/report$/);
    await expectNoAxeViolations(anyone);
    await anyone.getByRole("button", { name: "Send the report" }).click();
    await expect(anyone.getByRole("alert", { name: "There is a problem" })).toContainText("Choose what is wrong");
    await expectNoAxeViolations(anyone);
    await anyone.getByLabel("What is wrong").selectOption("misleading");
    const complaint = `A visitor says that the payload is wrong, ${stamp}.`;
    await anyone.getByLabel("Describe the problem").fill(complaint);
    await anyone.getByRole("button", { name: "Send the report" }).click();
    const number = (await anyone.getByTestId("visitor-report-number").textContent())?.trim() ?? "";
    expect(number).toMatch(/^[0-9A-F]{5}(-[0-9A-F]{5}){3}$/);
    expect(anyone.url()).not.toContain(number);
    await expectNoAxeViolations(anyone);
    await anyone.getByRole("link", { name: "read our answer" }).click();
    await expect(anyone).toHaveURL(/\/solutions\/reports$/);
    await anyone.getByLabel("Number of your report").fill("00000-00000-00000-00000");
    await anyone.getByRole("button", { name: "Read the answer" }).click();
    await expect(anyone.getByRole("alert", { name: "There is a problem" })).toContainText("We have no report with this number");
    await anyone.getByLabel("Number of your report").fill(number.toLowerCase());
    await anyone.getByRole("button", { name: "Read the answer" }).click();
    await expect(anyone.getByTestId("visitor-answer")).toContainText("Waiting for our answer");
    await expectNoAxeViolations(anyone);
    await moderator.goto("/studio/marketplace");
    const visitorReport = moderator.getByTestId("reports").getByRole("listitem").filter({ hasText: complaint });
    await expect(visitorReport).toContainText("without an account");
    await visitorReport.getByLabel("We have acted on it").check();
    await visitorReport.getByLabel("Answer to the person who reported").fill("We have asked the company to correct the payload.");
    await visitorReport.getByRole("button", { name: "Save the answer" }).click();
    await expect(moderator).toHaveURL(/done=answered$/);
    await anyone.getByRole("button", { name: "Read the answer" }).click();
    await expect(anyone.getByTestId("visitor-answer")).toContainText("We have asked the company to correct the payload.");
    await expect(anyone.getByTestId("visitor-answer")).not.toContainText(complaint);

    // ---- One address cannot search without end; others go on, and single listings stay open to it
    const searchFrom = async (address: string) =>
      (await anyone.request.get("/solutions?q=parts", { headers: { "x-forwarded-for": address } })).text();
    const limited = "There have been many searches from your network";
    for (let i = 0; i < 6; i += 1) {
      const pages = await Promise.all(Array.from({ length: 10 }, () => searchFrom("203.0.113.77")));
      expect(pages.filter((p) => p.includes(limited))).toHaveLength(0);
    }
    expect(await searchFrom("203.0.113.77")).toContain(limited);
    expect(await searchFrom("198.51.100.7, 203.0.113.77")).toContain(limited);
    expect(await searchFrom("203.0.113.78")).not.toContain(limited);
    expect(await (await anyone.request.get(listing, { headers: { "x-forwarded-for": "203.0.113.77" } })).text()).toContain(name);
    setOpen(false);
    for (const closed of ["/solutions", listing, `${listing}/report`, "/solutions/reports", "/solutions/industries", "/trust"]) {
      await anyone.goto(closed);
      await expect(anyone).toHaveURL(/\/auth\/sign-in\?next=/);
    }
    expect((await anyone.request.get(`${listing}/card`)).status()).toBe(404);
    // The answer that sends a visitor to sign in does not say what is behind it, also not in the form the site itself asks for.
    for (const [address, title] of [
      ["/solutions", "Robotics solutions"],
      ["/solutions/industries", "Robotics by industry"],
      ["/solutions/for-developers", "List your robotics solution"],
      ["/solutions/compare", "Compare solutions"],
      ["/solutions/reports", "Our answer to your report"],
      [`${listing}/report`, "Report a listing"],
      ["/trust", "What our labels mean"],
      [listing, name],
    ] as const) {
      for (const headers of [{}, { RSC: "1" }] as Record<string, string>[]) {
        const answer = await anyone.request.get(address, { maxRedirects: 0, headers });
        expect(await answer.text(), `${address} ${JSON.stringify(headers)}`).not.toContain(title);
      }
    }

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
    await expect(async () => {
      await anyone.goto("/about");
      await expect(anyone.locator("main")).toContainText("It is not open yet", { timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    await expect(anyone.getByRole("heading", { level: 2, name: "Who says what" })).toHaveCount(0);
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
