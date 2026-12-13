"use server";

import { z } from "zod";
import { getSessionContext } from "../../../../lib/auth/session";
import {
  answersForAttempt,
  parseScored,
  parseStartedAttempt,
  practiceQuizSlug,
  practiceQuizSource,
  practiceSourceHash,
  savePracticeFailure,
  type SavePracticeResult,
} from "../../../../lib/learning/practice";
import { findLesson } from "../../../../lib/readiness/work-path";

const InputSchema = z.object({
  lessonSlug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/),
  choices: z.record(z.string().regex(/^[a-z0-9-]{1,40}$/), z.string().regex(/^[a-z0-9-]{1,40}$/)),
});

/**
 * Saves a reader's answers to one lesson check (ADR-010). This action only validates and
 * forwards: the database records what was served and answered, and the score-attempt Edge
 * Function, called with the reader's own token, does the scoring. No score comes from the browser.
 */
export async function savePracticeAnswers(lessonSlug: string, choices: Record<string, string>): Promise<SavePracticeResult> {
  const input = InputSchema.safeParse({ lessonSlug, choices });
  if (!input.success) return { status: "invalid" };
  const found = findLesson(input.data.lessonSlug);
  if (!found) return { status: "invalid" };

  const session = await getSessionContext();
  if (session.kind === "not_configured") return { status: "not_configured" };
  if (session.kind === "signed_out") return { status: "signed_out" };
  const { supabase } = session;

  const source = practiceQuizSource(found.lesson);
  const started = await supabase.rpc("start_practice_attempt", {
    p_quiz_slug: practiceQuizSlug(found.lesson.slug),
    p_source_hash: practiceSourceHash(source),
  });
  if (started.error) return savePracticeFailure(started.error);
  const attempt = parseStartedAttempt(started.data);
  if (!attempt) return { status: "error" };

  const answers = answersForAttempt(attempt, input.data.choices);
  if (!answers) return { status: "invalid" };
  const submitted = await supabase.rpc("submit_quiz_attempt", { p_attempt_id: attempt.attempt_id, p_answers: answers });
  if (submitted.error) return savePracticeFailure(submitted.error);

  const scored = await supabase.functions.invoke("score-attempt", {
    body: { kind: "quiz", attempt_id: attempt.attempt_id },
  });
  if (scored.error) return { status: "error" };
  const result = parseScored(scored.data);
  return result ? { status: "saved", ...result } : { status: "error" };
}
