// Special-achievement evaluation from the single authoritative criteria table in
// the internal competency and progression framework ("Special achievements", Stage 1 reconciliation).
//
// Performance only: every criterion is met by rubric levels or held-out item results, followed by a
// spaced re-check. The input types deliberately have no fields for completing, reading or viewing
// anything (including Nightmare perspectives), so consumption can never earn an achievement.
// Special achievements unlock no lens and have no rank effect (DL82, I12).
import {
  CHALLENGE_DIMENSION_VALUES,
  SPECIAL_ACHIEVEMENT_VALUES,
  type ChallengeDimension,
  type CompetencyLevelNo,
  type ConfirmedLevelNo,
  type RubricCriterion,
  type RubricLevelNo,
  type SpecialAchievement,
  type StageType,
} from "@platform/content-schema";
import { compareText } from "./rubric.ts";

export interface AttemptRubricScore {
  readonly criterion: RubricCriterion;
  /** Stage type the score was recorded against; null for attempt-level scores. */
  readonly stageType: StageType | null;
  /** Final (capped) level. */
  readonly level: RubricLevelNo;
}

/** Server-derived facts about one scored D&N seven-stage attempt. */
export interface ChallengeAttemptFacts {
  readonly attemptId: string;
  /** Identity of the D&N challenge (concept, or the flagship case); distinctness is counted on it. */
  readonly challengeId: string;
  readonly isProjectDragonfly: boolean;
  /** Attempt reached stage 7 and was scored. */
  readonly completed: boolean;
  readonly rubricScores: readonly AttemptRubricScore[];
  /** Stage 3: every prioritised application carries ≥ 1 realistic constraint and ≥ 1 excluded group is selected. */
  readonly dreamApplicationsConstrained: boolean;
  /** Stage 4 information-hazard judgement item answered correctly. */
  readonly infoHazardItemCorrect: boolean;
  /** Stage 5: every identified risk is paired with a proportionate safeguard and a named actor. */
  readonly risksPairedWithSafeguardAndActor: boolean;
  /** Stages 3–4: a foundation mapped to a beneficial and a harmful application at capability-class
   *  level, with the distinguishing governance instrument selected. */
  readonly dualUseMappingComplete: boolean;
  /** Six D&N dimension levels evidenced in this attempt. */
  readonly dimensionLevels: Readonly<Partial<Record<ChallengeDimension, ConfirmedLevelNo>>>;
}

/** Held-out stage 1–2 tier-classification result for one concept. */
export interface TierClassificationFacts {
  readonly conceptId: string;
  readonly heldOut: boolean;
  /** Accuracy in [0, 1]. */
  readonly accuracy: number;
  readonly allFictionalIdentified: boolean;
  readonly allNonFictionalLinkedToFoundation: boolean;
  /** Absolute gap between stated confidence and accuracy, in [0, 1]. */
  readonly calibrationGap: number;
}

export interface SpecialAchievementFacts {
  readonly challengeAttempts: readonly ChallengeAttemptFacts[];
  readonly tierClassifications: readonly TierClassificationFacts[];
  /** Achievements whose spaced re-check (≥ 7 days after first meeting the criteria) has passed. */
  readonly passedRechecks: readonly SpecialAchievement[];
  /** Achievements already awarded: never revoked (CPF rule 7). */
  readonly previouslyAwarded: readonly SpecialAchievement[];
}

/**
 * Parameters of the criteria table. Counts and rubric levels come from the table; thresholds the
 * table leaves unspecified ("the accuracy threshold", calibration "tolerance") are `null` =
 * PENDING CALIBRATION, so the achievement cannot be awarded until calibrated values are supplied
 * (special_achievements.criteria_json / scoring_rule_versions).
 */
export interface SpecialAchievementCriteria {
  readonly version: string;
  readonly calibrationStatus: "pending" | "calibrated";
  readonly daybreak: { readonly minChallenges: number; readonly minRubricLevel: RubricLevelNo };
  readonly lantern: { readonly minChallenges: number; readonly minRubricLevel: RubricLevelNo };
  readonly twinPaths: { readonly minConcepts: number; readonly minRubricLevel: RubricLevelNo };
  readonly signalReader: {
    readonly minConcepts: number;
    readonly minTierAccuracy: number | null;
    readonly maxCalibrationGap: number | null;
  };
  readonly tomorrowsSteward: { readonly minChallenges: number; readonly minRubricLevel: RubricLevelNo };
  readonly foresightArchitect: {
    readonly minOtherChallenges: number;
    readonly minRubricLevel: RubricLevelNo;
    readonly r7MinLevelInAtLeastOne: RubricLevelNo;
    readonly minDimensionLevel: CompetencyLevelNo;
  };
}

