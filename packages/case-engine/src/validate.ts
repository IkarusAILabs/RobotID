// Definition validator (ADR-009): run at submit-for-review, in CI fixtures, and before any replay.
import {
  DECISION_STAGE_OPTIONS,
  DN_SEVEN_STAGE_DECISION_STAGE_NOS,
  DN_SEVEN_STAGE_SEQUENCE,
  RUBRIC_CRITERION_TEMPLATES,
  STANDARD_DECISION_POINTS,
} from "@platform/content-schema";
import type { CaseDefinition, CaseStage } from "./schema.ts";

export type ValidationIssueCode =
  | "duplicate_stage_id"
  | "duplicate_stage_no"
  | "duplicate_option_id"
  | "duplicate_item_id"
  | "unknown_start_stage"
  | "unknown_next_stage"
  | "decision_stage_has_next_stage"
  | "non_decision_stage_has_options"
  | "decision_option_count"
  | "missing_gather_or_escalate"
  | "option_without_consequence"
  | "decision_stage_without_criteria"
  | "criterion_not_for_template"
  | "cycle"
  | "unreachable_stage"
  | "decision_point_count"
  | "standard_stage_type"
  | "dn_stage_count"
  | "dn_stage_type"
  | "dn_decision_point"
  | "dn_start_stage"
  | "dn_sequence";

export interface ValidationIssue {
  readonly code: ValidationIssueCode;
  readonly stageId: string | null;
  readonly message: string;
}

export interface ValidationResult {
  readonly ok: boolean;
  readonly issues: readonly ValidationIssue[];
}

/** Stage ids a stage can move to (null entries = the case ends). */
export function successors(stage: CaseStage): (string | null)[] {
  return stage.isDecisionPoint ? stage.options.map((o) => o.nextStageId) : [stage.nextStageId];
}

/** Min and max number of decision points on any path from the start stage to an end. */
export function decisionPointRange(def: CaseDefinition): { min: number; max: number } | null {
  const byId = new Map(def.stages.map((s) => [s.id, s]));
  const memo = new Map<string, { min: number; max: number } | null>();
  const visiting = new Set<string>();
  const walk = (id: string): { min: number; max: number } | null => {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const stage = byId.get(id);
    if (stage === undefined || visiting.has(id)) return null; // unknown stage or cycle
    visiting.add(id);
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    let broken = false;
    for (const next of successors(stage)) {
      const sub = next === null ? { min: 0, max: 0 } : walk(next);
      if (sub === null) {
        broken = true;
        break;
      }
      min = Math.min(min, sub.min);
      max = Math.max(max, sub.max);
    }
    visiting.delete(id);
    const own = stage.isDecisionPoint ? 1 : 0;
    const result = broken || min === Number.POSITIVE_INFINITY ? null : { min: min + own, max: max + own };
    memo.set(id, result);
    return result;
  };
  return walk(def.startStageId);
}

function findCycle(def: CaseDefinition): string | null {
  const byId = new Map(def.stages.map((s) => [s.id, s]));
  const state = new Map<string, "visiting" | "done">();
  const visit = (id: string): string | null => {
    const st = state.get(id);
    if (st === "visiting") return id;
    if (st === "done") return null;
    const stage = byId.get(id);
    if (stage === undefined) return null;
    state.set(id, "visiting");
    for (const next of successors(stage)) {
      if (next === null) continue;
      const found = visit(next);
      if (found !== null) return found;
    }
    state.set(id, "done");
    return null;
  };
  for (const s of def.stages) {
    const found = visit(s.id);
    if (found !== null) return found;
  }
  return null;
}

