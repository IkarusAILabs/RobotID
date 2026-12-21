// Levels and ranks for the score-attempt Edge Function (ADR-010; database_design.md §10.3
// learning.compute_progression). Input is learning.get_progression_bundle; output is the p_result
// of learning.apply_progression, which re-checks that levels are backed by confirmed evidence.
import {
  CASE_DECISION_TYPE_VALUES,
  COMPETENCY_VALUES,
  EVIDENCE_SOURCE_KIND_VALUES,
  EVIDENCE_STATUS_VALUES,
  type CaseDecisionType,
  type Competency,
  type CompetencyLevelNo,
  type ConfirmedLevelNo,
  type EvidenceSourceKind,
  type EvidenceStatus,
  type Rank,
  type RankLevelNo,
  type RubricLevelNo,
} from "@platform/content-schema";
import { confirmedLevelsFromEvidence, emptyLevelProfile, mergeLevelsMonotonic, type EvidenceRow, type LevelProfile } from "./levels.ts";
import { PLACEHOLDER_RANK_THRESHOLDS, computeRank, type RankThresholdSet, type ScoredCaseFacts } from "./ranks.ts";
import { ScoringInputError } from "./weights.ts";

export const PROGRESSION_RULE = { family: "progression", version: PLACEHOLDER_RANK_THRESHOLDS.version } as const;

export interface ProgressionBundle {
  readonly userId: string;
  readonly ruleId: string;
  readonly ruleVersion: string;
  readonly orientationStarted: boolean;
  readonly previousRankLevelNo: 0 | RankLevelNo;
  readonly previousLevels: LevelProfile;
  readonly evidence: readonly EvidenceRow[];
  readonly scoredCases: readonly ScoredCaseFacts[];
}

/** Matches learning.apply_progression's p_result. */
export interface ProgressionResult {
  readonly levels: Readonly<Record<Competency, ConfirmedLevelNo>>;
  readonly newly_awarded: readonly Rank[];
  readonly rank_level_no: 0 | RankLevelNo;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function intIn<T extends number>(value: unknown, min: number, max: number, field: string): T {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new ScoringInputError(`${field} must be a whole number from ${min} to ${max}`);
  }
  return value as T;
}

function competency(value: unknown, field: string): Competency {
  if (typeof value !== "string" || !(COMPETENCY_VALUES as readonly string[]).includes(value)) {
    throw new ScoringInputError(`${field} is not a competency`);
  }
  return value as Competency;
}

/** Validates the JSON from learning.get_progression_bundle. */
export function parseProgressionBundle(raw: unknown): ProgressionBundle {
  if (!isRecord(raw) || !isRecord(raw.rule)) throw new ScoringInputError("not a progression bundle");
  if (typeof raw.user_id !== "string" || typeof raw.rule.id !== "string" || typeof raw.rule.version !== "string") {
    throw new ScoringInputError("progression bundle needs user_id and rule");
  }
  if (typeof raw.orientation_started !== "boolean") throw new ScoringInputError("orientation_started must be a boolean");
  const previousRankLevelNo = intIn<0 | RankLevelNo>(raw.previous_rank_level_no, 0, 5, "previous_rank_level_no");

  const previousLevels = emptyLevelProfile();
  if (!isRecord(raw.previous_levels)) throw new ScoringInputError("previous_levels must be an object");
  for (const [code, level] of Object.entries(raw.previous_levels)) {
    previousLevels[competency(code, "previous_levels key")] = intIn<ConfirmedLevelNo>(level, 0, 4, `previous_levels.${code}`);
  }

  if (!Array.isArray(raw.evidence)) throw new ScoringInputError("evidence must be an array");
  const evidence = raw.evidence.map((e, i): EvidenceRow => {
    if (!isRecord(e)) throw new ScoringInputError(`evidence[${i}] must be an object`);
    if (typeof e.source_kind !== "string" || !(EVIDENCE_SOURCE_KIND_VALUES as readonly string[]).includes(e.source_kind)) {
      throw new ScoringInputError(`evidence[${i}].source_kind is not valid`);
    }
    if (typeof e.status !== "string" || !(EVIDENCE_STATUS_VALUES as readonly string[]).includes(e.status)) {
      throw new ScoringInputError(`evidence[${i}].status is not valid`);
    }
    if (typeof e.is_held_out !== "boolean") throw new ScoringInputError(`evidence[${i}].is_held_out must be a boolean`);
    return {
      competency: competency(e.competency, `evidence[${i}].competency`),
      levelNo: intIn<CompetencyLevelNo>(e.level_no, 1, 4, `evidence[${i}].level_no`),
      sourceKind: e.source_kind as EvidenceSourceKind,
      isHeldOut: e.is_held_out,
      status: e.status as EvidenceStatus,
    };
  });

  // Absent until migration 20261231000001 is applied.
  const rawCases = raw.scored_cases ?? [];
  if (!Array.isArray(rawCases)) throw new ScoringInputError("scored_cases must be an array");
  const scoredCases = rawCases.map((c, i): ScoredCaseFacts => {
    if (!isRecord(c) || typeof c.case_id !== "string") throw new ScoringInputError(`scored_cases[${i}] needs case_id`);
    if (typeof c.theme !== "string" || !(CASE_DECISION_TYPE_VALUES as readonly string[]).includes(c.theme)) {
      throw new ScoringInputError(`scored_cases[${i}].theme is not valid`);
    }
    if (!Array.isArray(c.rubric_levels)) throw new ScoringInputError(`scored_cases[${i}].rubric_levels must be an array`);
    return {
      caseId: c.case_id,
      theme: c.theme as CaseDecisionType,
      rubricLevels: c.rubric_levels.map((l) => intIn<RubricLevelNo>(l, 1, 4, `scored_cases[${i}].rubric_levels`)),
    };
  });

  return {
    userId: raw.user_id,
    ruleId: raw.rule.id,
    ruleVersion: raw.rule.version,
    orientationStarted: raw.orientation_started,
    previousRankLevelNo,
    previousLevels,
    evidence,
    scoredCases,
  };
}

/**
 * Confirmed levels (never below the previous ones) and ranks newly met, climbed in order and never
 * lost (CPF rule 7). Scored cases count only towards ranks that ask for them, never towards a level.
 */
export function computeProgression(
  bundle: ProgressionBundle,
  thresholds: RankThresholdSet = PLACEHOLDER_RANK_THRESHOLDS,
): ProgressionResult {
  if (bundle.ruleVersion !== thresholds.version) {
    throw new ScoringInputError(`progression rule ${bundle.ruleVersion} does not match thresholds ${thresholds.version}`);
  }
  const levels = mergeLevelsMonotonic(bundle.previousLevels, confirmedLevelsFromEvidence(bundle.evidence));
  const rank = computeRank(
    { orientationStarted: bundle.orientationStarted, levels, scoredCases: bundle.scoredCases },
    bundle.previousRankLevelNo,
    thresholds,
  );
  return { levels, newly_awarded: rank.newlyAwarded, rank_level_no: rank.levelNo };
}
