import { describe, expect, it } from "vitest";
import {
  CaseDefinitionSchema,
  decisionPointRange,
  validateCaseDefinition,
  type CaseDefinition,
  type CaseStage,
  type ValidationIssueCode,
} from "../src/index.ts";
import { decisionStage, dnCase, option, standardCase } from "./fixtures.ts";

function codes(def: CaseDefinition): ValidationIssueCode[] {
  return validateCaseDefinition(def).issues.map((i) => i.code);
}

function linearStandard(n: number): CaseDefinition {
  const stages = Array.from({ length: n }, (_, i) => decisionStage(`s${i + 1}`, i + 1, i + 1 === n ? null : `s${i + 2}`));
  return { caseId: "c", version: 1, template: "standard", startStageId: "s1", stages };
}

function withStage(def: CaseDefinition, id: string, patch: (s: CaseStage) => CaseStage): CaseDefinition {
  return { ...def, stages: def.stages.map((s) => (s.id === id ? patch(s) : s)) };
}

describe("fixtures", () => {
  it("the standard and D&N fixtures are valid and parse", () => {
    expect(validateCaseDefinition(standardCase())).toEqual({ ok: true, issues: [] });
    expect(validateCaseDefinition(dnCase())).toEqual({ ok: true, issues: [] });
    expect(CaseDefinitionSchema.parse(standardCase())).toEqual(standardCase());
    expect(CaseDefinitionSchema.parse(dnCase())).toEqual(dnCase());
  });
});

describe("no hidden scoring in the public definition", () => {
  it("rejects scoring keys or correctness flags anywhere in the render part", () => {
    const def = standardCase();
    const leakedOption = {
      ...def,
      stages: def.stages.map((s, i) => (i === 0 ? { ...s, options: s.options.map((o) => ({ ...o, isCorrect: true })) } : s)),
    };
    expect(CaseDefinitionSchema.safeParse(leakedOption).success).toBe(false);
    const leakedStage = { ...def, stages: def.stages.map((s) => ({ ...s, scoringKey: { acceptableItemIds: ["x"] } })) };
    expect(CaseDefinitionSchema.safeParse(leakedStage).success).toBe(false);
    const leakedItem = {
      ...def,
      stages: def.stages.map((s) => ({ ...s, items: s.items.map((item) => ({ ...item, polarity: "risk" })) })),
    };
    expect(CaseDefinitionSchema.safeParse(leakedItem).success).toBe(false);
    expect(CaseDefinitionSchema.safeParse({ ...def, answerKey: {} }).success).toBe(false);
  });
});

describe("standard template: 3–6 decision points on every path", () => {
  it.each([3, 4, 5, 6])("accepts %i decision points", (n) => {
    expect(validateCaseDefinition(linearStandard(n)).ok).toBe(true);
  });

  it.each([1, 2, 7, 8])("rejects %i decision points", (n) => {
    expect(codes(linearStandard(n))).toContain("decision_point_count");
  });

  it("checks the shortest and the longest path", () => {
    // s1 option jumps straight to s3 (the end), giving a 2-decision path.
    const def = withStage(linearStandard(3), "s1", (s) => ({
      ...s,
      options: [option("s1-short", "s3"), ...s.options.slice(1)],
    }));
    expect(decisionPointRange(def)).toEqual({ min: 2, max: 3 });
    expect(codes(def)).toContain("decision_point_count");
    expect(decisionPointRange(standardCase())).toEqual({ min: 3, max: 4 });
  });

  it("requires standard_decision stage types", () => {
    expect(codes(withStage(standardCase(), "s1", (s) => ({ ...s, stageType: "dream" })))).toContain("standard_stage_type");
  });

  it("does not offer R7 to standard cases", () => {
    expect(codes(withStage(standardCase(), "s1", (s) => ({ ...s, criteria: ["R7"] })))).toContain("criterion_not_for_template");
  });
});

