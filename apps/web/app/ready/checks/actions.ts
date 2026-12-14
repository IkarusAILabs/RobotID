"use server";

import { z } from "zod";
import { getSessionContext } from "../../../lib/auth/session";
import {
  SLUG,
  parseScoredCheck,
  parseStartedCheck,
  startCheckFailure,
  type StartCheckResult,
  type SubmitCheckResult,
} from "../../../lib/learning/checks";

/** Draws the questions for an assessed check (keys stay in the database). */
export async function startCheck(slug: string): Promise<StartCheckResult> {
  if (typeof slug !== "string" || !SLUG.test(slug)) return { status: "unavailable" };
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { status: "not_configured" };
  if (session.kind === "signed_out") return { status: "signed_out" };
  const { data, error } = await session.supabase.rpc("start_assessed_attempt", { p_quiz_slug: slug });
  if (error) return startCheckFailure(error);
  const attempt = parseStartedCheck(data);
  return attempt ? { status: "started", attempt } : { status: "error" };
}

const AnswersSchema = z
  .array(z.object({ question_id: z.string().min(1).max(64), selected_option_ids: z.array(z.string().min(1).max(64)).length(1) }))
  .min(1)
  .max(20);

/**
 * Submits the answers and forwards to the score-attempt Edge Function with the reader's own token
 * (ADR-010). Nothing is scored here.
 */
export async function submitCheck(attemptId: string, answers: unknown): Promise<SubmitCheckResult> {
  const parsed = AnswersSchema.safeParse(answers);
  if (typeof attemptId !== "string" || attemptId.length > 64 || !parsed.success) return { status: "invalid" };
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { status: "not_configured" };
  if (session.kind === "signed_out") return { status: "signed_out" };
  const { supabase } = session;

  const submitted = await supabase.rpc("submit_quiz_attempt", { p_attempt_id: attemptId, p_answers: parsed.data });
  if (submitted.error) return { status: /^invalid_answers|^attempt_closed/.test(submitted.error.message) ? "invalid" : "error" };
  const scored = await supabase.functions.invoke("score-attempt", { body: { kind: "quiz", attempt_id: attemptId } });
  if (scored.error) return { status: "error" };
  const result = parseScoredCheck(scored.data);
  return result ? { status: "scored", result } : { status: "error" };
}
