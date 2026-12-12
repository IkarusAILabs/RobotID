// Rank (progression level) computation: non-compensatory, data-driven and monotonic
// (CPF "Rank criteria"; brief §10.3; database_design.md progression_levels / user_ranks).
import {
  COMPETENCY_VALUES,
  RANK_VALUES,
  type CaseDecisionType,
  type Competency,
  type CompetencyLevelNo,
  type ConfirmedLevelNo,
  type Rank,
  type RankLevelNo,
  type RubricLevelNo,
} from "@platform/content-schema";
import type { LevelProfile } from "./levels.ts";
import { ScoringInputError } from "./weights.ts";

export interface AtLeastCountRequirement {
  readonly level: CompetencyLevelNo;
  readonly minCount: number;
  /** Competencies that must be among those at `level` or above. */
  readonly mustInclude: readonly Competency[];
}

export interface RubricCaseRequirement {
  readonly minCases: number;
  readonly minDistinctThemes: number;
  /**
   * Minimum rubric level every scored criterion of a case must reach for the case to count.
   * `undefined` = any rubric-scored case counts; `null` = threshold PENDING CALIBRATION (the rank
   * cannot be awarded until a calibrated value is supplied).
   */
  readonly minRubricLevel?: RubricLevelNo | null | undefined;
}

export interface RankCriteria {
  readonly rank: Rank;
  readonly levelNo: RankLevelNo;
  /** Entry rank: account created and orientation path started (the only rank not earned by evidence). */
  readonly requiresOrientationStarted: boolean;
  /** Minimum confirmed level in every one of the five competencies (0 = no requirement). */
  readonly allCompetenciesAtLeast: ConfirmedLevelNo;
  readonly atLeastCount: readonly AtLeastCountRequirement[];
  readonly rubricCases: RubricCaseRequirement | null;
}

export interface RankThresholdSet {
  readonly version: string;
  readonly calibrationStatus: "pending" | "calibrated";
  /** Exactly five entries, levelNo 1..5 in order. */
  readonly ranks: readonly RankCriteria[];
}

/**
 * PLACEHOLDER — PENDING CALIBRATION. Encodes the CPF rank table. Level requirements and counts are
 * taken from the spec; the rubric threshold for rank 4 ("rubric thresholds met on at least three
 * case studies across different themes") is NOT specified and is left `null`, so rank 4 cannot be
 * awarded with this set. Production values must come from scoring_rule_versions.rules_json
 * (rule_family 'progression') once the learning-design lead calibrates them.
 */
export const PLACEHOLDER_RANK_THRESHOLDS: RankThresholdSet = {
  version: "placeholder-v0",
  calibrationStatus: "pending",
  ranks: [
    {
      rank: "robotics_explorer",
      levelNo: 1,
      requiresOrientationStarted: true,
      allCompetenciesAtLeast: 0,
      atLeastCount: [],
      rubricCases: null,
    },
    {
      rank: "robotics_analyst",
      levelNo: 2,
      requiresOrientationStarted: true,
      allCompetenciesAtLeast: 1,
      atLeastCount: [],
      rubricCases: null,
    },
    {
      rank: "safety_specialist",
      levelNo: 3,
      requiresOrientationStarted: true,
      allCompetenciesAtLeast: 2,
      atLeastCount: [],
      // "first rubric-scored case study, with Safety awareness at Apply" (Apply is covered above).
      rubricCases: { minCases: 1, minDistinctThemes: 1 },
    },
    {
      rank: "systems_strategist",
      levelNo: 4,
      requiresOrientationStarted: true,
      allCompetenciesAtLeast: 2,
      atLeastCount: [{ level: 3, minCount: 3, mustInclude: ["responsible_decision_making"] }],
      rubricCases: { minCases: 3, minDistinctThemes: 3, minRubricLevel: null },
    },
    {
      rank: "responsible_ai_leader",
      levelNo: 5,
      requiresOrientationStarted: true,
      allCompetenciesAtLeast: 3,
      // Contribute is only confirmable through a human-reviewed artefact (see levels.ts).
      atLeastCount: [{ level: 4, minCount: 1, mustInclude: [] }],
      rubricCases: null,
    },
  ],
};

export interface ScoredCaseFacts {
  readonly caseId: string;
  readonly theme: CaseDecisionType;
  /** Final (capped) levels of every rubric criterion scored in the attempt. */
  readonly rubricLevels: readonly RubricLevelNo[];
}

export interface RankFacts {
  readonly orientationStarted: boolean;
  /** Confirmed levels (already merged monotonically). */
  readonly levels: LevelProfile;
  readonly scoredCases: readonly ScoredCaseFacts[];
}

export type RankCheck = { readonly met: true } | { readonly met: false; readonly pendingCalibration: boolean; readonly unmet: readonly string[] };

