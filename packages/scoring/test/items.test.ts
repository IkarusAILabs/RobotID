import { describe, expect, it } from "vitest";
import { ScoringInputError, meetsMinimum, scoreKeyedChoice, scoreTierClassification } from "../src/index.ts";

describe("scoreKeyedChoice", () => {
  it("requires an exact set match", () => {
    expect(scoreKeyedChoice(["a"], ["a"])).toBe(true);
    expect(scoreKeyedChoice(["b", "a"], ["a", "b"])).toBe(true);
    expect(scoreKeyedChoice(["a", "a"], ["a"])).toBe(true);
    expect(scoreKeyedChoice(["a"], ["a", "b"])).toBe(false);
    expect(scoreKeyedChoice(["a", "c"], ["a", "b"])).toBe(false);
    expect(scoreKeyedChoice([], ["a"])).toBe(false);
  });

  it("rejects a question without a correct option", () => {
    expect(() => scoreKeyedChoice(["a"], [])).toThrow(ScoringInputError);
  });
});

describe("scoreTierClassification", () => {
  const key = {
    e1: "real_technology_foundation",
    e2: "research_demonstrated",
    e3: "hypothetical_extrapolation",
    e4: "fictional",
  } as const;

  it("computes accuracy and fictional identification", () => {
    const r = scoreTierClassification(
      { e1: "real_technology_foundation", e2: "emerging_development", e3: "hypothetical_extrapolation", e4: "fictional" },
      key,
    );
    expect(r).toEqual({ total: 4, correct: 3, accuracy: 0.75, allFictionalIdentified: true });
  });

  it("counts unassigned elements as wrong and ignores unknown ones", () => {
    const r = scoreTierClassification({ e1: "real_technology_foundation", zz: "fictional" }, key);
    expect(r.correct).toBe(1);
    expect(r.allFictionalIdentified).toBe(false);
  });

  it("rejects an empty key", () => {
    expect(() => scoreTierClassification({}, {})).toThrow(ScoringInputError);
  });
});

describe("meetsMinimum", () => {
  it("reports pending calibration for a null threshold", () => {
    expect(meetsMinimum(0.9, null)).toBe("pending_calibration");
    expect(meetsMinimum(0.9, 0.8)).toBe(true);
    expect(meetsMinimum(0.7, 0.8)).toBe(false);
  });
});
