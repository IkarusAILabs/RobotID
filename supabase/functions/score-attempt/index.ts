// score-attempt Edge Function (ADR-010; database_design.md §10.3).
//
// POST {"kind": "quiz" | "case", "attempt_id": "<uuid>"} with the reader's access token.
// 1. Verifies the token with Supabase Auth; the user id comes from the token, never the body.
// 2. In one transaction, as the database role scoring_service (SET LOCAL ROLE):
//    quiz: learning.get_scoring_bundle → @platform/scoring → learning.apply_score_result.
//    case: learning.get_case_scoring_bundle → replay with @platform/case-engine → @platform/scoring
//          → learning.apply_case_score. An impossible path is refused, never scored.
//    Then learning.get_progression_bundle → computeProgression → learning.apply_progression,
//    then learning.award_badges (confirmed levels only).
// 3. Returns {attempt_id, correct, total} (plus passed, confirmed, recheck_due_at for an assessed
//    check) or, for a case, {attempt_id, scored_at, scores}; both with newly_awarded ranks and
//    newly_awarded_badges. Re-running for a scored attempt returns the same result.
//
// The web runtime never holds scoring rights: its server action only forwards the reader's token.
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { CaseDefinitionSchema, CaseSubmissionSchema, verifySubmission } from "@platform/case-engine";
import {
  ScoringInputError,
  computeProgression,
  parseCaseScoringBundle,
  parseProgressionBundle,
  parseQuizScoringBundle,
  scoreCaseAttempt,
  scoreQuizAttempt,
  type CaseScoreResult,
} from "@platform/scoring";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const sql = postgres(env("SUPABASE_DB_URL"), { prepare: false, max: 2, idle_timeout: 20 });
const auth = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Replays the reader's path against the pinned case version, then scores the reasons selected. */
function scoreCase(raw: unknown): { ruleId: string; result: CaseScoreResult } {
  const bundle = parseCaseScoringBundle(raw);
  const definition = CaseDefinitionSchema.safeParse(bundle.definition);
  if (!definition.success) throw new ScoringInputError("stored case definition is not valid");
  const def = definition.data;
  const submission = CaseSubmissionSchema.safeParse({ caseId: def.caseId, version: def.version, responses: bundle.responses });
  if (!submission.success) throw new ScoringInputError("stored responses are not valid");
  const replayed = verifySubmission(def, submission.data);
  if (!replayed.ok) throw new ScoringInputError(`path refused at ${replayed.index}: ${replayed.error.code}`);
  return { ruleId: bundle.ruleId, result: scoreCaseAttempt(def.template, bundle.keys, submission.data.responses) };
}

/** Maps a database error ("code: text") to an HTTP status, without echoing internals. */
function dbFailure(error: unknown): Response {
  const message = error instanceof Error ? error.message : "";
  const code = /^([a-z_]+):/.exec(message)?.[1] ?? "";
  if (code === "attempt_not_found") return reply(404, { error: code });
  if (["attempt_not_submitted", "item_changed", "rule_version_mismatch", "unsupported_kind"].includes(code)) {
    return reply(409, { error: code });
  }
  console.error("score-attempt failed", message);
  return reply(500, { error: "scoring_failed" });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  const token = /^Bearer\s+(.+)$/i.exec(req.headers.get("Authorization") ?? "")?.[1];
  if (!token) return reply(401, { error: "not_signed_in" });
  const { data, error } = await auth.auth.getUser(token);
  const userId = data?.user?.id;
  if (error || !userId) return reply(401, { error: "not_signed_in" });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "invalid_request" });
  }
  const kind = (body as { kind?: unknown } | null)?.kind;
  const attemptId = (body as { attempt_id?: unknown } | null)?.attempt_id;
  if ((kind !== "quiz" && kind !== "case") || typeof attemptId !== "string" || !UUID.test(attemptId)) {
    return reply(400, { error: "invalid_request" });
  }

  try {
    const summary = await sql.begin(async (tx) => {
      await tx`set local role scoring_service`;
      let applied: unknown;
      if (kind === "case") {
        const [row] = await tx`select learning.get_case_scoring_bundle(${attemptId}::uuid, ${userId}::uuid) as bundle`;
        const { ruleId, result } = scoreCase(row?.bundle);
        const [done] = await tx`
          select learning.apply_case_score(${attemptId}::uuid, ${ruleId}::uuid,
                                           ${tx.json(JSON.parse(JSON.stringify(result)))}) as summary`;
        applied = done?.summary;
      } else {
        const [row] = await tx`select learning.get_scoring_bundle(${kind}, ${attemptId}::uuid, ${userId}::uuid) as bundle`;
        const bundle = parseQuizScoringBundle(row?.bundle);
        const result = scoreQuizAttempt(bundle);
        const [done] = await tx`
          select learning.apply_score_result(${kind}, ${attemptId}::uuid, ${bundle.rule.id}::uuid,
                                             ${tx.json(JSON.parse(JSON.stringify(result)))}) as summary`;
        applied = done?.summary;
      }

      // Levels and ranks, recomputed from the reader's evidence in the same transaction.
      const [prog] = await tx`select learning.get_progression_bundle(${userId}::uuid) as bundle`;
      const progressionBundle = parseProgressionBundle(prog?.bundle);
      const progression = computeProgression(progressionBundle);
      await tx`
        select learning.apply_progression(${userId}::uuid, ${progressionBundle.ruleId}::uuid,
                                          ${tx.json(JSON.parse(JSON.stringify(progression)))})`;

      // Core badges rest on the confirmed levels just written; re-running awards nothing new.
      const [badges] = await tx`select learning.award_badges(${userId}::uuid) as awarded`;

      return {
        ...(applied as Record<string, unknown>),
        newly_awarded: progression.newly_awarded,
        newly_awarded_badges: badges?.awarded ?? [],
      };
    });
    return reply(200, summary);
  } catch (err) {
    if (err instanceof ScoringInputError) {
      console.error("score-attempt: bundle rejected", err.message);
      return reply(422, { error: "not_scorable" });
    }
    return dbFailure(err);
  }
});