describe("structural rules", () => {
  it("detects cycles (the graph must terminate)", () => {
    const def = withStage(standardCase(), "s3", (s) => ({
      ...s,
      options: s.options.map((o) => ({ ...o, nextStageId: "s1" })),
    }));
    expect(codes(def)).toContain("cycle");
  });

  it("detects unreachable and unknown stages", () => {
    const def = standardCase();
    expect(codes({ ...def, stages: [...def.stages, decisionStage("orphan", 9, null)] })).toContain("unreachable_stage");
    expect(codes(withStage(def, "s3", (s) => ({ ...s, options: s.options.map((o) => ({ ...o, nextStageId: "nope" })) })))).toContain(
      "unknown_next_stage",
    );
    expect(codes({ ...def, startStageId: "nope" })).toContain("unknown_start_stage");
  });

  it("detects duplicate ids and stage numbers", () => {
    const def = standardCase();
    expect(codes(withStage(def, "s4", (s) => ({ ...s, stageNo: 1 })))).toContain("duplicate_stage_no");
    expect(codes(withStage(def, "s4", (s) => ({ ...s, options: [...s.options, option("s1-o1", "s3")] })))).toContain(
      "duplicate_option_id",
    );
    expect(codes(withStage(def, "s4", (s) => ({ ...s, items: [{ id: "s1-i1", kind: "risk", label: "dup" }] })))).toContain(
      "duplicate_item_id",
    );
  });

  it("requires 3–5 options per decision stage, including gather-or-escalate", () => {
    const def = standardCase();
    expect(codes(withStage(def, "s3", (s) => ({ ...s, options: s.options.slice(1) })))).toContain("decision_option_count");
    const six = withStage(def, "s3", (s) => ({
      ...s,
      options: [...s.options, option("x1", null), option("x2", null), option("x3", null)],
    }));
    expect(codes(six)).toContain("decision_option_count");
    const noEscalate = withStage(def, "s3", (s) => ({
      ...s,
      options: s.options.map((o) => ({ ...o, isGatherOrEscalate: false })),
    }));
    expect(codes(noEscalate)).toContain("missing_gather_or_escalate");
  });

  it("requires a consequence on every option and criteria on every decision stage", () => {
    const def = standardCase();
    expect(
      codes(withStage(def, "s3", (s) => ({ ...s, options: s.options.map((o, i) => (i === 0 ? { ...o, consequenceText: " " } : o)) }))),
    ).toContain("option_without_consequence");
    expect(codes(withStage(def, "s3", (s) => ({ ...s, criteria: [] })))).toContain("decision_stage_without_criteria");
  });

  it("keeps routing consistent: decision stages use options, other stages use nextStageId", () => {
    const def = standardCase();
    expect(codes(withStage(def, "s3", (s) => ({ ...s, nextStageId: "s1" })))).toContain("decision_stage_has_next_stage");
    const dn = dnCase();
    expect(codes(withStage(dn, "d1", (s) => ({ ...s, options: [option("x", "d2")] })))).toContain("non_decision_stage_has_options");
  });
});

describe("dn_seven_stage template", () => {
  it("has exactly 7 stages and 4 decision points", () => {
    expect(decisionPointRange(dnCase())).toEqual({ min: 4, max: 4 });
    const def = dnCase();
    const six = {
      ...def,
      stages: def.stages.filter((s) => s.stageNo !== 7).map((s) => (s.stageNo === 6 ? { ...s, options: s.options.map((o) => ({ ...o, nextStageId: null })) } : s)),
    };
    expect(codes(six)).toContain("dn_stage_count");
  });

  it("fixes the stage type of every position", () => {
    expect(codes(withStage(dnCase(), "d4", (s) => ({ ...s, stageType: "dream" })))).toContain("dn_stage_type");
    expect(codes(withStage(dnCase(), "d1", (s) => ({ ...s, stageType: "standard_decision" })))).toContain("dn_stage_type");
  });

  it("makes stages 3–6 (and only those) decision points", () => {
    const def = withStage(dnCase(), "d6", (s) => ({ ...s, isDecisionPoint: false, options: [], nextStageId: "d7" }));
    expect(codes(def)).toContain("dn_decision_point");
  });

  it("runs the stages in sequence from stage 1", () => {
    const skip = withStage(dnCase(), "d3", (s) => ({
      ...s,
      options: s.options.map((o, i) => (i === 0 ? { ...o, nextStageId: "d5" } : o)),
    }));
    expect(codes(skip)).toContain("dn_sequence");
    expect(codes({ ...dnCase(), startStageId: "d2" })).toContain("dn_start_stage");
  });

  it("allows R7", () => {
    expect(codes(dnCase())).not.toContain("criterion_not_for_template");
  });
});
