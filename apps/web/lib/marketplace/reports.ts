import type { FieldErrors } from "../auth/form-state";

/**
 * Reports of listings and of content inside a company, our answers, and the list of companies that an
 * admin can suspend (supabase/migrations/20270201000002_marketplace_safeguards.sql, ADR-023).
 */

/** What can be wrong. The codes are those of the database. */
export const REPORT_REASONS: Record<string, string> = {
  unlawful: "It may be against the law",
  harmful: "It could lead to someone being hurt, or it is abusive",
  misleading: "It is wrong or misleading",
  rights: "It uses someone's work or name without permission",
  personal_data: "It shows or names a person who has not agreed",
  other: "Something else",
};

export const REPORT_STATES: Record<string, string> = {
  open: "Waiting for our answer",
  acted: "We acted on it",
  no_action: "We did not change anything",
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);

export const DETAILS_MIN = 10;
export const DETAILS_MAX = 2000;
export const ANSWER_MIN = 10;
export const ANSWER_MAX = 1000;

const text = (v: unknown): string => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

export type ReportInput =
  | { ok: true; reason: string; details: string }
  | { ok: false; fieldErrors: { reason?: string; details?: string } };

export function parseReport(reason: unknown, details: unknown): ReportInput {
  const d = text(details);
  const fieldErrors: { reason?: string; details?: string } = {};
  if (typeof reason !== "string" || !Object.hasOwn(REPORT_REASONS, reason)) fieldErrors.reason = "Choose what is wrong";
  if (d.length < DETAILS_MIN || d.length > DETAILS_MAX)
    fieldErrors.details = `Describe the problem in ${DETAILS_MIN} to ${DETAILS_MAX.toLocaleString("en-GB")} characters`;
  if (fieldErrors.reason || fieldErrors.details) return { ok: false, fieldErrors };
  return { ok: true, reason: reason as string, details: d };
}

export type AnswerInput =
  | { ok: true; acted: boolean; answer: string }
  | { ok: false; fieldErrors: { acted?: string; answer?: string } };

export function parseAnswer(acted: unknown, answer: unknown): AnswerInput {
  const a = text(answer);
  const fieldErrors: { acted?: string; answer?: string } = {};
  if (acted !== "yes" && acted !== "no") fieldErrors.acted = "Say whether you acted on it";
  if (a.length < ANSWER_MIN || a.length > ANSWER_MAX)
    fieldErrors.answer = `Answer the person who reported, in ${ANSWER_MIN} to ${ANSWER_MAX.toLocaleString("en-GB")} characters`;
  return fieldErrors.acted || fieldErrors.answer ? { ok: false, fieldErrors } : { ok: true, acted: acted === "yes", answer: a };
}

export interface Report {
  id: string;
  at: string;
  company: string;
  /** Empty when it is about something inside the company's workspace. */
  solution: string;
  reason: string;
  status: string;
  answer: string;
  /** It is about an enquiry that a company received. */
  enquiry: boolean;
}

const report = (r: Record<string, unknown>): Report => ({
  id: str(r.id),
  at: str(r.at),
  company: str(r.company),
  solution: str(r.solution),
  reason: REPORT_REASONS[str(r.reason)] ?? "Something else",
  status: str(r.status) || "open",
  answer: str(r.answer),
  enquiry: r.enquiry === true,
});

/** What a report is about, in a few words. */
export const reportSubject = (r: Report): string =>
  r.enquiry ? `An enquiry to ${r.company}` : r.solution ? `${r.solution}, ${r.company}` : `Inside ${r.company}`;

/** The payload of my_marketplace_reports(), or null when it is not what we expect. */
export function parseMyReports(data: unknown): Report[] | null {
  return Array.isArray(data) ? rows(data).filter((r) => typeof r.id === "string").map(report) : null;
}

/** The payload of visitor_report_answer(). Null when there is no such report. */
export const parseVisitorAnswer = (data: unknown): Report | null => parseMyReports([data])?.[0] ?? null;

/** The number of a report, as somebody types it: 20 digits and letters. The database forgives O for 0, and I and L for 1. */
export function parseReportNumber(v: unknown): string | null {
  const number = typeof v === "string" ? v.replace(/[^0-9a-z]/gi, "").toUpperCase() : "";
  return /^[0-9A-FOIL]{20}$/.test(number) ? number : null;
}

export type VisitorReportState =
  | { status: "idle" }
  | { status: "invalid"; fieldErrors: FieldErrors }
  | { status: "error"; message: string }
  | { status: "sent"; number: string };

export type VisitorAnswerState =
  | { status: "idle" }
  | { status: "invalid"; fieldErrors: FieldErrors }
  | { status: "error"; message: string }
  | { status: "found"; report: Report; sent: string };

export interface OpenReport extends Report {
  details: string;
  /** Sent without an account. */
  visitor: boolean;
  /** The enquiry it is about can still be read. */
  readable: boolean;
  /** The published version it is about, while it is still published. */
  versionId: string | null;
}

/** The payload of studio_reports(), or null when it is not what we expect. */
export function parseReports(data: unknown): { open: OpenReport[]; openTotal: number; closed: Report[] } | null {
  if (!isRecord(data) || !Array.isArray(data.open) || !Array.isArray(data.closed)) return null;
  return {
    // More than are shown, when there are very many.
    openTotal: typeof data.open_total === "number" ? data.open_total : data.open.length,
    open: rows(data.open)
      .filter((r) => typeof r.id === "string")
      .map((r) => ({ ...report(r), details: str(r.details), visitor: r.visitor === true, readable: r.readable === true, versionId: str(r.version_id) || null })),
    closed: rows(data.closed).filter((r) => typeof r.id === "string").map(report),
  };
}

export interface CompaniesAdmin {
  openReports: number;
  openObjections: number;
  companies: {
    id: string;
    name: string;
    status: "active" | "no_owner" | "suspended";
    members: number;
    createdAt: string;
    /** The admin belongs to it, so somebody else has to decide. */
    mine: boolean;
    note: string;
  }[];
}

/** The payload of admin_companies(), or null when it is not what we expect. */
export function parseCompaniesAdmin(data: unknown): CompaniesAdmin | null {
  if (!isRecord(data) || !Array.isArray(data.companies)) return null;
  const companies: CompaniesAdmin["companies"] = [];
  for (const c of rows(data.companies)) {
    const status = (["active", "no_owner", "suspended"] as const).find((s) => s === c.status);
    if (!status || typeof c.id !== "string") continue;
    companies.push({
      id: c.id,
      name: str(c.name),
      status,
      members: num(c.members),
      createdAt: str(c.created_at),
      mine: c.mine === true,
      note: str(c.note),
    });
  }
  return { openReports: num(data.open_reports), openObjections: num(data.open_objections), companies };
}