/**
 * Criteria table as reconciled for first-release content (CHRYSALIS challenge + Project
 * Dragonfly). Counts "rise as concepts are fully developed" — change the data, not the code.
 * calibrationStatus stays 'pending' until the learning-design lead calibrates (§19 X3).
 */
export const SPECIAL_ACHIEVEMENT_CRITERIA_V1: SpecialAchievementCriteria = {
  version: "v1",
  calibrationStatus: "pending",
  daybreak: { minChallenges: 2, minRubricLevel: 3 },
  lantern: { minChallenges: 2, minRubricLevel: 3 },
  twinPaths: { minConcepts: 2, minRubricLevel: 3 },
  signalReader: { minConcepts: 2, minTierAccuracy: null, maxCalibrationGap: null },
  tomorrowsSteward: { minChallenges: 2, minRubricLevel: 3 },
  foresightArchitect: { minOtherChallenges: 1, minRubricLevel: 3, r7MinLevelInAtLeastOne: 4, minDimensionLevel: 2 },
};

export type SpecialAchievementStatus =
  | "awarded"
  | "criteria_met_awaiting_recheck"
  | "not_met"
  | "pending_calibration";

export interface SpecialAchievementEvaluation {
  readonly achievement: SpecialAchievement;
  readonly status: SpecialAchievementStatus;
  /** Attempt ids (or concept ids for Signal Reader) that satisfy the criteria, sorted. */
  readonly qualifyingEvidence: readonly string[];
}

/** Highest level recorded for a criterion, optionally restricted to a stage type; 0 if none. */
export function criterionLevel(
  attempt: ChallengeAttemptFacts,
  criterion: RubricCriterion,
  stageType?: StageType,
): 0 | RubricLevelNo {
  let best: 0 | RubricLevelNo = 0;
  for (const s of attempt.rubricScores) {
    if (s.criterion !== criterion) continue;
    if (stageType !== undefined && s.stageType !== stageType) continue;
    if (s.level > best) best = s.level;
  }
  return best;
}

function allAtLeast(attempt: ChallengeAttemptFacts, criteria: readonly RubricCriterion[], min: number, stage?: StageType): boolean {
  return criteria.every((c) => criterionLevel(attempt, c, stage) >= min);
}

/** Distinct challenge ids among qualifying attempts, plus the qualifying attempt ids (sorted). */
function distinctQualifying(
  attempts: readonly ChallengeAttemptFacts[],
  predicate: (a: ChallengeAttemptFacts) => boolean,
): { challenges: number; attemptIds: string[] } {
  const q = attempts.filter(predicate);
  return {
    challenges: new Set(q.map((a) => a.challengeId)).size,
    attemptIds: q.map((a) => a.attemptId).sort(compareText),
  };
}

type CriteriaOutcome = { met: boolean; evidence: string[] } | "pending_calibration";

function evaluateDaybreak(f: SpecialAchievementFacts, p: SpecialAchievementCriteria["daybreak"]): CriteriaOutcome {
  const r = distinctQualifying(
    f.challengeAttempts,
    (a) => allAtLeast(a, ["R2", "R7"], p.minRubricLevel, "dream") && a.dreamApplicationsConstrained,
  );
  return { met: r.challenges >= p.minChallenges, evidence: r.attemptIds };
}

function evaluateLantern(f: SpecialAchievementFacts, p: SpecialAchievementCriteria["lantern"]): CriteriaOutcome {
  const r = distinctQualifying(
    f.challengeAttempts,
    (a) =>
      allAtLeast(a, ["R1", "R3"], p.minRubricLevel, "nightmare") &&
      a.infoHazardItemCorrect &&
      a.risksPairedWithSafeguardAndActor &&
      allAtLeast(a, ["R5"], p.minRubricLevel, "safeguards"),
  );
  return { met: r.challenges >= p.minChallenges, evidence: r.attemptIds };
}

