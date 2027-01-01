import { ANSWER_MAX, ANSWER_MIN, DETAILS_MAX, DETAILS_MIN } from "./reports";

/**
 * Objections to our decisions: changes asked for, a listing removed, a company suspended
 * (supabase/migrations/20270202000001_marketplace_objections.sql, ADR-024).
 */
export const OBJECTION_STATES = {
  open: "Waiting for our answer",
  upheld: "We agreed with you",
  rejected: "We did not agree",
} as const;
export type ObjectionStatus = keyof typeof OBJECTION_STATES;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const text = (v: unknown): string => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");

export type ObjectionInput = { ok: true; details: string } | { ok: false; message: string };

export function parseObjectionText(value: unknown): ObjectionInput {
  const details = text(value);
  return details.length >= DETAILS_MIN && details.length <= DETAILS_MAX
    ? { ok: true, details }
    : { ok: false, message: `Say why you disagree, in ${DETAILS_MIN} to ${DETAILS_MAX.toLocaleString("en-GB")} characters` };
}

export type ObjectionAnswer =
  | { ok: true; upheld: boolean; answer: string }
  | { ok: false; fieldErrors: { upheld?: string; answer?: string } };

export function parseObjectionAnswer(upheld: unknown, answer: unknown): ObjectionAnswer {
  const a = text(answer);
  const fieldErrors: { upheld?: string; answer?: string } = {};
  if (upheld !== "yes" && upheld !== "no") fieldErrors.upheld = "Say whether you agree with the company";
  if (a.length < ANSWER_MIN || a.length > ANSWER_MAX)
    fieldErrors.answer = `Answer the company, in ${ANSWER_MIN} to ${ANSWER_MAX.toLocaleString("en-GB")} characters`;
  return fieldErrors.upheld || fieldErrors.answer ? { ok: false, fieldErrors } : { ok: true, upheld: upheld === "yes", answer: a };
}

/** An objection as the company sees it. */
export interface Objection {
  at: string;
  details: string;
  status: ObjectionStatus;
  answer: string;
  answeredAt: string;
}

export function parseObjection(data: unknown): Objection | null {
  if (!isRecord(data) || typeof data.status !== "string" || !Object.hasOwn(OBJECTION_STATES, data.status)) return null;
  return {
    at: str(data.at),
    details: str(data.details),
    status: data.status as ObjectionStatus,
    answer: str(data.answer),
    answeredAt: str(data.answered_at),
  };
}

/** An objection as the person who answers sees it. */
export interface OpenObjection {
  id: string;
  kind: "listing" | "suspension";
  at: string;
  details: string;
  company: string;
  solution: string;
  versionId: string;
  version: number;
  /** Of the version: changes_requested or removed. */
  state: string;
  decidedAt: string;
  reasons: string[];
  note: string;
  /** False when the person made the decision themselves: somebody else has to answer. */
  canAnswer: boolean;
}

/** The payload of studio_objections(), or null when it is not what we expect. */
export function parseOpenObjections(data: unknown): OpenObjection[] | null {
  if (!Array.isArray(data)) return null;
  const list: OpenObjection[] = [];
  for (const o of data.filter(isRecord)) {
    if (typeof o.id !== "string" || (o.kind !== "listing" && o.kind !== "suspension")) continue;
    list.push({
      id: o.id,
      kind: o.kind,
      at: str(o.at),
      details: str(o.details),
      company: str(o.company),
      solution: str(o.solution),
      versionId: str(o.version_id),
      version: typeof o.version === "number" ? o.version : 0,
      state: str(o.state),
      decidedAt: str(o.decided_at),
      reasons: Array.isArray(o.reasons) ? o.reasons.filter((r): r is string => typeof r === "string") : [],
      note: str(o.note),
      canAnswer: o.can_answer === true,
    });
  }
  return list;
}
