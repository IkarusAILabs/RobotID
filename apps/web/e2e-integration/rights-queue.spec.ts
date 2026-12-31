import { expect, test } from "@playwright/test";
import {
  ACCOUNTS,
  SEED_TOTP_SECRET,
  expectNoAxeViolations,
  fillDob,
  signInWithEmailCode,
  uniqueEmail,
  verifyTotp,
  waitForEmailCooldown,
  waitForOtp,
} from "./helpers";

/*
 * (r) AUTH-08 and PRF-05: a visitor complains and a reader asks for erasure; an admin sees both
 * in /studio/admin/accounts, acknowledges the complaint and erases the account on request.
 */
test("(r) an admin works the complaints and erasure queues", async ({ browser }) => {
  test.setTimeout(300_000);

  // ---- A visitor complains
  const visitor = await browser.newPage();
  await visitor.goto("/privacy#complaint");
  await visitor.getByLabel("Your complaint").fill("Queue test: I was not told how my data is used.");
  await visitor.getByRole("button", { name: "Send my complaint" }).click();
  const complaintRef = (await visitor.getByTestId("complaint-reference").textContent())?.trim() ?? "";
  expect(complaintRef).toMatch(/^DP-[0-9A-F]{12}$/);
  // ---- and asks for a copy of their data
  await visitor.goto("/privacy#request");
  await visitor.getByLabel("What would you like us to do?").selectOption("access");
  await visitor.getByRole("button", { name: "Send my request" }).click();
  await expect(visitor.getByRole("link", { name: /Give an email address for our answer/ })).toBeVisible();
  await visitor.getByLabel("Where should we send our answer?").fill("visitor-access@example.test");
  await visitor.getByRole("button", { name: "Send my request" }).click();
  const accessRef = (await visitor.getByTestId("rights-reference").textContent())?.trim() ?? "";
  expect(accessRef).toMatch(/^DP-[0-9A-F]{12}$/);
  await visitor.close();

  // ---- A reader asks for erasure
  const readerContext = await browser.newContext();
  const reader = await readerContext.newPage();
  const email = uniqueEmail("erase");
  await reader.goto("/auth/sign-up");
  await fillDob(reader, "1", "1", String(new Date().getFullYear() - 30));
  await reader.getByLabel("Email address").fill(email);
  await reader.getByRole("checkbox", { name: /I agree to the terms/ }).check();
  const since = new Date();
  await reader.getByRole("button", { name: "Send my code" }).click();
  await reader.getByLabel("6-digit code").fill(await waitForOtp(email, since));
  await reader.getByRole("button", { name: "Create account" }).click();
  await expect(reader).toHaveURL(/\/profile$/);
  await reader.getByRole("button", { name: "Ask us to erase my data" }).click();
  await expect(reader.getByTestId("erasure-status")).toContainText("Your reference is DP-");
  const erasureRef = /DP-[0-9A-F]{12}/.exec((await reader.getByTestId("erasure-status").textContent()) ?? "")?.[0] ?? "";
  expect(erasureRef).not.toBe("");
  await readerContext.close();

  // ---- The admin
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await waitForEmailCooldown(ACCOUNTS.admin);
  await signInWithEmailCode(admin, ACCOUNTS.admin, "/studio/admin/accounts");
  await verifyTotp(admin, SEED_TOTP_SECRET);
  await expect(admin).toHaveURL(/\/studio\/admin\/accounts$/);
  await expect(admin.getByRole("heading", { level: 1, name: "Accounts and data rights" })).toBeVisible();

  const complaint = admin.getByTestId(`dp-${complaintRef}`);
  await expect(complaint.getByTestId("dp-details")).toContainText("Queue test: I was not told");
  await complaint.getByLabel("Status").selectOption("acknowledged");
  await complaint.getByRole("button", { name: "Save", exact: true }).click();
  await expect(admin).toHaveURL(/done=updated/);
  await expect(admin.getByTestId(`dp-${complaintRef}`)).toContainText("Acknowledged");
  await expectNoAxeViolations(admin);

  await admin.goto("/studio/admin/accounts?tab=requests");
  const access = admin.getByTestId(`dp-${accessRef}`);
  await expect(access.getByTestId("dp-flags")).toContainText("Identity not confirmed");
  await access.getByLabel("Status").selectOption("closed");
  await access.getByLabel(/^Outcome/).fill("Integration test: we hold nothing about them.");
  await access.getByLabel(/^How the answer was sent/).selectOption("contact_address");
  await access.getByRole("button", { name: "Save", exact: true }).click();
  await expect(access.getByText("Record the identity check first.")).toBeVisible();
  await access.getByLabel("Who deals with it").selectOption("me");
  await access.getByLabel("Identity check").selectOption("confirmed");
  await access.getByLabel("How it was confirmed").selectOption("other");
  await access.getByRole("button", { name: "Save owner and identity" }).click();
  await expect(access.getByTestId("dp-owner")).toHaveText("You");
  await expect(access.getByTestId("dp-identity")).toContainText("Confirmed");
  await expectNoAxeViolations(admin);
  await admin.goto("/studio/admin/accounts?tab=requests");
  await access.getByLabel("Status").selectOption("closed");
  await access.getByLabel(/^Outcome/).fill("Integration test: we hold nothing about them.");
  await access.getByLabel(/^How the answer was sent/).selectOption("contact_address");
  await access.getByRole("button", { name: "Save", exact: true }).click();
  await expect(access).toHaveCount(0);

  const request = admin.getByTestId(`dp-${erasureRef}`);
  await expect(request).toContainText("Erasure request");
  await request.getByRole("button", { name: "Erase the account now" }).click();
  const dialog = admin.getByRole("dialog");
  await expect(dialog).toContainText(erasureRef);
  await dialog.getByRole("button", { name: "Yes, erase now" }).click();
  await expect(admin).toHaveURL(/done=erased/);
  await expect(admin.getByTestId(`dp-${erasureRef}`)).toHaveCount(0);
  await expectNoAxeViolations(admin);

  await admin.goto("/studio/admin/accounts?tab=underage");
  await expect(admin.getByTestId("underage-form")).toBeVisible();
  await expectNoAxeViolations(admin);
  await adminContext.close();
});