function reachable(def: CaseDefinition): Set<string> {
  const byId = new Map(def.stages.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const stack = [def.startStageId];
  while (stack.length > 0) {
    const id = stack.pop() as string;
    if (seen.has(id)) continue;
    const stage = byId.get(id);
    if (stage === undefined) continue;
    seen.add(id);
    for (const next of successors(stage)) if (next !== null) stack.push(next);
  }
  return seen;
}

/** Validates a parsed definition against the engine and template rules. Never throws. */
export function validateCaseDefinition(def: CaseDefinition): ValidationResult {
  const issues: ValidationIssue[] = [];
  const add = (code: ValidationIssueCode, stageId: string | null, message: string): void => {
    issues.push({ code, stageId, message });
  };

  // Identity
  const stageIds = new Set<string>();
  const stageNos = new Set<number>();
  const optionIds = new Set<string>();
  const itemIds = new Set<string>();
  for (const s of def.stages) {
    if (stageIds.has(s.id)) add("duplicate_stage_id", s.id, `stage id ${s.id} is duplicated`);
    stageIds.add(s.id);
    if (stageNos.has(s.stageNo)) add("duplicate_stage_no", s.id, `stage number ${s.stageNo} is duplicated`);
    stageNos.add(s.stageNo);
    for (const o of s.options) {
      if (optionIds.has(o.id)) add("duplicate_option_id", s.id, `option id ${o.id} is duplicated`);
      optionIds.add(o.id);
    }
    for (const i of s.items) {
      if (itemIds.has(i.id)) add("duplicate_item_id", s.id, `item id ${i.id} is duplicated`);
      itemIds.add(i.id);
    }
  }
  if (!stageIds.has(def.startStageId)) add("unknown_start_stage", null, `start stage ${def.startStageId} does not exist`);

  // Per-stage structure
  for (const s of def.stages) {
    for (const next of successors(s)) {
      if (next !== null && !stageIds.has(next)) add("unknown_next_stage", s.id, `stage ${s.id} leads to unknown stage ${next}`);
    }
    for (const c of [...s.criteria, ...s.options.flatMap((o) => o.criteria)]) {
      if (!RUBRIC_CRITERION_TEMPLATES[c].includes(def.template)) {
        add("criterion_not_for_template", s.id, `${c} does not apply to template ${def.template}`);
      }
    }
    if (s.isDecisionPoint) {
      if (s.nextStageId !== null) {
        add("decision_stage_has_next_stage", s.id, "decision stages route through their options; nextStageId must be null");
      }
      if (s.options.length < DECISION_STAGE_OPTIONS.min || s.options.length > DECISION_STAGE_OPTIONS.max) {
        add(
          "decision_option_count",
          s.id,
          `decision stage has ${s.options.length} options; ${DECISION_STAGE_OPTIONS.min}–${DECISION_STAGE_OPTIONS.max} required`,
        );
      }
      if (!s.options.some((o) => o.isGatherOrEscalate)) {
        add("missing_gather_or_escalate", s.id, "decision stage needs a 'gather more information or escalate' option");
      }
      for (const o of s.options) {
        if (o.consequenceText === null || o.consequenceText.trim() === "") {
          add("option_without_consequence", s.id, `option ${o.id} has no consequence`);
        }
      }
      if (s.criteria.length === 0) add("decision_stage_without_criteria", s.id, "decision stage is not mapped to rubric criteria");
    } else if (s.options.length > 0) {
      add("non_decision_stage_has_options", s.id, "only decision stages may have options");
    }
  }

  // Graph: terminates (acyclic) and every stage is reachable
  const cycleAt = findCycle(def);
  if (cycleAt !== null) add("cycle", cycleAt, `the stage graph has a cycle through ${cycleAt}`);
  const seen = reachable(def);
  for (const s of def.stages) {
    if (!seen.has(s.id)) add("unreachable_stage", s.id, `stage ${s.id} is not reachable from the start`);
  }

  // Template rules
  if (def.template === "standard") {
    for (const s of def.stages) {
      if (s.stageType !== "standard_decision") {
        add("standard_stage_type", s.id, `standard cases use stage type standard_decision, not ${s.stageType}`);
      }
    }
    const range = cycleAt === null ? decisionPointRange(def) : null;
    if (range !== null && (range.min < STANDARD_DECISION_POINTS.min || range.max > STANDARD_DECISION_POINTS.max)) {
      add(
        "decision_point_count",
        null,
        `every path must have ${STANDARD_DECISION_POINTS.min}–${STANDARD_DECISION_POINTS.max} decision points; found ${range.min}–${range.max}`,
      );
    }
  } else {
    validateDnSevenStage(def, add);
  }

  return { ok: issues.length === 0, issues };
}

function validateDnSevenStage(
  def: CaseDefinition,
  add: (code: ValidationIssueCode, stageId: string | null, message: string) => void,
): void {
  const n = DN_SEVEN_STAGE_SEQUENCE.length;
  if (def.stages.length !== n) add("dn_stage_count", null, `dn_seven_stage needs exactly ${n} stages; found ${def.stages.length}`);
  const byNo = new Map(def.stages.map((s) => [s.stageNo, s]));
  const decisionNos: readonly number[] = DN_SEVEN_STAGE_DECISION_STAGE_NOS;
  for (let no = 1; no <= n; no += 1) {
    const stage = byNo.get(no);
    if (stage === undefined) {
      add("dn_stage_count", null, `dn_seven_stage is missing stage ${no}`);
      continue;
    }
    const expectedType = DN_SEVEN_STAGE_SEQUENCE[no - 1];
    if (stage.stageType !== expectedType) {
      add("dn_stage_type", stage.id, `stage ${no} must be ${String(expectedType)}, not ${stage.stageType}`);
    }
    const shouldDecide = decisionNos.includes(no);
    if (stage.isDecisionPoint !== shouldDecide) {
      add("dn_decision_point", stage.id, `stage ${no} must ${shouldDecide ? "" : "not "}be a decision point`);
    }
    if (no === 1 && def.startStageId !== stage.id) add("dn_start_stage", stage.id, "dn_seven_stage must start at stage 1");
    const expectedNext = no === n ? null : (byNo.get(no + 1)?.id ?? null);
    for (const next of successors(stage)) {
      if (next !== expectedNext) {
        add("dn_sequence", stage.id, `stage ${no} must lead to ${expectedNext === null ? "the end" : `stage ${no + 1}`}`);
        break;
      }
    }
  }
}

export class CaseDefinitionError extends Error {
  override readonly name = "CaseDefinitionError";
  readonly issues: readonly ValidationIssue[];
  constructor(issues: readonly ValidationIssue[]) {
    super(`invalid case definition: ${issues.map((i) => i.code).join(", ")}`);
    this.issues = issues;
  }
}

export function assertValidCaseDefinition(def: CaseDefinition): void {
  const result = validateCaseDefinition(def);
  if (!result.ok) throw new CaseDefinitionError(result.issues);
}
