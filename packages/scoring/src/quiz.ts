// Quiz attempt scoring for the score-attempt Edge Function (ADR-010; database_design.md §10.3).
// Input is the JSON returned by learning.get_scoring_bundle; output is the p_result accepted by
// learning.apply_score_result. Practice gives feedback only and never creates evidence (CPF rule 3).
import { QUIZ_PURPOSE_VALUES, type QuizPurpose } from "@platform/content-schema";
import { scoreKeyedChoice } from "./items.ts";
import { ScoringInputError } from "./weights.ts";

/** The rule version this package implements for keyed quizzes (content.scoring_rule_versions). */
export const QUIZ_KEYED_RULE = { family: "quiz_keyed", version: "quiz-keyed-v1" } as const;

export interface QuizBundleAnswer {
  readonly questionId: string;
  readonly selectedOptionIds: readonly string[];
  readonly correctOptionIds: readonly string[];
}

export interface QuizScoringBundle {
  readonly attemptId: string;
  readonly purpose: QuizPurpose;
  readonly rule: { readonly id: string; readonly family: string; readonly version: string };
  readonly answers: readonly QuizBundleAnswer[];
}

/** Matches learning.apply_score_result's p_result (snake_case, as stored). */
export interface QuizScoreResult {
  readonly answers: readonly { readonly question_id: string; readonly is_correct: boolean }[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0) throw new ScoringInputError(`bundle field ${field} must be a string`);
  return value;
}

function strArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) throw new ScoringInputError(`bundle field ${field} must be an array`);
  return value.map((v, i) => str(v, `${field}[${i}]`));
}

/** Validates the JSON from learning.get_scoring_bundle('quiz', …). */
export function parseQuizScoringBundle(raw: unknown): QuizScoringBundle {
  if (!isRecord(raw) || raw.kind !== "quiz") throw new ScoringInputError("not a quiz scoring bundle");
  const purpose = str(raw.purpose, "purpose");
  if (!(QUIZ_PURPOSE_VALUES as readonly string[]).includes(purpose)) {
    throw new ScoringInputError(`unknown quiz purpose ${purpose}`);
  }
  const rule = raw.rule;
  if (!isRecord(rule)) throw new ScoringInputError("bundle field rule must be an object");
  if (!Array.isArray(raw.answers) || raw.answers.length === 0) {
    throw new ScoringInputError("bundle field answers must be a non-empty array");
  }
  const answers = raw.answers.map((a, i): QuizBundleAnswer => {
    if (!isRecord(a)) throw new ScoringInputError(`answers[${i}] must be an object`);
    return {
      questionId: str(a.question_id, `answers[${i}].question_id`),
      selectedOptionIds: strArray(a.selected_option_ids, `answers[${i}].selected_option_ids`),
      correctOptionIds: strArray(a.correct_option_ids, `answers[${i}].correct_option_ids`),
    };
  });
  return {
    attemptId: str(raw.attempt_id, "attempt_id"),
    purpose: purpose as QuizPurpose,
    rule: { id: str(rule.id, "rule.id"), family: str(rule.family, "rule.family"), version: str(rule.version, "rule.version") },
    answers,
  };
}

/**
 * Scores a quiz attempt with the keyed-choice rule. Only practice attempts are scored in this
 * rule version: held-out attempts also create competency evidence, which needs item banks and
 * the progression functions that are not built yet.
 */
export function scoreQuizAttempt(bundle: QuizScoringBundle): QuizScoreResult {
  if (bundle.rule.family !== QUIZ_KEYED_RULE.family || bundle.rule.version !== QUIZ_KEYED_RULE.version) {
    throw new ScoringInputError(`unsupported rule ${bundle.rule.family}/${bundle.rule.version}`);
  }
  if (bundle.purpose !== "practice") {
    throw new ScoringInputError(`quiz purpose ${bundle.purpose} is not scored by ${QUIZ_KEYED_RULE.version}`);
  }
  const seen = new Set<string>();
  return {
    answers: bundle.answers.map((a) => {
      if (seen.has(a.questionId)) throw new ScoringInputError(`question ${a.questionId} appears twice`);
      seen.add(a.questionId);
      return { question_id: a.questionId, is_correct: scoreKeyedChoice(a.selectedOptionIds, a.correctOptionIds) };
    }),
  };
}
