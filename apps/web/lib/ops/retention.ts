/**
 * Data retention in the Studio (supabase/migrations/20270128000002_retention.sql). The database
 * decides what may be set and removes the data; this file only reads and explains it. No zod: the
 * forms use it in the browser.
 */
export const KIND_LABELS: Record<string, string> = {
  failed_age_screen: "Age screens that led to no account",
  invitation: "Invitations, after they expire",
  auth_log: "Sign-in log, including email addresses",
  job_log: "Log of automatic jobs",
  error_report: "Error reports, after they are closed",
  request_text: "Text and contact address of requests and complaints, after they are closed",
  request_record: "The rest of the record of a request or complaint, after it is closed",
  marketplace_report: "Marketplace: reports, after we answered",
  marketplace_version: "Marketplace: copies of listings we refused or that are no longer published, with our reasons and objections",
  marketplace_suspension: "Marketplace: suspensions of companies, after they end, with objections",
  marketplace_enquiry: "Marketplace: enquiries, after they are sent",
  marketplace_document: "Marketplace: descriptions of documents, after the company withdrew them",
  marketplace_review: "Marketplace: our checks of documents, after they are replaced or no listing uses them",
  marketplace_offer: "Marketplace: earlier prices and delivery times, after they are replaced",
  marketplace_output: "Marketplace: earlier output figures, after they are replaced",
};

const JOB_LABELS: Record<string, string> = {
  purge_pending_deletions: "Erase accounts whose 14 days are over",
  purge_auth_users: "Remove their sign-in records",
  purge_expired: "Remove data past its period",
};

const STATE_LABELS = {
  ok: "Ran as planned",
  waiting: "First run still to come",
  late: "Did not run when it should have",
  failed: "Ran, but something failed",
} as const;
export type JobState = keyof typeof STATE_LABELS;

export interface RetentionKind {
  kind: string;
  label: string;
  unit: "days" | "months";
  min: number;
  max: number;
  period: number;
  /** Rows past their period now; null when they could not be counted. */
  waiting: number | null;
}

export interface MaintenanceJob {
  label: string;
  state: JobState;
  stateLabel: string;
  lastRun: string | null;
  error: string | null;
}

export interface Retention {
  enabled: boolean;
  approvedBy: string | null;
  approvedOn: string | null;
  reason: string;
  kinds: RetentionKind[];
  problems: string[];
  jobs: MaintenanceJob[];
}

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : []);

/** The payload of admin_retention(), or null when it is not what we expect. */
export function parseRetention(data: unknown): Retention | null {
  if (!isRow(data) || typeof data.enabled !== "boolean" || !isRow(data.health)) return null;
  const kinds: RetentionKind[] = [];
  for (const k of rows(data.kinds)) {
    const { kind, unit, min, max, period, waiting } = k;
    if (typeof kind !== "string" || (unit !== "days" && unit !== "months")) return null;
    if (typeof min !== "number" || typeof max !== "number" || typeof period !== "number") return null;
    kinds.push({ kind, label: KIND_LABELS[kind] ?? kind, unit, min, max, period, waiting: typeof waiting === "number" ? waiting : null });
  }
  if (kinds.length === 0) return null;
  const health = data.health;
  const count = (key: string, one: string, many: string): string[] => {
    const n = health[key];
    if (typeof n !== "number") return ["Some late deletions could not be counted."];
    return n > 0 ? [`${n} ${n === 1 ? one : many}`] : [];
  };
  return {
    enabled: data.enabled,
    approvedBy: text(data.approved_by),
    approvedOn: text(data.approved_on),
    reason: text(data.reason) ?? "",
    kinds,
    problems: [
      ...count("overdue_accounts", "account should have been erased and is still here.", "accounts should have been erased and are still here."),
      ...count("stuck_sign_ins", "erased account still has a sign-in record.", "erased accounts still have a sign-in record."),
      ...count("overdue_requests", "erasure request is past its deadline.", "erasure requests are past their deadline."),
    ],
    jobs: rows(health.jobs).map((j) => {
      const state: JobState = typeof j.state === "string" && Object.hasOwn(STATE_LABELS, j.state) ? (j.state as JobState) : "failed";
      const name = text(j.job) ?? "";
      return { label: JOB_LABELS[name] ?? name, state, stateLabel: STATE_LABELS[state], lastRun: text(j.last_run), error: text(j.error) };
    }),
  };
}

export const needsAttention = (r: Retention): boolean =>
  r.problems.length > 0 || r.jobs.some((j) => j.state === "late" || j.state === "failed");

export const REASON_MIN = 10;
export const REASON_MAX = 500;

export function parseReason(value: unknown): { ok: true; reason: string } | { ok: false; message: string } {
  const reason = typeof value === "string" ? value.trim() : "";
  return reason.length >= REASON_MIN && reason.length <= REASON_MAX
    ? { ok: true, reason }
    : { ok: false, message: `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters` };
}

/** Whole numbers only. The database checks the limits of each kind. */
export function parsePeriods(get: (name: string) => unknown): { ok: true; periods: Record<string, number> } | { ok: false; fieldErrors: Record<string, string> } {
  const periods: Record<string, number> = {};
  const fieldErrors: Record<string, string> = {};
  for (const kind of Object.keys(KIND_LABELS)) {
    const raw = get(kind);
    const value = typeof raw === "string" ? raw.trim() : "";
    if (/^[0-9]{1,4}$/.test(value)) periods[kind] = Number(value);
    else fieldErrors[kind] = `${KIND_LABELS[kind]}: enter a whole number`;
  }
  return Object.keys(fieldErrors).length > 0 ? { ok: false, fieldErrors } : { ok: true, periods };
}

/** Maps the exceptions of the retention functions to plain messages. */
export function retentionErrorMessage(error: unknown): string {
  const message = isRow(error) ? (text(error.message) ?? "") : "";
  if (message.startsWith("mfa_required")) return "Verify with your authenticator app again, then retry.";
  if (message.startsWith("not_authorised")) return "Only admins can change data retention.";
  if (message.startsWith("approval_required")) return "Record who approved the periods first.";
  if (message.startsWith("approver_required")) return "Say who approved the periods.";
  if (message.startsWith("reason_required")) return `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters.`;
  const limits = /^invalid_period: ([a-z_]+) must be (\d+) to (\d+) (days|months)/.exec(message);
  if (limits) return `${KIND_LABELS[limits[1] ?? ""] ?? "A period"}: must be ${limits[2]} to ${limits[3]} ${limits[4]}.`;
  return "The change was not saved. Please try again.";
}
