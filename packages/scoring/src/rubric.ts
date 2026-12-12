// Rubric criterion scoring against expert-defined acceptable sets, plus the R7/R6 balance caps
// (CPF rule 5; D&N spec §8.4; database_design.md rubric_scores). The rubric judges the route, not
// the destination: no rule here looks at which option a learner chose.
import {
  RUBRIC_CRITERION_TEMPLATES,
  SPECULATIVE_OR_FICTIONAL_TIERS,
  type CaseTemplate,
  type ClassificationTier,
  type RubricCap,
  type RubricCriterion,
  type RubricLevelNo,
} from "@platform/content-schema";
import { ScoringInputError } from "./weights.ts";

/** Level reached when no higher level rule is satisfied. */
export const RUBRIC_FLOOR_LEVEL: RubricLevelNo = 1;
/** Caps hold a criterion "at Developing" (DB CHECK: cap_applied <> 'none' ⇒ level_no ≤ 2). */
export const RUBRIC_CAP_LEVEL: RubricLevelNo = 2;

/**
 * One level rule from a criterion's server-only scoring key (scoring_key_json / rules_json).
 * All numbers are data supplied by the expert panel; nothing is defaulted here.
 */
export interface CriterionLevelRule {
  readonly level: 2 | 3 | 4;
  /** Minimum number of acceptable items the learner must have selected. */
  readonly minAcceptableSelected: number;
  /** Maximum number of non-acceptable candidate items selected; omitted/null = no limit. */
  readonly maxUnacceptableSelected?: number | null | undefined;
  /** Items that must all be selected for this level. */
  readonly requiredItemIds?: readonly string[] | undefined;
}

export interface CriterionScoringKey {
  readonly criterion: RubricCriterion;
  /** Stage the score is recorded against (null = whole attempt). */
  readonly stageId: string | null;
  /** Items offered for this criterion. Selections outside it are ignored. */
  readonly candidateItemIds: readonly string[];
  /** Expert-defined acceptable set (subset of candidates). */
  readonly acceptableItemIds: readonly string[];
  readonly levelRules: readonly CriterionLevelRule[];
}

/** Facts about one selected structured item, needed for the balance caps. */
export interface BalanceItem {
  readonly itemId: string;
  /** From scoring_key_json polarity; null for neutral items. */
  readonly polarity: "benefit" | "risk" | null;
  /** Classification tier of the linked concept element, if any. */
  readonly tier: ClassificationTier | null;
  /** True when the learner's response treats the item as established fact. */
  readonly treatedAsCertain: boolean;
  /** True when the item is a proportionality reason. */
  readonly isProportionalityReason: boolean;
}

export interface RubricScore {
  readonly criterion: RubricCriterion;
  readonly stageId: string | null;
  readonly level: RubricLevelNo;
  readonly uncappedLevel: RubricLevelNo;
  readonly cap: RubricCap;
  readonly acceptableSelected: number;
  readonly unacceptableSelected: number;
}

function assertKey(key: CriterionScoringKey): void {
  const candidates = new Set(key.candidateItemIds);
  for (const id of key.acceptableItemIds) {
    if (!candidates.has(id)) {
      throw new ScoringInputError(`${key.criterion}: acceptable item ${id} is not a candidate item`);
    }
  }
  const seen = new Set<number>();
  let lastMin = 0;
  const sorted = [...key.levelRules].sort((a, b) => a.level - b.level);
  for (const rule of sorted) {
    if (seen.has(rule.level)) throw new ScoringInputError(`${key.criterion}: duplicate rule for level ${rule.level}`);
    seen.add(rule.level);
    if (!Number.isInteger(rule.minAcceptableSelected) || rule.minAcceptableSelected < 0) {
      throw new ScoringInputError(`${key.criterion}: minAcceptableSelected must be an integer ≥ 0`);
    }
    if (rule.minAcceptableSelected < lastMin) {
      throw new ScoringInputError(`${key.criterion}: level rules must not get easier as the level rises`);
    }
    lastMin = rule.minAcceptableSelected;
    const max = rule.maxUnacceptableSelected;
    if (max !== undefined && max !== null && (!Number.isInteger(max) || max < 0)) {
      throw new ScoringInputError(`${key.criterion}: maxUnacceptableSelected must be an integer ≥ 0`);
    }
    for (const id of rule.requiredItemIds ?? []) {
      if (!candidates.has(id)) throw new ScoringInputError(`${key.criterion}: required item ${id} is not a candidate`);
    }
  }
}

function ruleSatisfied(rule: CriterionLevelRule, selected: ReadonlySet<string>, acc: number, unacc: number): boolean {
  if (acc < rule.minAcceptableSelected) return false;
  const max = rule.maxUnacceptableSelected;
  if (max !== undefined && max !== null && unacc > max) return false;
  return (rule.requiredItemIds ?? []).every((id) => selected.has(id));
}

/**
 * Scores one criterion: Beginning (1) unless the level-2 rule holds; then each higher level
 * requires its own rule AND every lower one (levels are consecutive). A missing rule for a level
 * makes that level and all above unreachable.
 */