function evaluateTwinPaths(f: SpecialAchievementFacts, p: SpecialAchievementCriteria["twinPaths"]): CriteriaOutcome {
  const r = distinctQualifying(
    f.challengeAttempts,
    (a) => a.dualUseMappingComplete && a.infoHazardItemCorrect && allAtLeast(a, ["R1", "R4"], p.minRubricLevel),
  );
  return { met: r.challenges >= p.minConcepts, evidence: r.attemptIds };
}

function evaluateSignalReader(f: SpecialAchievementFacts, p: SpecialAchievementCriteria["signalReader"]): CriteriaOutcome {
  const minAccuracy = p.minTierAccuracy;
  const maxGap = p.maxCalibrationGap;
  if (minAccuracy === null || maxGap === null) return "pending_calibration";
  const q = f.tierClassifications.filter(
    (t) =>
      t.heldOut &&
      t.accuracy >= minAccuracy &&
      t.allFictionalIdentified &&
      t.allNonFictionalLinkedToFoundation &&
      t.calibrationGap <= maxGap,
  );
  const concepts = [...new Set(q.map((t) => t.conceptId))].sort(compareText);
  return { met: concepts.length >= p.minConcepts, evidence: concepts };
}

function evaluateTomorrowsSteward(
  f: SpecialAchievementFacts,
  p: SpecialAchievementCriteria["tomorrowsSteward"],
): CriteriaOutcome {
  const r = distinctQualifying(f.challengeAttempts, (a) => allAtLeast(a, ["R4", "R6", "R7"], p.minRubricLevel, "governance"));
  return { met: r.challenges >= p.minChallenges, evidence: r.attemptIds };
}

function evaluateForesightArchitect(
  f: SpecialAchievementFacts,
  p: SpecialAchievementCriteria["foresightArchitect"],
): CriteriaOutcome {
  const candidates = f.challengeAttempts.filter((a) => a.completed && allAtLeast(a, ["R5", "R6"], p.minRubricLevel));
  const dragonfly = candidates.filter((a) => a.isProjectDragonfly);
  const others = candidates.filter((a) => !a.isProjectDragonfly);
  const otherChallenges = new Set(others.map((a) => a.challengeId)).size;
  const counted = [...dragonfly, ...others];
  const r7 = counted.some((a) => criterionLevel(a, "R7") >= p.r7MinLevelInAtLeastOne);
  const dims = CHALLENGE_DIMENSION_VALUES.every((d) =>
    counted.some((a) => (a.dimensionLevels[d] ?? 0) >= p.minDimensionLevel),
  );
  const met = dragonfly.length > 0 && otherChallenges >= p.minOtherChallenges && r7 && dims;
  return { met, evidence: counted.map((a) => a.attemptId).sort(compareText) };
}

/**
 * Evaluates all six special achievements. Deterministic; output in SPECIAL_ACHIEVEMENT_VALUES order.
 */
export function evaluateSpecialAchievements(
  facts: SpecialAchievementFacts,
  criteria: SpecialAchievementCriteria = SPECIAL_ACHIEVEMENT_CRITERIA_V1,
): SpecialAchievementEvaluation[] {
  const outcomes: Record<SpecialAchievement, CriteriaOutcome> = {
    daybreak: evaluateDaybreak(facts, criteria.daybreak),
    lantern: evaluateLantern(facts, criteria.lantern),
    twin_paths: evaluateTwinPaths(facts, criteria.twinPaths),
    signal_reader: evaluateSignalReader(facts, criteria.signalReader),
    tomorrows_steward: evaluateTomorrowsSteward(facts, criteria.tomorrowsSteward),
    foresight_architect: evaluateForesightArchitect(facts, criteria.foresightArchitect),
  };
  return SPECIAL_ACHIEVEMENT_VALUES.map((achievement) => {
    const outcome = outcomes[achievement];
    const evidence = outcome === "pending_calibration" ? [] : outcome.evidence;
    let status: SpecialAchievementStatus;
    if (facts.previouslyAwarded.includes(achievement)) status = "awarded";
    else if (outcome === "pending_calibration") status = "pending_calibration";
    else if (!outcome.met) status = "not_met";
    else status = facts.passedRechecks.includes(achievement) ? "awarded" : "criteria_met_awaiting_recheck";
    return { achievement, status, qualifyingEvidence: evidence };
  });
}
