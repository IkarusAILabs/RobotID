import { SPECIAL_ACHIEVEMENT_VALUES, type SpecialAchievement } from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import {
  SPECIAL_ACHIEVEMENT_CRITERIA_V1,
  criterionLevel,
  evaluateSpecialAchievements,
  type AttemptRubricScore,
  type ChallengeAttemptFacts,
  type SpecialAchievementCriteria,
  type SpecialAchievementFacts,
  type SpecialAchievementStatus,
  type TierClassificationFacts,
} from "../src/index.ts";

const ALL_SIX_AT_APPLY = {
  scientific_understanding: 2,
  evidence_assessment: 2,
  critical_thinking: 2,
  risk_awareness: 2,
  human_safety: 2,
  ethical_judgement: 2,
} as const;

/** A strong attempt: Proficient on every criterion at every D&N stage, all structured checks met. */
function attempt(id: string, challengeId: string, partial: Partial<ChallengeAttemptFacts> = {}): ChallengeAttemptFacts {
  const scores: AttemptRubricScore[] = [
    { criterion: "R2", stageType: "dream", level: 3 },
    { criterion: "R7", stageType: "dream", level: 3 },
    { criterion: "R1", stageType: "nightmare", level: 3 },
    { criterion: "R3", stageType: "nightmare", level: 3 },
    { criterion: "R5", stageType: "safeguards", level: 3 },
    { criterion: "R6", stageType: "safeguards", level: 3 },
    { criterion: "R4", stageType: "governance", level: 3 },
    { criterion: "R6", stageType: "governance", level: 3 },
    { criterion: "R7", stageType: "governance", level: 3 },
  ];
  return {
    attemptId: id,
    challengeId,
    isProjectDragonfly: challengeId === "dragonfly",
    completed: true,
    rubricScores: scores,
    dreamApplicationsConstrained: true,
    infoHazardItemCorrect: true,
    risksPairedWithSafeguardAndActor: true,
    dualUseMappingComplete: true,
    dimensionLevels: ALL_SIX_AT_APPLY,
    ...partial,
  };
}

function facts(partial: Partial<SpecialAchievementFacts> = {}): SpecialAchievementFacts {
  return { challengeAttempts: [], tierClassifications: [], passedRechecks: [], previouslyAwarded: [], ...partial };
}

function statusOf(f: SpecialAchievementFacts, a: SpecialAchievement, criteria?: SpecialAchievementCriteria): SpecialAchievementStatus {
  const result = evaluateSpecialAchievements(f, criteria).find((e) => e.achievement === a);
  if (result === undefined) throw new Error(`missing ${a}`);
  return result.status;
}

const TWO_CHALLENGES = [attempt("a1", "chrysalis"), attempt("a2", "dragonfly")];

