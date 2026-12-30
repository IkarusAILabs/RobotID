import { describe, expect, it } from "vitest";
import { checkConceptReview, nextStep, openEvidence, parseConceptReview, UPLIFT_QUESTIONS, type ConceptReview } from "./concept-review";
import { checkExternalReview } from "./external-review";

const base: ConceptReview = {
  id: "1",
  code_name: "TEST",
  status: "draft",
  hazard: "standard",
  version: "h",
  missing: 0,
  contributor: false,
  reviewed_before: false,
  can_policy: false,
  is_senior: false,
  requires_external: true,
  slug: "test",
  versions: 0,
  evidence: [],
  reviews: [],
};
const step = (over: Partial<ConceptReview>) => nextStep({ ...base, ...over }).action;

describe("nextStep (STU-09)", () => {
  it("lets a finished draft be submitted, and nothing else", () => {
    expect(step({})).toBe("submit");
    expect(nextStep({ ...base, missing: 1 })).toEqual({ action: null, text: "It cannot be submitted yet: 1 part is missing." });
  });

  it("never offers a review to someone who wrote a part", () => {
    for (const status of ["editorial_review", "policy_review", "second_approval", "external_review"]) {
      expect(step({ status, contributor: true, can_policy: true, is_senior: true }), status).toBeNull();
    }
  });

  it("asks for the capability, the role and a fresh pair of eyes", () => {
    expect(step({ status: "editorial_review" })).toBe("review");
    expect(step({ status: "policy_review" })).toBeNull();
    expect(step({ status: "policy_review", can_policy: true })).toBe("review");
    expect(step({ status: "second_approval" })).toBeNull();
    expect(step({ status: "second_approval", is_senior: true, reviewed_before: true })).toBeNull();
    expect(step({ status: "second_approval", is_senior: true })).toBe("review");
    expect(step({ status: "external_review", is_senior: true, reviewed_before: true })).toBe("external");
    expect(step({ status: "approved" })).toBeNull();
    expect(step({ status: "approved", is_senior: true })).toBe("publish");
  });

  it("does not offer to publish over a change in the evidence that nobody checked (DNM-13)", () => {
    const change = { id: "e", source_title: "Tent study", source_url: "https://example.test", raised_on: "2026-12-30", elements: [] };
    expect(step({ status: "approved", is_senior: true, evidence: [change] })).toBeNull();
    const settled = { ...change, resolved_on: "2026-12-30", note: "It still holds." };
    expect(step({ status: "approved", is_senior: true, evidence: [settled] })).toBe("publish");
    expect(openEvidence({ evidence: [change, settled] })).toEqual([change]);
    expect(nextStep({ ...base, status: "due_for_review" }).text).toContain("the evidence behind it changed");
  });
});

describe("checkConceptReview", () => {
  const answers = Object.fromEntries(UPLIFT_QUESTIONS.map((q) => [`answer-${q.key}`, "no"]));
  const read = (values: Record<string, string>) => (name: string) => values[name] ?? "";
  const good = { decision: "pass", confirmed: "yes", notes: "Nothing here helps anyone do harm.", ...answers };

  it("needs every answer and a written reason in the policy review only", () => {
    expect(checkConceptReview("policy_review", read(good)).errors).toEqual({});
    expect(checkConceptReview("editorial_review", read({ decision: "pass", confirmed: "yes" })).errors).toEqual({});
    const { errors } = checkConceptReview("policy_review", read({ decision: "pass", confirmed: "yes" }));
    expect(Object.keys(errors).sort()).toEqual([...UPLIFT_QUESTIONS.map((q) => `review-${q.key}`), "review-notes"].sort());
  });

  it("does not pass a concept with a doubtful answer", () => {
    const doubtful = { ...good, "answer-method": "unsure" };
    expect(checkConceptReview("policy_review", read(doubtful)).errors).toHaveProperty("review-decision");
    expect(checkConceptReview("policy_review", read({ ...doubtful, decision: "return" })).errors).toEqual({});
  });

  it("needs a reason to send it back, and a confirmation to pass it", () => {
    expect(checkConceptReview("second_approval", read({ decision: "return" })).errors).toHaveProperty("review-notes");
    expect(checkConceptReview("second_approval", read({ decision: "pass" })).errors).toHaveProperty("review-confirmed");
  });
});

it("checkExternalReview asks for the signed review and a date that has passed", () => {
  const values: Record<string, string> = {
    name: "Test Adviser", role: "Adviser", scope: "Every text of it.", reviewed_on: "2026-01-05",
    document: "Folder", decision: "pass", signed: "yes",
  };
  expect(checkExternalReview((n) => values[n] ?? "").errors).toEqual({});
  const wrong: Record<string, string> = { ...values, reviewed_on: "2026-02-30", signed: "" };
  expect(Object.keys(checkExternalReview((n) => wrong[n] ?? "").errors)).toEqual([
    "external-date",
    "external-signed",
  ]);
});

it("parseConceptReview returns null for an unknown concept", () => {
  expect(parseConceptReview(null)).toBeNull();
  expect(parseConceptReview(base)?.status).toBe("draft");
});
