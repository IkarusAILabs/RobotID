import { z } from "zod";
import type { FieldErrors } from "../auth/form-state";

/**
 * The admin data-rights queue (AUTH-08, ST-16). The database decides deadlines, overdue flags and
 * which changes are allowed; these helpers parse rows, word things and check form input.
 */

export const QUEUES = ["complaints", "requests", "underage"] as const;
export type QueueTab = (typeof QUEUES)[number];

export function queueTab(raw: unknown): QueueTab {
  return typeof raw === "string" && (QUEUES as readonly string[]).includes(raw) ? (raw as QueueTab) : "complaints";
}

export const STATUSES = ["received", "acknowledged", "in_progress", "responded", "closed"] as const;
export type RequestStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<RequestStatus, string> = {
  received: "Received",
  acknowledged: "Acknowledged",
  in_progress: "In progress",
  responded: "Responded",
  closed: "Closed",
};

export const KIND_LABELS: Record<string, string> = {
  complaint: "Complaint",
  access: "Request for a copy",
  portability: "Request for portable data",
  rectification: "Rectification request",
  erasure: "Erasure request",
  restriction: "Request to limit use",
  objection: "Objection",
};

/** Kinds that cannot be understood without the person's own words. The database refuses text for the others. */
export function takesText(kind: string): boolean {
  return ["complaint", "rectification", "restriction", "objection"].includes(kind);
}

export const IDENTITY_LABELS = {
  not_checked: "Not checked yet",
  asked: "We have asked for more",
  confirmed: "Confirmed",
  not_needed: "Not needed",
  failed: "Could not be confirmed",
} as const;
export type IdentityStatus = keyof typeof IDENTITY_LABELS;

export const IDENTITY_METHODS: Record<string, string> = {
  signed_in: "They were signed in to the account",
  account_email: "They replied from the account's email address",
  other: "Another way",
};

export const RESPONSE_CHANNELS: Record<string, string> = {
  profile_download: "They downloaded it from their profile",
  account_email: "To the account's email address",
  contact_address: "To the reply address on this request",
  post: "By post",
  none: "No answer could be sent",
};

export const CHANNEL_LABELS: Record<string, string> = {
  self_service: "Profile (self-service)",
  web_form: "Website form",
  email: "Email",
  post: "Post",
};

const HistorySchema = z.object({
  at: z.string(),
  by: z.string().nullable(),
  status: z.string().nullable(),
  status_before: z.string().nullable(),
  identity: z.string().nullable(),
  identity_before: z.string().nullable(),
  owner_changed: z.boolean(),
  extended: z.boolean(),
});
export type HistoryEntry = z.infer<typeof HistorySchema>;

const RowSchema = z.object({
  id: z.string(),
  reference: z.string(),
  kind: z.string(),
  channel: z.string(),
  status: z.enum(STATUSES),
  requested_at: z.string(),
  acknowledge_by: z.string().nullable(),
  acknowledged_at: z.string().nullable(),
  due_by: z.string().nullable(),
  extended_until: z.string().nullable(),
  extension_reason: z.string().nullable(),
  responded_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  contact_email: z.string().nullable(),
  details: z.string().nullable(),
  outcome_note: z.string().nullable(),
  identity_status: z.enum(["not_checked", "asked", "confirmed", "not_needed", "failed"]),
  identity_method: z.string().nullable(),
  response_channel: z.string().nullable(),
  owner_email: z.string().nullable(),
  mine: z.boolean(),
  history: z.array(HistorySchema),
  has_account: z.boolean(),
  account_pending_deletion: z.boolean(),
  ack_overdue: z.boolean(),
  overdue: z.boolean(),
  due_soon: z.boolean(),
});
export type QueueRow = z.infer<typeof RowSchema>;

