import type { FieldErrors } from "../auth/form-state";

/**
 * Data rights on the Profile and the privacy notice (PRF-04 export, PRF-05 deletion, PRF-07
 * complaint). Pure helpers, so the rules can be unit-tested without Next or Supabase.
 */

export const DELETE_CONFIRMATION = "DELETE";

/** The deletion form's typed confirmation: "DELETE", in any case, surrounding spaces ignored. */
export function isDeleteConfirmed(value: unknown): boolean {
  return typeof value === "string" && value.trim().toUpperCase() === DELETE_CONFIRMATION;
}

/** my-data-2026-12-14.json (UTC date). The product name is never typed into source code. */
export function exportFilename(now: Date): string {
  return `my-data-${now.toISOString().slice(0, 10)}.json`;
}

export type ExportResult =
  | { status: "ok"; filename: string; json: string }
  | { status: "signed_out" | "not_configured" | "rate_limited" | "error" };

export type DeleteResult = { status: "idle" | "invalid" | "error"; message?: string; fieldErrors?: FieldErrors };

export function deleteFailureMessage(error: unknown): string {
  const text = errorText(error);
  if (/staff_accounts_are_offboarded_by_admins/.test(text)) {
    return "Staff accounts are closed by an admin. Ask an admin to remove your Studio role first.";
  }
  if (/former_staff_account/.test(text)) {
    return "This account once had a Studio role, so we have to handle its deletion ourselves. Use “Ask us to erase my data” below.";
  }
  if (/account_not_active/.test(text)) return "This account is already being deleted.";
  return "We couldn't delete your account just now. Please try again later.";
}

export interface ComplaintInput {
  details: string;
  contactEmail: string;
}

export type ComplaintState =
  | { status: "idle" }
  | { status: "invalid"; fieldErrors: FieldErrors }
  | { status: "error"; message: string }
  | { status: "sent"; reference: string };

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const REFERENCE = /^DP-[0-9A-F]{12}$/;

export function validateComplaint(input: ComplaintInput): FieldErrors {
  const errors: FieldErrors = {};
  const details = input.details.trim();
  if (details.length < 10) errors["complaint-details"] = "Tell us what your complaint is about, in a sentence or two.";
  else if (details.length > 4000) errors["complaint-details"] = "Use at most 4,000 characters.";
  const email = input.contactEmail.trim();
  if (email && (email.length > 254 || !EMAIL.test(email))) {
    errors["complaint-email"] = "Enter an email address like name@example.com, or leave it empty.";
  }
  return errors;
}

/** The database returns the reference (DP- and 12 hex digits); anything else is an error. */
export function parseReference(raw: unknown): string | null {
  return typeof raw === "string" && REFERENCE.test(raw) ? raw : null;
}

export function complaintFailure(error: unknown): ComplaintState {
  const text = errorText(error);
  if (/rate_limited/.test(text)) {
    return { status: "error", message: "We are receiving a lot of complaints just now. Please try again in an hour." };
  }
  if (/invalid_contact_email/.test(text)) {
    return { status: "invalid", fieldErrors: { "complaint-email": "Enter an email address like name@example.com, or leave it empty." } };
  }
  if (/complaint_details/.test(text)) {
    return { status: "invalid", fieldErrors: { "complaint-details": "Tell us about your complaint in 10 to 4,000 characters." } };
  }
  return { status: "error", message: "We couldn't send your complaint just now. Please try again later." };
}

function errorText(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { message?: unknown; code?: unknown };
    return `${typeof e.code === "string" ? e.code : ""} ${typeof e.message === "string" ? e.message : ""}`;
  }
  return "";
}