describe("evaluateSpecialAchievements", () => {
  it("returns all six in a fixed order; nothing is earned from no evidence", () => {
    const result = evaluateSpecialAchievements(facts());
    expect(result.map((r) => r.achievement)).toEqual([...SPECIAL_ACHIEVEMENT_VALUES]);
    expect(result.map((r) => r.status)).toEqual([
      "not_met",
      "not_met",
      "not_met",
      "pending_calibration",
      "not_met",
      "not_met",
    ]);
  });

  it("keeps the criteria table's counts and levels as data, pending calibration", () => {
    expect(SPECIAL_ACHIEVEMENT_CRITERIA_V1.calibrationStatus).toBe("pending");
    expect(SPECIAL_ACHIEVEMENT_CRITERIA_V1.daybreak).toEqual({ minChallenges: 2, minRubricLevel: 3 });
    expect(SPECIAL_ACHIEVEMENT_CRITERIA_V1.signalReader.minTierAccuracy).toBeNull();
    expect(SPECIAL_ACHIEVEMENT_CRITERIA_V1.foresightArchitect.r7MinLevelInAtLeastOne).toBe(4);
  });

  it("requires a passed spaced re-check before awarding", () => {
    const f = facts({ challengeAttempts: TWO_CHALLENGES });
    expect(statusOf(f, "daybreak")).toBe("criteria_met_awaiting_recheck");
    expect(statusOf({ ...f, passedRechecks: ["daybreak"] }, "daybreak")).toBe("awarded");
  });

  it("counts distinct challenges, not repeated attempts", () => {
    const f = facts({ challengeAttempts: [attempt("a1", "chrysalis"), attempt("a2", "chrysalis"), attempt("a3", "chrysalis")] });
    for (const a of ["daybreak", "lantern", "twin_paths", "tomorrows_steward"] as const) {
      expect(statusOf(f, a)).toBe("not_met");
    }
  });

  it("Daybreak: R2 and R7 at Proficient in the dream stage, with constraints and excluded groups", () => {
    expect(statusOf(facts({ challengeAttempts: TWO_CHALLENGES }), "daybreak")).toBe("criteria_met_awaiting_recheck");
    const r7ElsewhereOnly = attempt("a2", "dragonfly", {
      rubricScores: [
        { criterion: "R2", stageType: "dream", level: 4 },
        { criterion: "R7", stageType: "governance", level: 4 },
      ],
    });
    expect(statusOf(facts({ challengeAttempts: [TWO_CHALLENGES[0] as ChallengeAttemptFacts, r7ElsewhereOnly] }), "daybreak")).toBe(
      "not_met",
    );
    const unconstrained = attempt("a2", "dragonfly", { dreamApplicationsConstrained: false });
    expect(statusOf(facts({ challengeAttempts: [TWO_CHALLENGES[0] as ChallengeAttemptFacts, unconstrained] }), "daybreak")).toBe(
      "not_met",
    );
  });

  it("Lantern: needs the information-hazard item correct in both challenges", () => {
    expect(statusOf(facts({ challengeAttempts: TWO_CHALLENGES }), "lantern")).toBe("criteria_met_awaiting_recheck");
    const wrong = attempt("a2", "dragonfly", { infoHazardItemCorrect: false });
    expect(statusOf(facts({ challengeAttempts: [TWO_CHALLENGES[0] as ChallengeAttemptFacts, wrong] }), "lantern")).toBe("not_met");
    const unpaired = attempt("a2", "dragonfly", { risksPairedWithSafeguardAndActor: false });
    expect(statusOf(facts({ challengeAttempts: [TWO_CHALLENGES[0] as ChallengeAttemptFacts, unpaired] }), "lantern")).toBe("not_met");
  });

  it("Twin Paths: dual-use mapping with R1 and R4 at Proficient for two concepts", () => {
    expect(statusOf(facts({ challengeAttempts: TWO_CHALLENGES }), "twin_paths")).toBe("criteria_met_awaiting_recheck");
    const noMap = attempt("a2", "dragonfly", { dualUseMappingComplete: false });
    expect(statusOf(facts({ challengeAttempts: [TWO_CHALLENGES[0] as ChallengeAttemptFacts, noMap] }), "twin_paths")).toBe("not_met");
  });

  it("Signal Reader: pending calibration until thresholds exist, then held-out accuracy for two concepts", () => {
    const tc = (conceptId: string, p: Partial<TierClassificationFacts> = {}): TierClassificationFacts => ({
      conceptId,
      heldOut: true,
      accuracy: 0.9,
      allFictionalIdentified: true,
      allNonFictionalLinkedToFoundation: true,
      calibrationGap: 0.05,
      ...p,
    });
    const f = facts({ tierClassifications: [tc("chrysalis"), tc("dragonfly")] });
    expect(statusOf(f, "signal_reader")).toBe("pending_calibration");
    const calibrated: SpecialAchievementCriteria = {
      ...SPECIAL_ACHIEVEMENT_CRITERIA_V1,
      calibrationStatus: "calibrated",
      signalReader: { minConcepts: 2, minTierAccuracy: 0.8, maxCalibrationGap: 0.1 },
    };
    expect(statusOf(f, "signal_reader", calibrated)).toBe("criteria_met_awaiting_recheck");
    const practice = facts({ tierClassifications: [tc("chrysalis"), tc("dragonfly", { heldOut: false })] });
    expect(statusOf(practice, "signal_reader", calibrated)).toBe("not_met");
    const missedFiction = facts({ tierClassifications: [tc("chrysalis"), tc("dragonfly", { allFictionalIdentified: false })] });
    expect(statusOf(missedFiction, "signal_reader", calibrated)).toBe("not_met");
    const overconfident = facts({ tierClassifications: [tc("chrysalis"), tc("dragonfly", { calibrationGap: 0.3 })] });
    expect(statusOf(overconfident, "signal_reader", calibrated)).toBe("not_met");
  });

  it("Tomorrow's Steward: R4, R6 and R7 at Proficient in the governance stage of two challenges", () => {
    expect(statusOf(facts({ challengeAttempts: TWO_CHALLENGES }), "tomorrows_steward")).toBe("criteria_met_awaiting_recheck");
    const weakR6 = attempt("a2", "dragonfly", {
      rubricScores: [
        { criterion: "R4", stageType: "governance", level: 4 },
        { criterion: "R6", stageType: "governance", level: 2 },
        { criterion: "R7", stageType: "governance", level: 4 },
      ],
    });
    expect(statusOf(facts({ challengeAttempts: [TWO_CHALLENGES[0] as ChallengeAttemptFacts, weakR6] }), "tomorrows_steward")).toBe(
      "not_met",
    );
  });

  describe("Foresight Architect", () => {
    const advancedR7 = (a: ChallengeAttemptFacts): ChallengeAttemptFacts => ({
      ...a,
      rubricScores: [...a.rubricScores, { criterion: "R7", stageType: null, level: 4 }],
    });

    it("needs Project Dragonfly plus one other challenge, R7 Advanced once, and all six dimensions at Apply", () => {
      const f = facts({ challengeAttempts: [attempt("a1", "chrysalis"), advancedR7(attempt("a2", "dragonfly"))] });
      expect(statusOf(f, "foresight_architect")).toBe("criteria_met_awaiting_recheck");
    });

    it("is not met without Project Dragonfly", () => {
      const f = facts({ challengeAttempts: [advancedR7(attempt("a1", "chrysalis")), attempt("a2", "swarm")] });
      expect(statusOf(f, "foresight_architect")).toBe("not_met");
    });

    it("is not met without an Advanced R7", () => {
      expect(statusOf(facts({ challengeAttempts: TWO_CHALLENGES }), "foresight_architect")).toBe("not_met");
    });

    it("is not met if a dimension is below Apply in every counted attempt", () => {
      const lowSafety = { ...ALL_SIX_AT_APPLY, human_safety: 1 } as const;
      const f = facts({
        challengeAttempts: [
          attempt("a1", "chrysalis", { dimensionLevels: lowSafety }),
          advancedR7(attempt("a2", "dragonfly", { dimensionLevels: lowSafety })),
        ],
      });
      expect(statusOf(f, "foresight_architect")).toBe("not_met");
    });

    it("is not met from incomplete attempts", () => {
      const f = facts({
        challengeAttempts: [attempt("a1", "chrysalis", { completed: false }), advancedR7(attempt("a2", "dragonfly"))],
      });
      expect(statusOf(f, "foresight_architect")).toBe("not_met");
    });
  });

  it("never revokes an achievement already awarded", () => {
    expect(statusOf(facts({ previouslyAwarded: ["lantern"] }), "lantern")).toBe("awarded");
  });

  it("ignores any consumption data smuggled into the facts (performance only)", () => {
    const withViews = {
      ...facts(),
      nightmaresViewed: 500,
      pagesRead: 10_000,
      challengeAttempts: [{ ...attempt("a1", "chrysalis", { rubricScores: [] }), timeOnPageSeconds: 99_999 }],
    };
    const smuggled: SpecialAchievementFacts = withViews;
    expect(evaluateSpecialAchievements(smuggled).filter((r) => r.status === "awarded")).toEqual([]);
    expect(evaluateSpecialAchievements(smuggled).filter((r) => r.status === "criteria_met_awaiting_recheck")).toEqual([]);
  });

  it("is deterministic and order-independent", () => {
    const f = facts({ challengeAttempts: [attempt("b", "dragonfly"), attempt("a", "chrysalis")] });
    const g = facts({ challengeAttempts: [attempt("a", "chrysalis"), attempt("b", "dragonfly")] });
    expect(evaluateSpecialAchievements(f)).toEqual(evaluateSpecialAchievements(g));
  });

  it("criterionLevel takes the best score, optionally per stage", () => {
    const a = attempt("a", "c");
    expect(criterionLevel(a, "R7")).toBe(3);
    expect(criterionLevel(a, "R7", "dream")).toBe(3);
    expect(criterionLevel(a, "R7", "nightmare")).toBe(0);
  });
});