/** Null when the rows are not what we expect: an empty queue must mean that nothing is waiting. */
export function parseQueue(raw: unknown): QueueRow[] | null {
  const parsed = z.array(RowSchema).safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** What one step in the history changed, in words. */
export function historyText(h: HistoryEntry): string {
  const parts: string[] = [];
  if (h.status !== h.status_before)
    parts.push(h.status_before === null ? "logged" : `moved to ${(STATUS_LABELS[h.status as RequestStatus] ?? h.status ?? "").toLowerCase()}`);
  // Entries from before the identity check existed carry no value.
  if (h.identity !== null && h.identity !== h.identity_before && !(h.status_before === null && h.identity === "not_checked"))
    parts.push(`identity: ${(IDENTITY_LABELS[h.identity as IdentityStatus] ?? h.identity).toLowerCase()}`);
  if (h.owner_changed) parts.push("owner changed");
  if (h.extended) parts.push("deadline extended");
  return parts.length > 0 ? parts.join("; ") : "details updated";
}

/** Statuses an admin may move a request to: the current one and later ones. */
export function nextStatuses(current: RequestStatus): RequestStatus[] {
  return STATUSES.slice(STATUSES.indexOf(current));
}

/** Short warnings shown on a row, most urgent first. */
export function rowFlags(row: QueueRow): string[] {
  const flags: string[] = [];
  if (row.ack_overdue) flags.push("Acknowledgement overdue");
  if (row.overdue) flags.push("Response overdue");
  else if (row.due_soon) flags.push("Due within 7 days");
  if (row.kind !== "complaint" && row.status !== "closed" && (row.identity_status === "not_checked" || row.identity_status === "asked"))
    flags.push("Identity not confirmed");
  return flags;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export interface LogInput {
  kind: string;
  channel: string;
  receivedOn: string;
  details: string;
  contactEmail: string;
  accountEmail: string;
}

export function validateLog(input: LogInput, today: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!Object.hasOwn(KIND_LABELS, input.kind)) errors["log-kind"] = "Choose what kind of request it is.";
  if (!["email", "post"].includes(input.channel)) errors["log-channel"] = "Choose how it arrived.";
  if (!DAY.test(input.receivedOn) || input.receivedOn > today) errors["log-received"] = "Give the date it arrived (not in the future).";
  if (input.kind === "complaint" && input.details.trim().length < 3) errors["log-details"] = "Summarise the complaint.";
  if (!takesText(input.kind) && input.details.trim()) {
    errors["log-details"] = "This kind of request needs no text. Leave this empty.";
  }
  if (input.contactEmail.trim() && !EMAIL.test(input.contactEmail.trim())) errors["log-contact"] = "Enter a valid email address.";
  if (input.accountEmail.trim() && !EMAIL.test(input.accountEmail.trim())) errors["log-account"] = "Enter a valid email address.";
  return errors;
}

/** One sentence for any database error in the queue. */
export function queueErrorMessage(error: unknown): string {
  const text =
    error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : "";
  const rules: [RegExp, string][] = [
    [/^mfa_required/, "Verify with your authenticator app again, then retry."],
    [/^not_authorised/, "Only admins can manage data-rights requests."],
    [/^status_backwards/, "A request cannot move back to an earlier status."],
    [/^outcome_required/, "Record what was done before marking it responded or closed."],
    [/^outcome_too_long/, "Keep the outcome to 2,000 characters."],
    [/^no_extension_for_complaints/, "Complaints cannot be extended."],
    [/^extension_reason_required/, "Give the reason for the extension."],
    [/^invalid_extension/, "The new deadline must be later than the current one and within three months of receipt."],
    [/^request_not_found/, "That request is not open any more. Reload the page."],
    [/^no_account/, "The request is not linked to an account, so there is nothing to erase here."],
    [/^staff_accounts_are_offboarded/, "This is a staff account. Remove the staff role first."],
    [/^account_not_found/, "No account uses that email address."],
    [/^former_staff_account/, "This person once had a Studio role, which is part of the publishing record. Ask the owner how to answer."],
    [/^identity_not_decided/, "Record the identity check first."],
    [/^identity_method_required/, "Say how their identity was confirmed."],
    [/^response_channel_required/, "Say how the answer was sent."],
    [/^details_not_needed/, "This kind of request needs no text."],
    [/^invalid_received_on/, "Give the date it arrived, within the last 30 days."],
    [/^complaint_details_required/, "Summarise the complaint."],
    [/^invalid_request/, "The details, email address or dates are not valid."],
  ];
  for (const [pattern, message] of rules) if (pattern.test(text)) return message;
  return "The change was not saved. Please try again.";
}

export const UNDERAGE_REASONS = [
  { code: "self_declared", label: "The person told us they are under 18" },
  { code: "reported_by_parent", label: "A parent or guardian reported it" },
  { code: "support_contact", label: "Evidence in a support contact" },
  { code: "other_evidence", label: "Other evidence (record it in the case file)" },
] as const;

export function isUnderageReason(value: unknown): value is (typeof UNDERAGE_REASONS)[number]["code"] {
  return typeof value === "string" && UNDERAGE_REASONS.some((r) => r.code === value);
}
