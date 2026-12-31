import { describe, expect, it } from "vitest";
import { CaseChoicesSchema, parseCaseFeedback, parseCaseStudy, parseCaseSummaries, parseFeaturedCase, saveReflectionFailure, submitCaseFailure } from "./studies";

const definition = {
  caseId: "sample-case",
  version: 1,
  template: "standard",
  startStageId: "s1",
  stages: [
    {
      id: "s1",
      stageNo: 1,
      stageType: "standard_decision",
      isDecisionPoint: true,
      title: "First decision",
      options: [],
      items: [],
      criteria: ["R1"],
      nextStageId: null,
    },
  ],
};
const raw = {
  slug: "sample-case",
  title: "Sample case",
  summary: "A sample.",
  learner_role: "Tester",
  decision_type: "safety",
  minutes: 5,
  content_note: null,
  debrief: ["Remember this."],
  links: [],
  definition,
  last_result: null,
};
const scores = { attempt_id: "a", scored_at: "2026-12-21T10:00:00Z", scores: [{ criterion: "R1", stage_id: "s1", level: 3 }] };

describe("scored case studies", () => {
  it("reads a case and refuses one that carries scoring data", () => {
    expect(parseCaseStudy(raw)?.lastResult).toBeNull();
    expect(parseCaseStudy({ ...raw, definition: { ...definition, scoringKey: [] } })).toBeNull();
    expect(parseCaseStudy(null)).toBeNull();
    expect(parseCaseSummaries("nonsense")).toEqual([]);
  });

  it("reads the featured case, or none", () => {
    const featured = {
      slug: "sample-case",
      title: "Sample case",
      summary: "A sample.",
      decision_type: "safety",
      minutes: 5,
      has_content_note: true,
    };
    expect(parseFeaturedCase(featured)).toEqual(featured);
    expect(parseFeaturedCase(null)).toBeNull();
    expect(parseFeaturedCase({ ...featured, slug: "../profile" })).toBeNull();
  });

  it("links a decision to a published claim, and drops one without a source", () => {
    expect(parseCaseStudy(raw)?.evidence).toEqual([]);
    const claim = {
      id: "c1",
      property: "payload_kg",
      value_raw_text: "10",
      unit: "kg",
      evidence_class: "MD",
      references: [{ quote_verbatim: "10 kg" }],
    };
    const link = { stage_id: "s1", note: "What an arm can lift.", profile_slug: "sample-arm", profile_name: "Sample arm", claim };
    expect(parseCaseStudy({ ...raw, evidence: [link] })?.evidence).toEqual([
      expect.objectContaining({ href: "/universe/sample-arm#claim-c1", property: "Payload", value: "10 kg", evidenceClass: "MD" }),
    ]);
    expect(parseCaseStudy({ ...raw, evidence: [{ ...link, claim: { ...claim, references: [] } }] })?.evidence).toEqual([]);
    // A disputed allegation is not evidence for a lesson (EVD-07).
    expect(parseCaseStudy({ ...raw, evidence: [{ ...link, claim: { ...claim, is_allegation_disputed: true } }] })?.evidence).toEqual([]);
  });

  it("puts scores into words", () => {
    expect(parseCaseStudy({ ...raw, last_result: scores })?.lastResult).toEqual([
      expect.objectContaining({ name: "Issue recognition", level: "Proficient", decision: "First decision" }),
    ]);
    expect(parseCaseFeedback({ scores: [] }, null)).toBeNull();
  });

  it("accepts choices only, never free text or scores", () => {
    const choice = { stageId: "s1", optionId: "o1", selectedItemIds: ["i1"] };
    expect(CaseChoicesSchema.safeParse([choice]).success).toBe(true);
    expect(CaseChoicesSchema.safeParse([{ ...choice, level: 4 }]).success).toBe(false);
    expect(CaseChoicesSchema.safeParse([]).success).toBe(false);
  });

  it("maps database errors to what the reader is told", () => {
    expect(submitCaseFailure({ message: "case_changed: the case was updated" }).status).toBe("changed");
    expect(submitCaseFailure({ message: "attempt_limit: ten" }).status).toBe("attempt_limit");
    expect(submitCaseFailure({ message: "something else" }).status).toBe("error");
    expect(submitCaseFailure(null).status).toBe("error");
  });

  it("explains why a reflection was not saved", () => {
    expect(saveReflectionFailure({ message: "not_signed_in: saving" }).status).toBe("signed_out");
    expect(saveReflectionFailure({ message: "case_not_found: gone" }).status).toBe("unavailable");
    expect(saveReflectionFailure({ message: "invalid_reflection: at most" }).status).toBe("invalid");
    expect(saveReflectionFailure(null).status).toBe("error");
  });
});
