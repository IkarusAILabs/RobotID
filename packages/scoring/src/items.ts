// Keyed-item scoring (quiz answers) and D&N tier-classification accuracy.
import type { ClassificationTier } from "@platform/content-schema";
import { ScoringInputError } from "./weights.ts";

/**
 * Keyed-choice correctness: the selected option set must equal the correct option set exactly
 * (order and duplicates ignored). A question with no correct option is invalid (publish rule).
 */
export function scoreKeyedChoice(selectedOptionIds: readonly string[], correctOptionIds: readonly string[]): boolean {
  const correct = new Set(correctOptionIds);
  if (correct.size === 0) throw new ScoringInputError("a keyed question needs at least one correct option");
  const selected = new Set(selectedOptionIds);
  if (selected.size !== correct.size) return false;
  for (const id of selected) if (!correct.has(id)) return false;
  return true;
}

export interface TierClassificationResult {
  readonly total: number;
  readonly correct: number;
  /** correct / total, in [0, 1]. */
  readonly accuracy: number;
  /** Every element whose key tier is `fictional` was assigned `fictional`. */
  readonly allFictionalIdentified: boolean;
}

/**
 * Scores a stage-1 tier sort: `key` maps element id → expected tier (server-only); `assignments`
 * maps element id → learner's tier. Unassigned elements count as incorrect; assignments for
 * elements not in the key are ignored.
 */
export function scoreTierClassification(
  assignments: Readonly<Record<string, ClassificationTier>>,
  key: Readonly<Record<string, ClassificationTier>>,
): TierClassificationResult {
  const ids = Object.keys(key).sort();
  if (ids.length === 0) throw new ScoringInputError("tier classification key is empty");
  let correct = 0;
  let allFictionalIdentified = true;
  for (const id of ids) {
    const expected = key[id];
    const given = Object.prototype.hasOwnProperty.call(assignments, id) ? assignments[id] : undefined;
    if (given === expected) correct += 1;
    if (expected === "fictional" && given !== "fictional") allFictionalIdentified = false;
  }
  return { total: ids.length, correct, accuracy: correct / ids.length, allFictionalIdentified };
}

/**
 * Compares a measured value against a calibratable threshold. A null threshold means the
 * threshold is pending calibration and the criterion cannot be decided yet.
 */
export function meetsMinimum(value: number, threshold: number | null): boolean | "pending_calibration" {
  if (threshold === null) return "pending_calibration";
  return value >= threshold;
}
