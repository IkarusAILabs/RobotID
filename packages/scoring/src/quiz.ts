// Quiz attempt scoring for the score-attempt Edge Function (ADR-010; database_design.md §10.3).
// Input is the JSON returned by learning.get_scoring_bundle; output is the p_result accepted by
// learning.apply_score_result. Practice gives feedback only and never creates evidence (CPF rule 3);
// an assessed check (purpose retrieval_check, held-out items) also reports whether it was passed.
import { QUIZ_PURPOSE_VALUES, type QuizPurpose } from "@platform/content-schema";
import { scoreKeyedChoice } from "./items.ts";
import { ScoringInputError } from "./weights.ts";

/** Practice quizzes (content.scoring_rule_versions). */
export const QUIZ_KEYED_RULE = { family: "quiz_keyed", version: "quiz-keyed-v1" } as const;
/** Assessed checks on held-out items; the pass ratio comes from the rule's rules_json. */
export const QUIZ_HELD_OUT_RULE = { family: "quiz_keyed", version: "quiz-held-out-v1" } as const;

export interface QuizBundleAnswer {
  readonly questionId: string;
  readonly selectedOptionIds: readonly string[];
  readonly correctOptionIds: readonly string[];
}

export interface QuizScoringBundle {
  readonly attemptId: string;
  readonly purpose: QuizPurpose;
  readonly rule: {
    readonly id: string;
    readonly family: string;
    readonly version: string;
    readonly rules: Readonly<Record<string, unknown>>;
  };
  readonly answers: readonly QuizBundleAnswer[];
}

/** Matches learning.apply_score_result's p_result (snake_case, as stored). */
export interface QuizScoreResult {
  readonly answers: readonly { readonly question_id: string; readonly is_correct: boolean }[];
  /** Assessed checks only. */
  readonly outcome?: { readonly passed: boolean };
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
    rule: {
      id: str(rule.id, "rule.id"),
      family: str(rule.family, "rule.family"),
      version: str(rule.version, "rule.version"),
      rules: isRecord(rule.rules) ? rule.rules : {},
    },
    answers,
  };
}

function sameRule(bundle: QuizScoringBundle, rule: { family: string; version: string }): boolean {
  return bundle.rule.family === rule.family && bundle.rule.version === rule.version;
}

/** The pass ratio of quiz-held-out-v1: a number in (0, 1]. */
export function passRatio(rules: Readonly<Record<string, unknown>>): number {
  const r = rules.pass_ratio;
  if (typeof r !== "number" || !Number.isFinite(r) || r <= 0 || r > 1) {
    throw new ScoringInputError("rules.pass_ratio must be a number in (0, 1]");
  }
  return r;
}

/**
 * Scores a quiz attempt: keyed-choice correctness for every answer; for an assessed check, also
 * passed = correct / total ≥ pass ratio. Pre- and post-tests are not scored by these rule versions.
 */
export function scoreQuizAttempt(bundle: QuizScoringBundle): QuizScoreResult {
  if (bundle.purpose === "practice") {
    if (!sameRule(bundle, QUIZ_KEYED_RULE)) {
      throw new ScoringInputError(`unsupported rule ${bundle.rule.family}/${bundle.rule.version} for practice`);
    }
  } else if (bundle.purpose === "retrieval_check") {
    if (!sameRule(bundle, QUIZ_HELD_OUT_RULE)) {
      throw new ScoringInputError(`unsupported rule ${bundle.rule.family}/${bundle.rule.version} for an assessed check`);
    }
  } else {
    throw new ScoringInputError(`quiz purpose ${bundle.purpose} is not scored by these rule versions`);
  }

  const seen = new Set<string>();
  const answers = bundle.answers.map((a) => {
    if (seen.has(a.questionId)) throw new ScoringInputError(`question ${a.questionId} appears twice`);
    seen.add(a.questionId);
    return { question_id: a.questionId, is_correct: scoreKeyedChoice(a.selectedOptionIds, a.correctOptionIds) };
  });
  if (bundle.purpose === "practice") return { answers };

  const ratio = passRatio(bundle.rule.rules);
  const correct = answers.filter((a) => a.is_correct).length;
  return { answers, outcome: { passed: correct >= answers.length * ratio } };
}
