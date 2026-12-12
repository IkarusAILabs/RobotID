import { z } from "zod";

/**
 * Validation for the email sign-up and sign-in forms. Messages are written for the error
 * summary and the inline field errors.
 */

const emailFormat = z.email();

export type EmailResult = { ok: true; email: string } | { ok: false; message: string };

export function parseEmail(raw: unknown): EmailResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, message: "Enter your email address" };
  }
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !emailFormat.safeParse(email).success) {
    return { ok: false, message: "Enter an email address in the correct format, like name@example.com" };
  }
  return { ok: true, email };
}

export type OtpResult = { ok: true; code: string } | { ok: false; message: string };

/** A six-digit one-time code. Spaces and hyphens people copy from the email are ignored. */
export function parseOtpCode(raw: unknown): OtpResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, message: "Enter the 6-digit code from the email" };
  }
  const code = raw.replace(/[\s-]/g, "");
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, message: "The code must be 6 digits" };
  }
  return { ok: true, code };
}

/** Checkbox values as browsers submit them. Anything else (including absence) is "not ticked". */
export function isTicked(raw: unknown): boolean {
  return raw === "on" || raw === "yes" || raw === "true";
}

export type SignUpField = "email" | "terms";

export type SignUpDetailsResult =
  | { ok: true; email: string }
  | { ok: false; fieldErrors: Partial<Record<SignUpField, string>> };

/**
 * Step 2 of sign-up: email and the required terms-and-privacy agreement. The agreement is a
 * real choice (unticked by default) and sign-up cannot continue without it. The analytics
 * notice is information with an opt-out (#DL163), not a consent, so it has no field here.
 */
export function parseSignUpDetails(input: { email: unknown; terms: unknown }): SignUpDetailsResult {
  const fieldErrors: Partial<Record<SignUpField, string>> = {};
  const email = parseEmail(input.email);
  if (!email.ok) fieldErrors.email = email.message;
  if (!isTicked(input.terms)) {
    fieldErrors.terms = "Agree to the terms and the privacy notice to create an account";
  }
  if (!email.ok || fieldErrors.terms) return { ok: false, fieldErrors };
  return { ok: true, email: email.email };
}

/**
 * User metadata sent with sign-up. The database trigger (supabase/migrations/…20261211000002)
 * requires `age_screen_id` (a passed, unused screen under 30 minutes old) and
 * `consents.terms_and_privacy === true`, and refuses unknown consent keys.
 * `analytics: true` records that the statistics notice was shown and the person did not
 * object (#DL163: an opt-out, not a consent); they can object later from their profile.
 */
export interface SignUpMetadata {
  age_screen_id: string;
  consents: { terms_and_privacy: true; analytics: true };
}

export function buildSignUpMetadata(ageScreenId: string): SignUpMetadata {
  return {
    age_screen_id: ageScreenId,
    consents: { terms_and_privacy: true, analytics: true },
  };
}