export function validateRankThresholds(set: RankThresholdSet): RankThresholdSet {
  if (set.ranks.length !== RANK_VALUES.length) {
    throw new ScoringInputError(`rank threshold set must define ${RANK_VALUES.length} ranks`);
  }
  set.ranks.forEach((r, i) => {
    if (r.rank !== RANK_VALUES[i] || r.levelNo !== i + 1) {
      throw new ScoringInputError(`rank ${i + 1} must be ${String(RANK_VALUES[i])} with levelNo ${i + 1}`);
    }
    for (const req of r.atLeastCount) {
      if (!Number.isInteger(req.minCount) || req.minCount < 0 || req.minCount > COMPETENCY_VALUES.length) {
        throw new ScoringInputError(`${r.rank}: atLeastCount.minCount must be 0–5`);
      }
    }
    const rc = r.rubricCases;
    if (rc !== null) {
      for (const n of [rc.minCases, rc.minDistinctThemes]) {
        if (!Number.isInteger(n) || n < 0) throw new ScoringInputError(`${r.rank}: rubric case counts must be integers ≥ 0`);
      }
    }
  });
  return set;
}

/** Evaluates one rank's criteria independently (no reference to other ranks). */
export function checkRankCriteria(criteria: RankCriteria, facts: RankFacts): RankCheck {
  const unmet: string[] = [];
  let pendingCalibration = false;

  if (criteria.requiresOrientationStarted && !facts.orientationStarted) unmet.push("orientation path not started");

  for (const c of COMPETENCY_VALUES) {
    if (facts.levels[c] < criteria.allCompetenciesAtLeast) {
      unmet.push(`${c} below level ${criteria.allCompetenciesAtLeast}`);
    }
  }

  for (const req of criteria.atLeastCount) {
    const atLevel = COMPETENCY_VALUES.filter((c) => facts.levels[c] >= req.level);
    if (atLevel.length < req.minCount) unmet.push(`fewer than ${req.minCount} competencies at level ${req.level}`);
    for (const must of req.mustInclude) {
      if (!atLevel.includes(must)) unmet.push(`${must} below level ${req.level}`);
    }
  }

  const rc = criteria.rubricCases;
  if (rc !== null) {
    if (rc.minRubricLevel === null) {
      pendingCalibration = true;
      unmet.push("rubric case threshold pending calibration");
    } else {
      const min = rc.minRubricLevel;
      const qualifying = facts.scoredCases.filter(
        (sc) => sc.rubricLevels.length > 0 && (min === undefined || sc.rubricLevels.every((l) => l >= min)),
      );
      const caseIds = new Set(qualifying.map((q) => q.caseId));
      const themes = new Set(qualifying.map((q) => q.theme));
      if (caseIds.size < rc.minCases) unmet.push(`fewer than ${rc.minCases} qualifying rubric-scored cases`);
      if (themes.size < rc.minDistinctThemes) unmet.push(`fewer than ${rc.minDistinctThemes} distinct case themes`);
    }
  }

  return unmet.length === 0 ? { met: true } : { met: false, pendingCalibration, unmet };
}

export interface RankResult {
  /** 0 = no rank yet (orientation not started). */
  readonly levelNo: 0 | RankLevelNo;
  readonly rank: Rank | null;
  /** Ranks to append to learning.user_ranks (strictly above the previous rank), in order. */
  readonly newlyAwarded: readonly Rank[];
  /** Unmet criteria of the next rank, for the RankDisplay "next rank" panel. */
  readonly next: { readonly rank: Rank; readonly unmet: readonly string[]; readonly pendingCalibration: boolean } | null;
}

/**
 * Computes the rank. Ranks are climbed in order (a rank is reached only if every rank below it is
 * also met), and the result never falls below `previousLevelNo` (ranks persist, CPF rule 7).
 */
export function computeRank(
  facts: RankFacts,
  previousLevelNo: 0 | RankLevelNo,
  thresholds: RankThresholdSet = PLACEHOLDER_RANK_THRESHOLDS,
): RankResult {
  validateRankThresholds(thresholds);
  let achieved = 0;
  for (const criteria of thresholds.ranks) {
    if (!checkRankCriteria(criteria, facts).met) break;
    achieved = criteria.levelNo;
  }
  const levelNo = Math.max(previousLevelNo, achieved) as 0 | RankLevelNo;
  const newlyAwarded: Rank[] = [];
  for (let n = previousLevelNo + 1; n <= levelNo; n += 1) newlyAwarded.push(RANK_VALUES[n - 1] as Rank);

  let next: RankResult["next"] = null;
  const following = thresholds.ranks[levelNo];
  if (following !== undefined) {
    const check = checkRankCriteria(following, facts);
    next = check.met
      ? { rank: following.rank, unmet: [], pendingCalibration: false }
      : { rank: following.rank, unmet: check.unmet, pendingCalibration: check.pendingCalibration };
  }
  return {
    levelNo,
    rank: levelNo === 0 ? null : (RANK_VALUES[levelNo - 1] as Rank),
    newlyAwarded,
    next,
  };
}
