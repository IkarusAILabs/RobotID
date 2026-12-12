import {
  CASE_DECISION_TYPE_VALUES,
  COMPETENCY_VALUES,
  type ConfirmedLevelNo,
  type RankLevelNo,
  type RubricLevelNo,
} from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import {
  PLACEHOLDER_RANK_THRESHOLDS,
  ScoringInputError,
  computeRank,
  emptyLevelProfile,
  validateRankThresholds,
  type LevelProfile,
  type RankCriteria,
  type RankFacts,
  type RankThresholdSet,
  type ScoredCaseFacts,
} from "../src/index.ts";
import { RUNS, mulberry32, pick, randInt } from "./prng.ts";

/** Test-only calibrated copy of the placeholder: rank 4 needs Proficient on every criterion. */
const CALIBRATED: RankThresholdSet = {
  version: "test-calibrated",
  calibrationStatus: "calibrated",
  ranks: PLACEHOLDER_RANK_THRESHOLDS.ranks.map((r): RankCriteria =>
    r.levelNo === 4 && r.rubricCases !== null ? { ...r, rubricCases: { ...r.rubricCases, minRubricLevel: 3 } } : r,
  ),
};

function levels(all: ConfirmedLevelNo, overrides: Partial<LevelProfile> = {}): LevelProfile {
  const p = emptyLevelProfile();
  for (const c of COMPETENCY_VALUES) p[c] = all;
  return { ...p, ...overrides };
}

const CASES: readonly ScoredCaseFacts[] = [
  { caseId: "c1", theme: "oversight", rubricLevels: [3, 3, 4] },
  { caseId: "c2", theme: "safety", rubricLevels: [3, 4] },
  { caseId: "c3", theme: "procurement", rubricLevels: [4, 3, 3] },
];

function facts(partial: Partial<RankFacts> = {}): RankFacts {
  return { orientationStarted: true, levels: levels(0), scoredCases: [], ...partial };
}

