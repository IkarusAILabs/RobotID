// Case-study scoring for the score-attempt Edge Function (ADR-010; CPF rule 5). Input is
// learning.get_case_scoring_bundle after @platform/case-engine has replayed the reader's path;
// output is the p_result of learning.apply_case_score. Which option was chosen is never an input.
import {
  CaseTemplateSchema,
  RubricCriterionSchema,
  type CaseTemplate,
  type RubricCap,
  type RubricCriterion,
  type RubricLevelNo,
} from "@platform/content-schema";
import { scoreRubric, type CriterionLevelRule, type CriterionScoringKey } from "./rubric.ts";
import { ScoringInputError } from "./weights.ts";

export const CASE_RUBRIC_RULE = { family: "case_structured", version: "case-rubric-v1" } as const;

export interface CaseScoringBundle {
  readonly attemptId: string;
  readonly ruleId: string;
  /** Parsed and replayed by the caller with @platform/case-engine. */
  readonly definition: unknown;
  readonly responses: unknown;
  readonly keys: readonly CriterionScoringKey[];
}

/** One stage the reader reached, with the reasons they selected there. */
export interface VisitedStage {
  readonly stageId: string;
  readonly selectedItemIds: readonly string[];
}

/** Matches learning.apply_case_score's p_result. */
export interface CaseScoreResult {
  readonly scores: readonly {
    readonly criterion: RubricCriterion;
    readonly stage_id: string;
    readonly level: RubricLevelNo;
    readonly cap: RubricCap;
    readonly acceptable_selected: number;
    readonly unacceptable_selected: number;
  }[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function ids(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
    throw new ScoringInputError(`${field} must be a list of ids`);
  }
  return value as string[];
}

function levelRule(value: unknown, field: string): CriterionLevelRule {
  if (!isRecord(value)) throw new ScoringInputError(`${field} must be an object`);
  const { level, minAcceptableSelected, maxUnacceptableSelected, requiredItemIds } = value;
  if (level !== 2 && level !== 3 && level !== 4) throw new ScoringInputError(`${field}.level must be 2, 3 or 4`);
  if (typeof minAcceptableSelected !== "number") throw new ScoringInputError(`${field}.minAcceptableSelected must be a number`);
  if (maxUnacceptableSelected !== undefined && maxUnacceptableSelected !== null && typeof maxUnacceptableSelected !== "number") {
    throw new ScoringInputError(`${field}.maxUnacceptableSelected must be a number`);
  }
  return {
    level,
    minAcceptableSelected,
    maxUnacceptableSelected,
    requiredItemIds: requiredItemIds === undefined ? undefined : ids(requiredItemIds, `${field}.requiredItemIds`),
  };
}

/** Validates a stored scoring key ([{criterion, stageId, candidateItemIds, acceptableItemIds, levelRules}]). */
export function parseCaseScoringKeys(raw: unknown): CriterionScoringKey[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new ScoringInputError("scoring_key must be a non-empty array");
  return raw.map((k, i): CriterionScoringKey => {
    const field = `scoring_key[${i}]`;
    if (!isRecord(k)) throw new ScoringInputError(`${field} must be an object`);
    const criterion = RubricCriterionSchema.safeParse(k.criterion);
    if (!criterion.success) throw new ScoringInputError(`${field}.criterion is not valid`);
    if (typeof k.stageId !== "string") throw new ScoringInputError(`${field}.stageId is required`);
    if (!Array.isArray(k.levelRules)) throw new ScoringInputError(`${field}.levelRules must be an array`);
    return {
      criterion: criterion.data,
      stageId: k.stageId,
      candidateItemIds: ids(k.candidateItemIds, `${field}.candidateItemIds`),
      acceptableItemIds: ids(k.acceptableItemIds, `${field}.acceptableItemIds`),
      levelRules: k.levelRules.map((r, j) => levelRule(r, `${field}.levelRules[${j}]`)),
    };
  });
}

/** Validates the JSON from learning.get_case_scoring_bundle. */
export function parseCaseScoringBundle(raw: unknown): CaseScoringBundle {
  if (!isRecord(raw) || raw.kind !== "case" || !isRecord(raw.rule)) throw new ScoringInputError("not a case scoring bundle");
  if (typeof raw.attempt_id !== "string" || typeof raw.rule.id !== "string") {
    throw new ScoringInputError("case bundle needs attempt_id and rule.id");
  }
  if (raw.rule.family !== CASE_RUBRIC_RULE.family || raw.rule.version !== CASE_RUBRIC_RULE.version) {
    throw new ScoringInputError(`unsupported case rule ${String(raw.rule.family)}/${String(raw.rule.version)}`);
  }
  return {
    attemptId: raw.attempt_id,
    ruleId: raw.rule.id,
    definition: raw.definition,
    responses: raw.responses,
    keys: parseCaseScoringKeys(raw.scoring_key),
  };
}

/**
 * One rubric level for each criterion keyed to a stage on the reader's path. A stage the path did
 * not reach is not scored, so no branch is penalised. A key sees only its own stage's selections.
 */
export function scoreCaseAttempt(
  template: CaseTemplate,
  keys: readonly CriterionScoringKey[],
  path: readonly VisitedStage[],
): CaseScoreResult {
  CaseTemplateSchema.parse(template);
  const visited = new Map(path.map((s) => [s.stageId, s.selectedItemIds]));
  const reached = keys.filter((k) => k.stageId !== null && visited.has(k.stageId));
  if (reached.length === 0) throw new ScoringInputError("no scored stage on this path");
  const scores = reached.flatMap((key) =>
    scoreRubric({ template, keys: [key], selectedItemIds: visited.get(key.stageId ?? "") ?? [] }),
  );
  const seen = new Set(scores.map((s) => `${s.criterion}|${s.stageId}`));
  if (seen.size !== scores.length) throw new ScoringInputError("duplicate scoring key for a criterion and stage");
  return {
    scores: scores.map((s) => ({
      criterion: s.criterion,
      stage_id: s.stageId ?? "",
      level: s.level,
      cap: s.cap,
      acceptable_selected: s.acceptableSelected,
      unacceptable_selected: s.unacceptableSelected,
    })),
  };
}
