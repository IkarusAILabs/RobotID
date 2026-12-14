import { describe, expect, it } from "vitest";
import { ScoringInputError, computeProgression, parseProgressionBundle } from "../src/index.ts";

const COMPETENCIES = [
  "scientific_understanding",
  "evidence_assessment",
  "critical_thinking",
  "safety_awareness",
  "responsible_decision_making",
] as const;

function raw(overrides: Record<string, unknown> = {}) {
  return {
    user_id: "u1",
    rule: { id: "rule-p", version: "placeholder-v0", rules: {} },
    orientation_started: true,
    previous_rank_level_no: 0,
    previous_levels: {},
    evidence: [],
    ...overrides,
  };
}

const confirmed = (competency: string, level_no = 1) => ({
  competency,
  level_no,
  source_kind: "quiz_answer",
  is_held_out: true,
  status: "confirmed",
});

describe("computeProgression", () => {
  it("gives the entry rank once the reader has started", () => {
    const r = computeProgression(parseProgressionBundle(raw()));
    expect(r.newly_awarded).toEqual(["robotics_explorer"]);
    expect(r.rank_level_no).toBe(1);
    expect(Object.values(r.levels)).toEqual([0, 0, 0, 0, 0]);
  });

  it("gives nothing before the reader has started", () => {
    const r = computeProgression(parseProgressionBundle(raw({ orientation_started: false })));
    expect(r.newly_awarded).toEqual([]);
    expect(r.rank_level_no).toBe(0);
  });

  it("counts confirmed held-out evidence only", () => {
    const r = computeProgression(
      parseProgressionBundle(
        raw({
          previous_rank_level_no: 1,
          evidence: [confirmed("evidence_assessment"), { ...confirmed("critical_thinking"), status: "provisional" }],
        }),
      ),
    );
    expect(r.levels.evidence_assessment).toBe(1);
    expect(r.levels.critical_thinking).toBe(0);
    expect(r.newly_awarded).toEqual([]);
  });

  it("awards Robotics Analyst when all five are confirmed at Recognise", () => {
    const r = computeProgression(
      parseProgressionBundle(raw({ previous_rank_level_no: 1, evidence: COMPETENCIES.map((c) => confirmed(c)) })),
    );
    expect(r.newly_awarded).toEqual(["robotics_analyst"]);
    expect(r.rank_level_no).toBe(2);
  });

  it("never lowers a level or a rank", () => {
    const r = computeProgression(
      parseProgressionBundle(raw({ previous_rank_level_no: 2, previous_levels: { safety_awareness: 2 } })),
    );
    expect(r.levels.safety_awareness).toBe(2);
    expect(r.rank_level_no).toBe(2);
    expect(r.newly_awarded).toEqual([]);
  });

  it("rejects malformed bundles and an unknown rule version", () => {
    expect(() => parseProgressionBundle(null)).toThrow(ScoringInputError);
    expect(() => parseProgressionBundle(raw({ previous_levels: { not_a_competency: 1 } }))).toThrow(ScoringInputError);
    expect(() => parseProgressionBundle(raw({ evidence: [{ ...confirmed("critical_thinking"), level_no: 5 }] }))).toThrow(
      ScoringInputError,
    );
    expect(() => computeProgression(parseProgressionBundle(raw({ rule: { id: "r", version: "v9" } })))).toThrow(
      ScoringInputError,
    );
  });
});