describe("computeRank", () => {
  it("has no rank before the orientation path starts", () => {
    const r = computeRank(facts({ orientationStarted: false }), 0);
    expect(r.levelNo).toBe(0);
    expect(r.rank).toBeNull();
    expect(r.next?.rank).toBe("robotics_explorer");
  });

  it("awards Robotics Explorer on entry", () => {
    expect(computeRank(facts(), 0)).toMatchObject({ levelNo: 1, rank: "robotics_explorer", newlyAwarded: ["robotics_explorer"] });
  });

  it("awards Robotics Analyst for Recognise in all five", () => {
    expect(computeRank(facts({ levels: levels(1) }), 1).rank).toBe("robotics_analyst");
    expect(computeRank(facts({ levels: levels(1, { safety_awareness: 0 }) }), 1).rank).toBe("robotics_explorer");
  });

  it("awards Safety Specialist for Apply in all five plus a rubric-scored case", () => {
    expect(computeRank(facts({ levels: levels(2) }), 0).rank).toBe("robotics_analyst");
    const r = computeRank(facts({ levels: levels(2), scoredCases: [CASES[0] as ScoredCaseFacts] }), 0);
    expect(r.rank).toBe("safety_specialist");
    expect(r.newlyAwarded).toEqual(["robotics_explorer", "robotics_analyst", "safety_specialist"]);
  });

  it("is non-compensatory: Contribute in one dimension cannot buy a rank", () => {
    const r = computeRank(facts({ levels: levels(0, { scientific_understanding: 4 }) }), 0);
    expect(r.rank).toBe("robotics_explorer");
    expect(r.next?.unmet.length).toBeGreaterThan(0);
  });

  it("leaves Systems Strategist pending calibration with the placeholder thresholds", () => {
    const f = facts({
      levels: levels(2, { responsible_decision_making: 3, safety_awareness: 3, critical_thinking: 3 }),
      scoredCases: CASES,
    });
    const r = computeRank(f, 0);
    expect(PLACEHOLDER_RANK_THRESHOLDS.calibrationStatus).toBe("pending");
    expect(r.rank).toBe("safety_specialist");
    expect(r.next).toMatchObject({ rank: "systems_strategist", pendingCalibration: true });
  });

  it("awards Systems Strategist with calibrated thresholds (Decide ≥ 3 incl. RDM, 3 themed cases)", () => {
    const decided = levels(2, { responsible_decision_making: 3, safety_awareness: 3, critical_thinking: 3 });
    expect(computeRank(facts({ levels: decided, scoredCases: CASES }), 0, CALIBRATED).rank).toBe("systems_strategist");
    // Without responsible decision-making at Decide.
    const noRdm = levels(2, { scientific_understanding: 3, safety_awareness: 3, critical_thinking: 3 });
    expect(computeRank(facts({ levels: noRdm, scoredCases: CASES }), 0, CALIBRATED).rank).toBe("safety_specialist");
    // Cases in only two distinct themes.
    const twoThemes = CASES.map((c) => ({ ...c, theme: c.caseId === "c3" ? ("oversight" as const) : c.theme }));
    expect(computeRank(facts({ levels: decided, scoredCases: twoThemes }), 0, CALIBRATED).rank).toBe("safety_specialist");
    // A case below the rubric threshold does not count.
    const weak = CASES.map((c) => (c.caseId === "c2" ? { ...c, rubricLevels: [2, 4] as RubricLevelNo[] } : c));
    expect(computeRank(facts({ levels: decided, scoredCases: weak }), 0, CALIBRATED).rank).toBe("safety_specialist");
  });

  it("awards Responsible AI Leader for Decide in all five and Contribute in one", () => {
    const f = facts({ levels: levels(3, { safety_awareness: 4 }), scoredCases: CASES });
    expect(computeRank(f, 0, CALIBRATED).rank).toBe("responsible_ai_leader");
    expect(computeRank(f, 0, CALIBRATED).next).toBeNull();
    expect(computeRank(facts({ levels: levels(3), scoredCases: CASES }), 0, CALIBRATED).rank).toBe("systems_strategist");
  });

  it("never decreases (ranks persist)", () => {
    const r = computeRank(facts({ orientationStarted: false }), 3);
    expect(r.levelNo).toBe(3);
    expect(r.rank).toBe("safety_specialist");
    expect(r.newlyAwarded).toEqual([]);
    expect(r.next?.rank).toBe("systems_strategist");
  });

  it("rejects malformed threshold sets", () => {
    expect(() => validateRankThresholds({ ...CALIBRATED, ranks: CALIBRATED.ranks.slice(1) })).toThrow(ScoringInputError);
    expect(() => validateRankThresholds({ ...CALIBRATED, ranks: [...CALIBRATED.ranks].reverse() })).toThrow(ScoringInputError);
  });

  it("is monotonic in previous rank and in levels (property)", () => {
    const rand = mulberry32(31337);
    const levelValues: readonly ConfirmedLevelNo[] = [0, 1, 2, 3, 4];
    const rubricValues: readonly RubricLevelNo[] = [1, 2, 3, 4];
    for (let run = 0; run < RUNS; run += 1) {
      const lv = emptyLevelProfile();
      for (const c of COMPETENCY_VALUES) lv[c] = pick(rand, levelValues);
      const scoredCases: ScoredCaseFacts[] = Array.from({ length: randInt(rand, 0, 5) }, (_, i) => ({
        caseId: `c${i}`,
        theme: pick(rand, CASE_DECISION_TYPE_VALUES),
        rubricLevels: Array.from({ length: randInt(rand, 1, 4) }, () => pick(rand, rubricValues)),
      }));
      const f = facts({ orientationStarted: rand() < 0.9, levels: lv, scoredCases });
      const previous = randInt(rand, 0, 5) as 0 | RankLevelNo;
      const r = computeRank(f, previous, CALIBRATED);
      expect(r.levelNo).toBeGreaterThanOrEqual(previous);
      expect(r.newlyAwarded.length).toBe(r.levelNo - previous);
      expect(computeRank(f, previous, CALIBRATED)).toEqual(r);

      // Raising any level never lowers the rank.
      const up = { ...lv };
      const c = pick(rand, COMPETENCY_VALUES);
      up[c] = Math.min(4, up[c] + 1) as ConfirmedLevelNo;
      expect(computeRank({ ...f, levels: up }, previous, CALIBRATED).levelNo).toBeGreaterThanOrEqual(r.levelNo);

      // Placeholder thresholds are never more generous than calibrated ones here.
      expect(computeRank(f, previous).levelNo).toBeLessThanOrEqual(r.levelNo);
    }
  });
});
