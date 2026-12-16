import {
  COMPETENCY_NAME,
  COMPETENCY_VALUES,
  competencyLevelName,
  type Competency,
  type CompetencyLevelNo,
} from "@platform/content-schema";
import { z } from "zod";

/**
 * Assessed checks (Phase 4, increment 3; ACA-03, ACA-05, PRF-01). Questions come from a held-out
 * bank in the database: they are never in this code and their answers never reach the browser.
 * A pass is provisional until a re-check 7 days later, on unseen questions, confirms the level.
 */

const CheckStateSchema = z.object({
  status: z.enum(["confirmed", "attempt_limit", "recheck_waiting", "recheck_due", "available"]),
  recheck_due_at: z.string().nullable(),
  confirmed_at: z.string().nullable(),
  attempts_left: z.number().int(),
  next_attempt_at: z.string().nullable(),
});
export type CheckState = z.infer<typeof CheckStateSchema>;

const CheckSchema = z.object({
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  competency: z.enum(COMPETENCY_VALUES),
  level_no: z.number().int().min(1).max(4),
  question_count: z.number().int(),
  attempt_limit: z.number().int(),
  attempt_period_hours: z.number().int(),
  state: CheckStateSchema.nullable(),
});
export type AssessedCheck = z.infer<typeof CheckSchema>;

export function parseChecks(raw: unknown): AssessedCheck[] {
  const parsed = z.array(CheckSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export const SLUG = /^[a-z0-9][a-z0-9-]{2,79}$/;

const StartSchema = z.object({
  attempt_id: z.string().min(1),
  is_recheck: z.boolean(),
  questions: z.array(
    z.object({
      question_id: z.string().min(1),
      stem: z.string(),
      options: z.array(z.object({ option_id: z.string().min(1), text: z.string() })),
    }),
  ),
});
export type StartedCheck = z.infer<typeof StartSchema>;

export function parseStartedCheck(raw: unknown): StartedCheck | null {
  const parsed = StartSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const AwardedBadgeSchema = z.object({
  code: z.string(),
  name: z.string(),
  level_no: z.number().int().min(1).max(4),
  lens: z.string().nullable(),
});
export type AwardedBadge = z.infer<typeof AwardedBadgeSchema>;

const ScoredCheckSchema = z.object({
  correct: z.number().int().min(0),
  total: z.number().int().min(1),
  passed: z.boolean(),
  is_recheck: z.boolean(),
  confirmed: z.boolean(),
  recheck_due_at: z.string().nullable(),
  newly_awarded: z.array(z.string()).optional(),
  newly_awarded_badges: z.array(AwardedBadgeSchema).optional(),
});
export type ScoredCheck = z.infer<typeof ScoredCheckSchema>;

export function parseScoredCheck(raw: unknown): ScoredCheck | null {
  const parsed = ScoredCheckSchema.safeParse(raw);
  return parsed.success && parsed.data.correct <= parsed.data.total ? parsed.data : null;
}

export type StartCheckResult =
  | { status: "started"; attempt: StartedCheck }
  | { status: "signed_out" | "not_configured" | "unavailable" | "already_confirmed" | "attempt_limit" | "recheck_not_due" | "error" };

export type SubmitCheckResult =
  | { status: "scored"; result: ScoredCheck }
  | { status: "signed_out" | "not_configured" | "invalid" | "error" };

/** Maps a database error from start_assessed_attempt to the reader-facing outcome. */
export function startCheckFailure(error: unknown): StartCheckResult {
  const message =
    error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : "";
  if (/^not_signed_in/.test(message)) return { status: "signed_out" };
  if (/^quiz_not_found/.test(message)) return { status: "unavailable" };
  if (/^already_confirmed/.test(message)) return { status: "already_confirmed" };
  if (/^attempt_limit/.test(message)) return { status: "attempt_limit" };
  if (/^recheck_not_due/.test(message)) return { status: "recheck_not_due" };
  return { status: "error" };
}

/** The chosen option per served question, refusing anything that was not served. */
export function answersForCheck(
  attempt: StartedCheck,
  choices: Readonly<Record<string, string>>,
): { question_id: string; selected_option_ids: string[] }[] | null {
  const out: { question_id: string; selected_option_ids: string[] }[] = [];
  for (const q of attempt.questions) {
    const chosen = Object.prototype.hasOwnProperty.call(choices, q.question_id) ? choices[q.question_id] : undefined;
    if (!chosen || !q.options.some((o) => o.option_id === chosen)) return null;
    out.push({ question_id: q.question_id, selected_option_ids: [chosen] });
  }
  return out;
}

// ---------------------------------------------------------------------------
// The reader's progress (my_progress)
// ---------------------------------------------------------------------------

const ProgressSchema = z.object({
  competencies: z.array(
    z.object({
      code: z.enum(COMPETENCY_VALUES),
      name: z.string(),
      confirmed_level_no: z.number().int().min(0).max(4),
      pending: z.array(z.object({ level_no: z.number().int().min(1).max(4), recheck_due_at: z.string().nullable() })),
    }),
  ),
  ranks: z.array(z.object({ code: z.string(), level_no: z.number().int(), name: z.string(), awarded_at: z.string() })),
});
export type Progress = z.infer<typeof ProgressSchema>;

export function parseProgress(raw: unknown): Progress | null {
  const parsed = ProgressSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function levelLabel(levelNo: number): string {
  return levelNo >= 1 && levelNo <= 4 ? competencyLevelName(levelNo as CompetencyLevelNo) : "Not yet shown";
}

export function competencyName(code: Competency): string {
  return COMPETENCY_NAME[code];
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
});

export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : DATE.format(d);
}

/** One sentence on where the reader stands with a check. */
export function stateSentence(state: CheckState | null): string {
  if (!state) return "Sign in to take this check and keep your result.";
  switch (state.status) {
    case "confirmed":
      return "Confirmed. This level is part of your record.";
    case "recheck_waiting":
      return `Passed. Take the re-check from ${formatWhen(state.recheck_due_at)} to confirm it.`;
    case "recheck_due":
      return "Passed. Your re-check is open: pass it again to confirm the level.";
    case "attempt_limit":
      return `No attempts left for now. You can try again from ${formatWhen(state.next_attempt_at)}.`;
    default:
      return `Not taken yet. ${state.attempts_left} ${state.attempts_left === 1 ? "attempt" : "attempts"} left today.`;
  }
}