export function scoreCriterion(
  key: CriterionScoringKey,
  selectedItemIds: readonly string[],
): { level: RubricLevelNo; acceptableSelected: number; unacceptableSelected: number } {
  assertKey(key);
  const candidates = new Set(key.candidateItemIds);
  const acceptable = new Set(key.acceptableItemIds);
  const selected = new Set(selectedItemIds.filter((id) => candidates.has(id)));
  let acc = 0;
  let unacc = 0;
  for (const id of selected) {
    if (acceptable.has(id)) acc += 1;
    else unacc += 1;
  }
  let level: RubricLevelNo = RUBRIC_FLOOR_LEVEL;
  for (const target of [2, 3, 4] as const) {
    const rule = key.levelRules.find((r) => r.level === target);
    if (rule === undefined || !ruleSatisfied(rule, selected, acc, unacc)) break;
    level = target;
  }
  return { level, acceptableSelected: acc, unacceptableSelected: unacc };
}

/**
 * R7 cap (D&N spec §8.4 rule 1): capped at Developing if the selections contain zero benefits or
 * zero risks (`r7_one_sided`, checked first), or rely on a hypothetical-extrapolation or fictional
 * element as certain (`r7_speculative_as_certain`).
 */
export function r7Cap(items: readonly BalanceItem[]): RubricCap {
  const benefits = items.filter((i) => i.polarity === "benefit").length;
  const risks = items.filter((i) => i.polarity === "risk").length;
  if (benefits === 0 || risks === 0) return "r7_one_sided";
  const speculativeAsCertain = items.some(
    (i) => i.treatedAsCertain && i.tier !== null && SPECULATIVE_OR_FICTIONAL_TIERS.includes(i.tier),
  );
  return speculativeAsCertain ? "r7_speculative_as_certain" : "none";
}

/**
 * R6 cap (D&N spec §8.4 rule 2): a recommendation justified only by harms (no benefit considered,
 * no proportionality reason) is capped at Developing (`r6_fear_only`); the mirror applies to
 * benefit-only justifications (`r6_benefit_only`). The recommendation itself is never penalised.
 */
export function r6Cap(items: readonly BalanceItem[]): RubricCap {
  const benefits = items.filter((i) => i.polarity === "benefit").length;
  const risks = items.filter((i) => i.polarity === "risk").length;
  const proportionality = items.some((i) => i.isProportionalityReason);
  if (proportionality) return "none";
  if (risks > 0 && benefits === 0) return "r6_fear_only";
  if (benefits > 0 && risks === 0) return "r6_benefit_only";
  return "none";
}

export function applyCap(level: RubricLevelNo, cap: RubricCap): RubricLevelNo {
  if (cap === "none") return level;
  return level > RUBRIC_CAP_LEVEL ? RUBRIC_CAP_LEVEL : level;
}

/** Locale-independent code-unit comparison (deterministic ordering). */
export function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export interface RubricScoringInput {
  readonly template: CaseTemplate;
  readonly keys: readonly CriterionScoringKey[];
  /** All structured item ids the learner selected in the attempt. */
  readonly selectedItemIds: readonly string[];
  /** Selections evidencing R7 (stage-6 recommendation and challenge summary). */
  readonly r7BalanceItems?: readonly BalanceItem[] | undefined;
  /** Supporting reasons selected for the governance recommendation. */
  readonly r6BalanceItems?: readonly BalanceItem[] | undefined;
}

/**
 * Scores every keyed criterion for an attempt and applies the balance caps. Output is sorted by
 * (criterion, stageId) so it is deterministic. Throws if a criterion is not offered for the
 * template (R7 is dn_seven_stage only) or if (criterion, stageId) is duplicated.
 */
export function scoreRubric(input: RubricScoringInput): RubricScore[] {
  const seen = new Set<string>();
  const scores: RubricScore[] = [];
  for (const key of input.keys) {
    if (!RUBRIC_CRITERION_TEMPLATES[key.criterion].includes(input.template)) {
      throw new ScoringInputError(`${key.criterion} does not apply to template ${input.template}`);
    }
    const id = `${key.criterion}|${key.stageId ?? ""}`;
    if (seen.has(id)) throw new ScoringInputError(`duplicate scoring key for ${id}`);
    seen.add(id);

    const raw = scoreCriterion(key, input.selectedItemIds);
    let cap: RubricCap = "none";
    if (key.criterion === "R7") {
      if (input.r7BalanceItems === undefined) {
        throw new ScoringInputError("R7 requires r7BalanceItems to evaluate the balance cap");
      }
      cap = r7Cap(input.r7BalanceItems);
    } else if (key.criterion === "R6" && input.r6BalanceItems !== undefined) {
      cap = r6Cap(input.r6BalanceItems);
    }
    scores.push({
      criterion: key.criterion,
      stageId: key.stageId,
      level: applyCap(raw.level, cap),
      uncappedLevel: raw.level,
      cap,
      acceptableSelected: raw.acceptableSelected,
      unacceptableSelected: raw.unacceptableSelected,
    });
  }
  return scores.sort((a, b) =>
    a.criterion === b.criterion ? compareText(a.stageId ?? "", b.stageId ?? "") : compareText(a.criterion, b.criterion),
  );
}
