import {
  CHALLENGE_DIMENSION_VALUES,
  COMPETENCY_VALUES,
  type ChallengeDimension,
  type Competency,
  type ConfirmedLevelNo,
} from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import {
  confirmedLevelsFromEvidence,
  emptyLevelProfile,
  evidenceCountsTowardLevel,
  mergeLevelsMonotonic,
  rollUpChallengeDimensions,
  type EvidenceRow,
} from "../src/index.ts";
import { RUNS, mulberry32, pick } from "./prng.ts";

const LEVELS: readonly ConfirmedLevelNo[] = [0, 1, 2, 3, 4];

describe("rollUpChallengeDimensions (six → five, DL80)", () => {
  it("passes 1:1 dimensions straight through", () => {
    expect(
      rollUpChallengeDimensions({
        scientific_understanding: 3,
        evidence_assessment: 2,
        critical_thinking: 1,
        ethical_judgement: 4,
      }),
    ).toEqual({
      scientific_understanding: 3,
      evidence_assessment: 2,
      critical_thinking: 1,
      responsible_decision_making: 4,
    });
  });

  it("requires both risk awareness and human safety for safety awareness", () => {
    expect(rollUpChallengeDimensions({ risk_awareness: 3, human_safety: 2 })).toEqual({ safety_awareness: 2 });
    expect(rollUpChallengeDimensions({ risk_awareness: 4, human_safety: 4 })).toEqual({ safety_awareness: 4 });
    expect(rollUpChallengeDimensions({ risk_awareness: 4 })).toEqual({ safety_awareness: 0 });
    expect(rollUpChallengeDimensions({ human_safety: 3 })).toEqual({ safety_awareness: 0 });
    expect(rollUpChallengeDimensions({})).toEqual({});
  });

  it("safety awareness never exceeds either member (property)", () => {
    const rand = mulberry32(7);
    for (let run = 0; run < RUNS; run += 1) {
      const dims: Partial<Record<ChallengeDimension, ConfirmedLevelNo>> = {};
      for (const d of CHALLENGE_DIMENSION_VALUES) if (rand() < 0.8) dims[d] = pick(rand, LEVELS);
      const out = rollUpChallengeDimensions(dims);
      const sa = out.safety_awareness;
      if (dims.risk_awareness === undefined && dims.human_safety === undefined) {
        expect(sa).toBeUndefined();
      } else {
        expect(sa).toBe(Math.min(dims.risk_awareness ?? 0, dims.human_safety ?? 0));
      }
      expect(out.responsible_decision_making).toBe(dims.ethical_judgement);
      for (const k of Object.keys(out)) expect(COMPETENCY_VALUES).toContain(k);
    }
  });
});

function row(partial: Partial<EvidenceRow> & Pick<EvidenceRow, "competency" | "levelNo">): EvidenceRow {
  return { sourceKind: "quiz_answer", isHeldOut: true, status: "confirmed", challengeDimension: null, ...partial };
}

describe("evidenceCountsTowardLevel", () => {
  it("needs confirmed status (spaced re-check passed)", () => {
    expect(evidenceCountsTowardLevel(row({ competency: "critical_thinking", levelNo: 1, status: "provisional" }))).toBe(false);
    expect(evidenceCountsTowardLevel(row({ competency: "critical_thinking", levelNo: 1, status: "superseded" }))).toBe(false);
    expect(evidenceCountsTowardLevel(row({ competency: "critical_thinking", levelNo: 1 }))).toBe(true);
  });

  it("never confirms from practice items", () => {
    expect(evidenceCountsTowardLevel(row({ competency: "critical_thinking", levelNo: 1, isHeldOut: false }))).toBe(false);
    expect(
      evidenceCountsTowardLevel(row({ competency: "critical_thinking", levelNo: 2, isHeldOut: false, sourceKind: "rubric_score" })),
    ).toBe(true);
  });

  it("confirms Contribute only through a contribute artefact", () => {
    expect(evidenceCountsTowardLevel(row({ competency: "safety_awareness", levelNo: 4, sourceKind: "rubric_score" }))).toBe(false);
    expect(
      evidenceCountsTowardLevel(row({ competency: "safety_awareness", levelNo: 4, sourceKind: "contribute_artefact", isHeldOut: false })),
    ).toBe(true);
  });
});

describe("confirmedLevelsFromEvidence", () => {
  it("takes the highest confirmed level per competency", () => {
    const levels = confirmedLevelsFromEvidence([
      row({ competency: "scientific_understanding", levelNo: 1 }),
      row({ competency: "scientific_understanding", levelNo: 3 }),
      row({ competency: "scientific_understanding", levelNo: 4, status: "provisional" }),
    ]);
    expect(levels).toEqual({ ...emptyLevelProfile(), scientific_understanding: 3 });
  });

  it("rolls D&N safety evidence up non-compensatorily", () => {
    const dn = [
      row({ competency: "safety_awareness", levelNo: 3, challengeDimension: "risk_awareness", sourceKind: "rubric_score" }),
      row({ competency: "safety_awareness", levelNo: 2, challengeDimension: "human_safety", sourceKind: "rubric_score" }),
    ];
    expect(confirmedLevelsFromEvidence(dn).safety_awareness).toBe(2);
    expect(confirmedLevelsFromEvidence([dn[0] as EvidenceRow]).safety_awareness).toBe(0);
    // Direct (non-D&N) safety evidence still counts on its own.
    expect(
      confirmedLevelsFromEvidence([...dn, row({ competency: "safety_awareness", levelNo: 3 })]).safety_awareness,
    ).toBe(3);
  });

  it("rejects a row whose dimension does not roll up into its competency", () => {
    expect(() =>
      confirmedLevelsFromEvidence([row({ competency: "critical_thinking", levelNo: 1, challengeDimension: "human_safety" })]),
    ).toThrow(RangeError);
  });
});

describe("mergeLevelsMonotonic", () => {
  it("never lowers a confirmed level (property)", () => {
    const rand = mulberry32(99);
    for (let run = 0; run < RUNS; run += 1) {
      const prev = emptyLevelProfile();
      const next = emptyLevelProfile();
      for (const c of COMPETENCY_VALUES) {
        prev[c] = pick(rand, LEVELS);
        next[c] = pick(rand, LEVELS);
      }
      const merged = mergeLevelsMonotonic(prev, next);
      for (const c of COMPETENCY_VALUES as readonly Competency[]) {
        expect(merged[c]).toBeGreaterThanOrEqual(prev[c]);
        expect(merged[c]).toBeGreaterThanOrEqual(next[c]);
        expect([prev[c], next[c]]).toContain(merged[c]);
      }
    }
  });
});
