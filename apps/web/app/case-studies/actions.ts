"use server";

import { getSessionContext } from "../../lib/auth/session";
import {
  CASE_SLUG,
  CaseChoicesSchema,
  parseCaseFeedback,
  parseCaseStudy,
  saveReflectionFailure,
  submitCaseFailure,
  type CaseChoice,
  type SaveReflectionResult,
  type ScoreCaseResult,
} from "../../lib/cases/studies";

/**
 * Stores a finished case and forwards it to the score-attempt Edge Function with the reader's own
 * token (ADR-010), which replays the path and scores the reasons. Nothing is scored here.
 */
export async function scoreCaseStudy(slug: string, version: number, choices: CaseChoice[]): Promise<ScoreCaseResult> {
  const parsed = CaseChoicesSchema.safeParse(choices);
  if (typeof slug !== "string" || !CASE_SLUG.test(slug) || !Number.isInteger(version) || !parsed.success) {
    return { status: "invalid" };
  }
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { status: "not_configured" };
  if (session.kind === "signed_out") return { status: "signed_out" };
  const { supabase } = session;

  const submitted = await supabase.rpc("submit_case_attempt", { p_slug: slug, p_version: version, p_responses: parsed.data });
  if (submitted.error) return submitCaseFailure(submitted.error);
  const attemptId = (submitted.data as { attempt_id?: unknown } | null)?.attempt_id;
  if (typeof attemptId !== "string") return { status: "error" };
  const scored = await supabase.functions.invoke("score-attempt", { body: { kind: "case", attempt_id: attemptId } });
  if (scored.error) return { status: "error" };
  const { data } = await supabase.rpc("case_study", { p_slug: slug });
  const feedback = parseCaseFeedback(scored.data, parseCaseStudy(data)?.definition ?? null);
  return feedback ? { status: "scored", feedback } : { status: "error" };
}

/** CSE-04: saves the reader's private note on a case; an empty note deletes it. Never scored or logged. */
export async function saveCaseReflection(slug: string, body: string): Promise<SaveReflectionResult> {
  if (typeof slug !== "string" || !CASE_SLUG.test(slug) || typeof body !== "string" || body.length > 4000) {
    return { status: "invalid" };
  }
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { status: "error" };
  if (session.kind === "signed_out") return { status: "signed_out" };
  const { data, error } = await session.supabase.rpc("save_case_reflection", { p_slug: slug, p_body: body });
  if (error) return saveReflectionFailure(error);
  return { status: data ? "saved" : "deleted" };
}
