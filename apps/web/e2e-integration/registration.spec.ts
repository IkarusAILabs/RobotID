import { expect, test, type Page } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  countMessagesTo,
  expectNoAxeViolations,
  fillDob,
  signInWithEmailCode,
  uniqueEmail,
  verifyTotp,
  waitForEmailCooldown,
  waitForOtp,
} from "./helpers";

/*
 * Who can open an account: closed, by invitation and open, from the page and by calling Supabase
 * Auth directly. The other specs sign up freely, so this one always ends with registration open.
 */
const API = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

async function setMode(admin: Page, label: RegExp, reason: string): Promise<void> {
  await admin.goto("/studio/admin/registration");
  await admin.getByRole("radio", { name: label }).check();
  await admin.getByLabel("Reason for the change").fill(reason);
  await admin.getByRole("button", { name: "Change who can register" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Yes, change it" }).click();
  await expect(admin).toHaveURL(/done=mode/);
  await expect(admin.getByTestId("registration-current")).toHaveText(label);
}

/** What a script would do: no website, only the public key. */
async function callAuth(path: string, body: unknown): Promise<Response> {
  return fetch(`${API}${path}`, {
    method: "POST",
    headers: { apikey: KEY, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function passedScreen(): Promise<string> {
  const res = await callAuth("/rest/v1/rpc/record_age_screen", {
    p_date_of_birth: "1990-01-01",
    p_screen_version: "test",
    p_terms_version: "test",
  });
  const rows = (await res.json()) as { age_screen_id: string }[];
  return rows[0]!.age_screen_id;
}

async function askForCode(page: Page, email: string): Promise<Date> {
  await page.goto("/auth/sign-up");
  await fillDob(page, "1", "1", String(new Date().getFullYear() - 30));
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await page.getByRole("button", { name: "Send my code" }).click();
  await expect(page.getByRole("heading", { name: "Enter the code from your email" })).toBeVisible();
  return since;
}

test("registration is closed, by invitation or open, whichever way the request comes", async ({ browser }) => {
  test.setTimeout(420_000);
  expect(API).not.toBe("");

  const admin = await (await browser.newContext()).newPage();
  await waitForEmailCooldown(ACCOUNTS.admin);
  await signInWithEmailCode(admin, ACCOUNTS.admin, "/studio/admin/registration");
  await verifyTotp(admin, SEED_TOTP_SECRET);
  await expect(admin.getByRole("heading", { level: 1, name: "Registration" })).toBeVisible();
  await expectNoAxeViolations(admin);

  try {
    // ---- By invitation: an uninvited address
    await setMode(admin, /^By invitation/, "Integration test: by invitation");
    const visitor = await (await browser.newContext()).newPage();
    const uninvited = uniqueEmail("uninvited");
    await visitor.goto("/auth/sign-up");
    await expect(visitor.getByTestId("registration-restricted")).toBeVisible();
    await expectNoAxeViolations(visitor);
    await askForCode(visitor, uninvited);
    await expect(visitor.locator("#otp-code-hint")).toContainText("has been invited or already has an account");
    await expectNoAxeViolations(visitor);

    // ---- The same, without the website
    const scripted = uniqueEmail("scripted");
    const consents = { terms_and_privacy: true };
    const otp = await callAuth("/auth/v1/otp", {
      email: scripted,
      create_user: true,
      data: { age_screen_id: await passedScreen(), consents },
    });
    expect(otp.ok).toBe(false);
    const password = await callAuth("/auth/v1/signup", {
      email: scripted,
      password: `Test-${Date.now()}-only`,
      data: { age_screen_id: await passedScreen(), consents },
    });
    expect(password.ok).toBe(false);
    const anonymous = await callAuth("/auth/v1/signup", { data: { age_screen_id: await passedScreen() } });
    expect(anonymous.ok).toBe(false);

    // ---- A visitor cannot change the setting through the API
    const change = await callAuth("/rest/v1/rpc/admin_set_registration_mode", {
      p_mode: "public",
      p_reason: "a visitor trying to open it",
    });
    expect(change.ok).toBe(false);
    expect(await countMessagesTo(uninvited)).toBe(0);
    expect(await countMessagesTo(scripted)).toBe(0);

    // ---- An invited address
    const invited = uniqueEmail("invited");
    await admin.goto("/studio/admin/registration");
    await admin.getByLabel("Email address").fill(invited);
    await admin.getByRole("button", { name: "Invite this address" }).click();
    await expect(admin).toHaveURL(/done=invited/);
    await expect(admin.getByTestId("invites")).toContainText(invited);
    await expectNoAxeViolations(admin);

    const guest = await (await browser.newContext()).newPage();
    const since = await askForCode(guest, invited);
    await guest.getByLabel("6-digit code").fill(await waitForOtp(invited, since));
    await guest.getByRole("button", { name: "Create account" }).click();
    await expect(guest).toHaveURL(/\/profile$/);
    await admin.goto("/studio/admin/registration");
    await expect(admin.getByText(invited)).toHaveCount(0);

    // ---- Closed: nobody new, but existing accounts still sign in
    await setMode(admin, /^Closed/, "Integration test: closed");
    await visitor.goto("/auth/sign-up");
    await expect(visitor.getByTestId("registration-closed")).toBeVisible();
    await expect(visitor.getByLabel("Year")).toHaveCount(0);
    const learner = await (await browser.newContext()).newPage();
    await waitForEmailCooldown(ACCOUNTS.learner);
    await signInWithEmailCode(learner, ACCOUNTS.learner);
    await expect(learner).toHaveURL(/\/profile$/);
  } finally {
    await setMode(admin, /^Open/, "Integration test: open again");
  }
});
