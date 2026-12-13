import { createHash } from "node:crypto";
import { z } from "zod";
import type { Lesson } from "../readiness/work-path";

/**
 * Lesson checks as practice quizzes (Phase 4, increment 1; ADR-010). The questions are written
 * in the lesson code; a senior editor publishes them to the database from the Studio, where the
 * answer keys stay server-side. A reader's saved answers are matched to the published version by
 * a hash of the question set, so a page and a check that differ are never mixed up.
 */

export interface PracticeQuizSource {
  slug: string;
  title: string;
  lesson_path: string;
  questions: {
    item_key: string;
    stem: string;
    explanation: string;
    options: { option_key: string; text: string; is_correct: boolean }[];
  }[];
}

export function practiceQuizSlug(lessonSlug: string): string {
  return `work-${lessonSlug}`;
}

export function lessonPath(lessonSlug: string): string {
  return `/ready/work/path/${lessonSlug}`;
}

export function practiceQuizSource(lesson: Lesson): PracticeQuizSource {
  return {
    slug: practiceQuizSlug(lesson.slug),
    title: lesson.title,
    lesson_path: lessonPath(lesson.slug),
    questions: lesson.questions.map((q) => ({
      item_key: q.id,
      stem: q.prompt,
      explanation: q.explanation,
      options: q.options.map((o) => ({ option_key: o.id, text: o.text, is_correct: o.id === q.answer })),
    })),
  };
}

/** sha256 of the question set in a fixed key order (the order practiceQuizSource builds). */
export function practiceSourceHash(source: PracticeQuizSource): string {
  return createHash("sha256").update(JSON.stringify(source)).digest("hex");
}

/** The payload for public.studio_import_practice_quizzes. */
export function buildPracticeImport(lessons: readonly Lesson[]) {
  return {
    quizzes: lessons.map((lesson) => {
      const source = practiceQuizSource(lesson);
      return { ...source, source_hash: practiceSourceHash(source) };
    }),
  };
}

const StartedAttemptSchema = z.object({
  attempt_id: z.string().min(1),
  questions: z.array(
    z.object({
      question_id: z.string().min(1),
      item_key: z.string(),
      options: z.array(z.object({ option_id: z.string().min(1), option_key: z.string() })),
    }),
  ),
});
export type StartedAttempt = z.infer<typeof StartedAttemptSchema>;

export function parseStartedAttempt(raw: unknown): StartedAttempt | null {
  const parsed = StartedAttemptSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * Turns the reader's choices (question key → option key) into the ids the database served.
 * Null when any served question is unanswered or a choice is not one of its options.
 */
export function answersForAttempt(
  attempt: StartedAttempt,
  choices: Readonly<Record<string, string>>,
): { question_id: string; selected_option_ids: string[] }[] | null {
  const out: { question_id: string; selected_option_ids: string[] }[] = [];
  for (const q of attempt.questions) {
    const key = Object.prototype.hasOwnProperty.call(choices, q.item_key) ? choices[q.item_key] : undefined;
    const option = q.options.find((o) => o.option_key === key);
    if (!option) return null;
    out.push({ question_id: q.question_id, selected_option_ids: [option.option_id] });
  }
  return out;
}

const ScoredSchema = z.object({ correct: z.number().int().min(0), total: z.number().int().min(1) });

export function parseScored(raw: unknown): { correct: number; total: number } | null {
  const parsed = ScoredSchema.safeParse(raw);
  return parsed.success && parsed.data.correct <= parsed.data.total ? parsed.data : null;
}

const RecordSchema = z.array(
  z.object({
    quiz_slug: z.string(),
    title: z.string(),
    lesson_path: z.string(),
    last_practised_at: z.string(),
    correct: z.number().int(),
    total: z.number().int(),
  }),
);
export type PracticeRecordEntry = z.infer<typeof RecordSchema>[number];

export function parsePracticeRecord(raw: unknown): PracticeRecordEntry[] {
  const parsed = RecordSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

const StudioQuizzesSchema = z.array(
  z.object({
    slug: z.string(),
    title: z.string(),
    status: z.string(),
    source_hash: z.string(),
    question_count: z.number().int(),
  }),
);
export type StudioQuiz = z.infer<typeof StudioQuizzesSchema>[number];

export function parseStudioQuizzes(raw: unknown): StudioQuiz[] {
  const parsed = StudioQuizzesSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** Outcome of saving a lesson check, as shown to the reader. */
export type SavePracticeResult =
  | { status: "saved"; correct: number; total: number }
  | { status: "signed_out" | "not_configured" | "unavailable" | "rate_limited" | "invalid" | "error" };

/** Maps a database error from start/submit to the reader-facing outcome. */
export function savePracticeFailure(error: unknown): SavePracticeResult {
  const message =
    error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : "";
  if (/^not_signed_in/.test(message)) return { status: "signed_out" };
  if (/^(quiz_not_found|quiz_out_of_date)/.test(message)) return { status: "unavailable" };
  if (/^rate_limited/.test(message)) return { status: "rate_limited" };
  if (/^invalid_answers/.test(message)) return { status: "invalid" };
  return { status: "error" };
}
