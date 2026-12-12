import { COMPETENCY_VALUES, type Competency, type ConfirmedLevelNo } from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_COMPETENCY_WEIGHTS,
  ScoringInputError,
  dimensionScore,
  overallScore,
  partialPoints,
  validateWeights,
} from "../src/index.ts";
import { RUNS, mulberry32, randInt } from "./prng.ts";

describe("weights", () => {
  it("defaults to 25/20/20/20/15 summing to 100", () => {
    expect(DEFAULT_COMPETENCY_WEIGHTS).toEqual({
      scientific_understanding: 25,
      evidence_assessment: 20,
      critical_thinking: 20,
      safety_awareness: 20,
      responsible_decision_making: 15,
    });
    expect(Object.values(DEFAULT_COMPETENCY_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
    expect(validateWeights(DEFAULT_COMPETENCY_WEIGHTS)).toBe(DEFAULT_COMPETENCY_WEIGHTS);
  });

  it("accepts equal weights and two-decimal weights that sum to 100", () => {
    expect(() =>
      validateWeights({
        scientific_understanding: 20,
        evidence_assessment: 20,
        critical_thinking: 20,
        safety_awareness: 20,
        responsible_decision_making: 20,
      }),
    ).not.toThrow();
    expect(() =>
      validateWeights({
        scientific_understanding: 33.33,
        evidence_assessment: 33.33,
        critical_thinking: 11.11,
        safety_awareness: 11.11,
        responsible_decision_making: 11.12,
      }),
    ).not.toThrow();
  });

  const invalid: ReadonlyArray<readonly [string, Readonly<Record<string, number>>]> = [
    ["sum 99", { ...DEFAULT_COMPETENCY_WEIGHTS, responsible_decision_making: 14 }],
    ["sum 101", { ...DEFAULT_COMPETENCY_WEIGHTS, responsible_decision_making: 16 }],
    ["zero weight", { ...DEFAULT_COMPETENCY_WEIGHTS, responsible_decision_making: 0, scientific_understanding: 40 }],
    ["negative weight", { ...DEFAULT_COMPETENCY_WEIGHTS, responsible_decision_making: -5, scientific_understanding: 45 }],
    ["NaN weight", { ...DEFAULT_COMPETENCY_WEIGHTS, critical_thinking: Number.NaN }],
    ["over 100", { scientific_understanding: 120, evidence_assessment: -5, critical_thinking: -5, safety_awareness: -5, responsible_decision_making: -5 }],
    ["missing key", { scientific_understanding: 25, evidence_assessment: 20, critical_thinking: 20, safety_awareness: 35 }],
    ["extra key", { ...DEFAULT_COMPETENCY_WEIGHTS, risk_awareness: 0 }],
  ];
  for (const [label, weights] of invalid) {
    it(`rejects ${label}`, () => {
      expect(() => validateWeights(weights)).toThrow(ScoringInputError);
    });
  }
});

describe("dimensionScore", () => {
  it("is 25 per level plus partial points", () => {
    expect(dimensionScore(0, 0)).toBe(0);
    expect(dimensionScore(1, 0)).toBe(25);
    expect(dimensionScore(2, 10)).toBe(60);
    expect(dimensionScore(3, 24)).toBe(99);
    expect(dimensionScore(4, 0)).toBe(100);
  });

  it("rejects out-of-range input", () => {
    expect(() => dimensionScore(4, 1)).toThrow(ScoringInputError);
    expect(() => dimensionScore(2, 25)).toThrow(ScoringInputError);
    expect(() => dimensionScore(2, -1)).toThrow(ScoringInputError);
    expect(() => dimensionScore(2, 1.5)).toThrow(ScoringInputError);
    expect(() => dimensionScore(5 as ConfirmedLevelNo, 0)).toThrow(ScoringInputError);
  });
});

describe("partialPoints", () => {
  it("maps the share of next-level criteria met onto 0–24", () => {
    expect(partialPoints(0, 4)).toBe(0);
    expect(partialPoints(1, 4)).toBe(6);
    expect(partialPoints(1, 3)).toBe(8);
    expect(partialPoints(4, 4)).toBe(24);
  });

  it("rejects invalid counts", () => {
    expect(() => partialPoints(1, 0)).toThrow(ScoringInputError);
    expect(() => partialPoints(5, 4)).toThrow(ScoringInputError);
    expect(() => partialPoints(-1, 4)).toThrow(ScoringInputError);
  });

  it("is monotonic in criteria met (property)", () => {
    for (let total = 1; total <= 30; total += 1) {
      let last = -1;
      for (let met = 0; met <= total; met += 1) {
        const p = partialPoints(met, total);
        expect(p).toBeGreaterThanOrEqual(last);
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(24);
        last = p;
      }
    }
  });
});

describe("overallScore", () => {
  it("weights dimension scores 25/20/20/20/15", () => {
    expect(overallScore({})).toBe(0);
    expect(
      overallScore({
        scientific_understanding: 100,
        evidence_assessment: 100,
        critical_thinking: 100,
        safety_awareness: 100,
        responsible_decision_making: 100,
      }),
    ).toBe(100);
    // 25·50 + 20·25 + 20·75 + 20·100 + 15·0 = 5250 → 52.5
    expect(
      overallScore({
        scientific_understanding: 50,
        evidence_assessment: 25,
        critical_thinking: 75,
        safety_awareness: 100,
        responsible_decision_making: 0,
      }),
    ).toBe(52.5);
  });

  it("validates weights and scores", () => {
    expect(() => overallScore({}, { ...DEFAULT_COMPETENCY_WEIGHTS, critical_thinking: 10 })).toThrow(ScoringInputError);
    expect(() => overallScore({ critical_thinking: 101 })).toThrow(ScoringInputError);
    expect(() => overallScore({ critical_thinking: -1 })).toThrow(ScoringInputError);
  });

  it("stays in 0–100, is deterministic, order-independent and monotonic (property)", () => {
    const rand = mulberry32(20261210);
    for (let run = 0; run < RUNS; run += 1) {
      const scores: Partial<Record<Competency, number>> = {};
      for (const c of COMPETENCY_VALUES) scores[c] = randInt(rand, 0, 100);
      const s = overallScore(scores);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
      expect(overallScore(scores)).toBe(s);

      const reversed = Object.fromEntries(Object.entries(scores).reverse()) as Partial<Record<Competency, number>>;
      expect(overallScore(reversed)).toBe(s);

      const c = COMPETENCY_VALUES[randInt(rand, 0, 4)] as Competency;
      const bumped = { ...scores, [c]: Math.min(100, (scores[c] ?? 0) + randInt(rand, 0, 30)) };
      expect(overallScore(bumped)).toBeGreaterThanOrEqual(s);
    }
  });
});
