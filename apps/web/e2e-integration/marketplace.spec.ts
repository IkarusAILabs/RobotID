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

/*
 * Companies (ADR-018, ADR-019): closed until an admin opens the preview; set up by invitation; what
 * members may do; another company sees nothing. The Studio spec expects the marketplace to be off,
 * so this one always switches it off again.
 */
async function setMode(admin: Page, label: RegExp, reason: string): Promise<void> {
  await admin.goto("/studio/admin/marketplace");
  await admin.getByRole("radio", { name: label }).check();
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
  test.setTimeout(420_000);
  const stamp = Date.now().toString(36);
  const [ownerEmail, memberEmail, rivalEmail] = [uniqueEmail("owner"), uniqueEmail("member"), uniqueEmail("rival")];
  const owner = await signUp(browser, ownerEmail);
  const member = await signUp(browser, memberEmail);
  const rival = await signUp(browser, rivalEmail);

  // ---- Off: the workspace does not exist, and the profile does not mention it
  await expectClosed(owner, "/workspace");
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
    await expect(owner.getByRole("alert", { name: "There is a problem" })).toContainText("Someone else changed this");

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
