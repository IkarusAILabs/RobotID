// Competency weights and score aggregation (CPF "How scores are computed"; brief §10.2).
// The overall score is a private summary for the learner only: never a gate, never compared.
import { COMPETENCY_VALUES, type Competency, type ConfirmedLevelNo } from "@platform/content-schema";

export type CompetencyWeights = Readonly<Record<Competency, number>>;

/** Adopted default weights 25/20/20/20/15 (DL31). Product preference, not an evidence-derived constant. */
export const DEFAULT_COMPETENCY_WEIGHTS: CompetencyWeights = Object.freeze({
  scientific_understanding: 25,
  evidence_assessment: 20,
  critical_thinking: 20,
  safety_awareness: 20,
  responsible_decision_making: 15,
});

export class ScoringInputError extends Error {
  override readonly name = "ScoringInputError";
}

/**
 * Validates a weight set: exactly the five competencies, each in (0, 100], summing to 100
 * (mirrors the DB deferred trigger on content.competencies). Throws ScoringInputError.
 */
export function validateWeights(weights: Readonly<Record<string, number>>): CompetencyWeights {
  const keys = Object.keys(weights).sort();
  const expected = [...COMPETENCY_VALUES].sort();
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) {
    throw new ScoringInputError(`weights must have exactly the keys ${expected.join(", ")}; got ${keys.join(", ")}`);
  }
  let sum = 0;
  for (const c of COMPETENCY_VALUES) {
    const w = weights[c];
    if (typeof w !== "number" || !Number.isFinite(w) || w <= 0 || w > 100) {
      throw new ScoringInputError(`weight for ${c} must be a finite number in (0, 100]; got ${String(w)}`);
    }
    sum += w;
  }
  // Weights are numeric(5,2) in the DB; compare in hundredths to avoid float drift.
  if (Math.round(sum * 100) !== 10000) {
    throw new ScoringInputError(`weights must sum to 100; got ${sum}`);
  }
  return weights as CompetencyWeights;
}

/** Points per confirmed level (Recognise 25, Apply 50, Decide 75, Contribute 100). */
export const POINTS_PER_LEVEL = 25;
/** Partial points toward the next level are 0–24. */
export const MAX_PARTIAL_POINTS = 24;

/**
 * Dimension score 0–100 = 25 × confirmed level + partial points (0–24).
 * Matches learning.user_progress.dimension_score; partial points must be 0 at Contribute.
 */
export function dimensionScore(confirmedLevel: ConfirmedLevelNo, partialPoints: number): number {
  if (![0, 1, 2, 3, 4].includes(confirmedLevel)) {
    throw new ScoringInputError(`confirmed level must be 0–4; got ${String(confirmedLevel)}`);
  }
  if (!Number.isInteger(partialPoints) || partialPoints < 0 || partialPoints > MAX_PARTIAL_POINTS) {
    throw new ScoringInputError(`partial points must be an integer 0–${MAX_PARTIAL_POINTS}; got ${partialPoints}`);
  }
  if (confirmedLevel === 4 && partialPoints !== 0) {
    throw new ScoringInputError("partial points must be 0 at Contribute (level 4)");
  }
  return confirmedLevel * POINTS_PER_LEVEL + partialPoints;
}

/**
 * Partial points 0–24 = share of the next level's criteria already met, floored to an integer.
 * `total` is the number of criteria for the next level (must be ≥ 1).
 */
export function partialPoints(criteriaMet: number, criteriaTotal: number): number {
  if (!Number.isInteger(criteriaTotal) || criteriaTotal < 1) {
    throw new ScoringInputError(`criteriaTotal must be an integer ≥ 1; got ${criteriaTotal}`);
  }
  if (!Number.isInteger(criteriaMet) || criteriaMet < 0 || criteriaMet > criteriaTotal) {
    throw new ScoringInputError(`criteriaMet must be an integer in 0..${criteriaTotal}; got ${criteriaMet}`);
  }
  return Math.floor((MAX_PARTIAL_POINTS * criteriaMet) / criteriaTotal);
}

/**
 * Overall learning score 0–100 = Σ (weight × dimension score) / 100.
 * Missing competencies count as 0. Weights are validated first.
 */
export function overallScore(
  dimensionScores: Readonly<Partial<Record<Competency, number>>>,
  weights: Readonly<Record<string, number>> = DEFAULT_COMPETENCY_WEIGHTS,
): number {
  const w = validateWeights(weights);
  let weighted = 0;
  for (const c of COMPETENCY_VALUES) {
    const s = dimensionScores[c] ?? 0;
    if (!Number.isFinite(s) || s < 0 || s > 100) {
      throw new ScoringInputError(`dimension score for ${c} must be in 0–100; got ${s}`);
    }
    weighted += w[c] * s;
  }
  // Round to 2 decimals deterministically (scores are integers, weights have ≤ 2 decimals).
  return Math.round(weighted) / 100;
}
