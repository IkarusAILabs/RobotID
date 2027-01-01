import { createHmac } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { expectOwnOriginsOnly } from "../e2e/origins";
import { expectOnlyListedStorage } from "../e2e/storage";

export const MAILPIT_URL = (process.env.MAILPIT_URL ?? "http://127.0.0.1:54324").replace(/\/$/, "");

/** Seed accounts (supabase/seed.sql; local and CI only). */
export const ACCOUNTS = {
  learner: "learner@robotid.test",
  editor: "editor@robotid.test",
  seniorEditor: "senior-editor@robotid.test",
  secondSeniorEditor: "senior-editor-2@robotid.test",
  admin: "admin@robotid.test",
  staffNoMfa: "staff-nomfa@robotid.test",
} as const;

/** Public test TOTP secret of the seeded editor, senior editor and admin. */
export const SEED_TOTP_SECRET = "JBSWY3DPEHPK3PXP";

export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export function uniqueEmail(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}@robotid.test`;
}

/** What a script would do: no website, only the public key. */
export async function callSupabase(path: string, body: unknown): Promise<Response> {
  return fetch(`${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "")}${path}`, {
    method: "POST",
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** WCAG checks; nothing came from another site (SEC-08); only items listed on /cookies are stored. */
export async function expectNoAxeViolations(page: Page): Promise<void> {
  // Right after a server action Next briefly re-renders <head>; wait for the title to settle
  // (a page with no title still fails: this times out).
  await expect(page).toHaveTitle(/\S/);
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    targets: v.nodes.map((n) => n.target.join(" ")),
  }));
  expect(summary).toEqual([]);
  await expectOwnOriginsOnly(page);
  await expectOnlyListedStorage(page);
}

// ---------------------------------------------------------------------------
// Mailpit
// ---------------------------------------------------------------------------

interface MailpitSummary {
  ID: string;
  Created: string;
  To?: { Address?: string }[];
}

async function listMessagesTo(email: string, since: Date): Promise<MailpitSummary[]> {
  const res = await fetch(`${MAILPIT_URL}/api/v1/messages?limit=200`);
  if (!res.ok) throw new Error(`Mailpit list failed: ${res.status}`);
  const body = (await res.json()) as { messages?: MailpitSummary[] };
  const target = email.toLowerCase();
  return (body.messages ?? []).filter(
    (m) =>
      (m.To ?? []).some((t) => (t.Address ?? "").toLowerCase() === target) &&
      new Date(m.Created).getTime() >= since.getTime() - 2_000,
  );
}

export async function countMessagesTo(email: string, since = new Date(0)): Promise<number> {
  return (await listMessagesTo(email, since)).length;
}

/**
 * Supabase sends at most one email per address per minute (config.toml max_frequency). Waits
 * until a minute has passed since the newest email to `email`, so a later test can reuse an
 * account an earlier test signed in with.
 */
export async function waitForEmailCooldown(email: string, cooldownMs = 62_000): Promise<void> {
  const messages = await listMessagesTo(email, new Date(0));
  const newest = Math.max(0, ...messages.map((m) => new Date(m.Created).getTime()));
  const wait = newest + cooldownMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

export function extractOtp(text: string): string | null {
  const labelled = /code[^0-9]{0,60}(\d{6})(?!\d)/i.exec(text);
  if (labelled?.[1]) return labelled[1];
  const bare = /(?<![\w])(\d{6})(?![\w])/.exec(text);
  return bare?.[1] ?? null;
}

/** Polls Mailpit for the newest email to `email` since `since` and returns its 6-digit code. */
export async function waitForOtp(email: string, since: Date, timeoutMs = 30_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  let sawMessage = false;
  while (Date.now() < deadline) {
    const messages = await listMessagesTo(email, since);
    messages.sort((a, b) => new Date(b.Created).getTime() - new Date(a.Created).getTime());
    const newest = messages[0];
    if (newest) {
      sawMessage = true;
      const res = await fetch(`${MAILPIT_URL}/api/v1/message/${newest.ID}`);
      if (res.ok) {
        const msg = (await res.json()) as { Text?: string; HTML?: string };
        const html = (msg.HTML ?? "").replace(/<[^>]+>/g, " ");
        const code = extractOtp(msg.Text ?? "") ?? extractOtp(html);
        if (code) return code;
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(
    sawMessage
      ? `An email reached Mailpit for ${email} but it contains no 6-digit code (check the email templates)`
      : `No email arrived in Mailpit for ${email}`,
  );
}

// ---------------------------------------------------------------------------
// TOTP (RFC 6238: SHA-1, 30-second step, 6 digits)
// ---------------------------------------------------------------------------

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) throw new Error("invalid base32");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function totp(secret: string, timeMs = Date.now()): string {
  const counter = Math.floor(timeMs / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

/** A code with at least 5 seconds of its window left, so it is still valid when submitted. */
export async function freshTotp(secret: string): Promise<string> {
  const intoWindow = (Date.now() / 1000) % 30;
  if (intoWindow > 25) await new Promise((r) => setTimeout(r, (30 - intoWindow) * 1000 + 250));
  return totp(secret);
}

// ---------------------------------------------------------------------------
// Flows
// ---------------------------------------------------------------------------

export async function fillDob(page: Page, day: string, month: string, year: string): Promise<void> {
  await page.getByLabel("Day").fill(day);
  await page.getByLabel("Month").fill(month);
  await page.getByLabel("Year").fill(year);
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Email-code sign-in for an existing account. Ends on whatever page `next` leads to. */
export async function signInWithEmailCode(page: Page, email: string, next?: string): Promise<void> {
  await page.goto(next ? `/auth/sign-in?next=${encodeURIComponent(next)}` : "/auth/sign-in");
  const since = new Date();
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByTestId("signin-sent")).toBeVisible();
  const code = await waitForOtp(email, since);
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** On /studio/mfa with a verified factor: enter a code for `secret`. */
export async function verifyTotp(page: Page, secret: string): Promise<void> {
  await expect(page.getByTestId("totp-verify")).toBeVisible();
  await page.getByLabel("6-digit code from your authenticator app").fill(await freshTotp(secret));
  await page.getByRole("button", { name: "Verify" }).click();
}

/** The Studio returned with this notice. */
export function done(page: Page, code: string) {
  // Work on one claim returns to the claims, so its address ends in #claims.
  return expect(page).toHaveURL(new RegExp(`\\?done=${code}(#claims)?$`));
}

/** Accepting the editorial review approves a profile that is not sensitive and needs no external review. */
export async function acceptEditorialReview(page: Page, result = "review-approved") {
  const review = page.getByTestId("review-editorial");
  await review.getByLabel("Every quote matches its source").check();
  await review.getByLabel("Evidence classes and confidence are right").check();
  await review.getByLabel("Accept: the claims, quotes and wording are right").check();
  await review.getByRole("button", { name: "Record editorial review" }).click();
  await done(page, result);
}
