import { describe, expect, it } from "vitest";
import { parseCaseImport } from "./case-import";

const TODAY = "2026-12-21";
const ITEMS = ["a", "b", "c", "x", "y"];

function stage(n: number, next: string | null) {
  const id = `s${n}`;
  const option = (k: string, isGatherOrEscalate = false) => ({
    id: `${id}-${k}`,
    text: `Option ${k}`,
    consequenceText: `Consequence ${k}`,
    tradeOffRevealed: null,
    nextStageId: next,
    isGatherOrEscalate,
    criteria: [],
  });
  return {
    id,
    stageNo: n,
    stageType: "standard_decision",
    isDecisionPoint: true,
    title: `Decision ${n}`,
    situation: ["Something happened."],
    itemPrompt: "Which reasons matter?",
    options: [option("o1"), option("o2"), option("ask", true)],
    items: ITEMS.map((k) => ({ id: `${id}-${k}`, kind: "reason", label: `Reason ${k}` })),
    criteria: ["R1"],
    nextStageId: null,
  };
}

function key(stageId: string) {
  return {
    criterion: "R1",
    stageId,
    candidateItemIds: ITEMS.map((k) => `${stageId}-${k}`),
    acceptableItemIds: ["a", "b", "c"].map((k) => `${stageId}-${k}`),
    levelRules: [
      { level: 2, minAcceptableSelected: 1 },
      { level: 3, minAcceptableSelected: 2, maxUnacceptableSelected: 1 },
      { level: 4, minAcceptableSelected: 3, maxUnacceptableSelected: 0 },
    ] as Record<string, unknown>[],
  };
}

function study(over: Record<string, unknown> = {}) {
  return {
    slug: "sample-case",
    title: "Sample case",
    summary: "A sample.",
    learner_role: "You are testing.",
    decision_type: "safety",
    minutes: 5,
    debrief: ["A point to remember."],
    links: [{ href: "/ready/cases", label: "Readiness cases" }],
    definition: { template: "standard", startStageId: "s1", stages: [stage(1, "s2"), stage(2, "s3"), stage(3, null)] },
    scoring: [key("s1"), key("s2"), key("s3")],
    review: { written_by: "Author", reviewed_by: "Reviewer", reviewed_on: "2026-12-20" },
    ...over,
  };
}

function problems(...cases: unknown[]): string {
  const result = parseCaseImport({ cases }, TODAY);
  return result.ok ? "" : result.problems.join("\n");
}

describe("case-study import", () => {
  it("accepts a reviewed case", () => {
    expect(problems(study())).toBe("");
  });

  it("refuses a case without a review by someone else", () => {
    expect(problems(study({ review: { written_by: "Author", reviewed_by: "", reviewed_on: "" } }))).toMatch(/not reviewed yet/);
    expect(problems(study({ review: { written_by: "Author", reviewed_by: "author", reviewed_on: "2026-12-20" } }))).toMatch(
      /someone other than the author/,
    );
  });

  it("refuses scoring data in the part readers get", () => {
    const leaky = { ...stage(1, "s2"), acceptableItemIds: ["s1-a"] };
    expect(
      problems(study({ definition: { template: "standard", startStageId: "s1", stages: [leaky, stage(2, "s3"), stage(3, null)] } })),
    ).toMatch(/acceptableItemIds/);
  });

  it("applies the case engine's rules", () => {
    expect(
      problems(study({ definition: { template: "standard", startStageId: "s1", stages: [stage(1, "s2"), stage(2, null)] }, scoring: [key("s1"), key("s2")] })),
    ).toMatch(/3–6 decision points/);
  });

  it("refuses a scored part without a key, or a key for a missing stage", () => {
    expect(problems(study({ scoring: [key("s1"), key("s2")] }))).toMatch(/s3: R1 needs exactly one scoring key, and has 0/);
    expect(problems(study({ scoring: [key("s1"), key("s2"), key("s3"), key("s9")] }))).toMatch(/stage that does not exist/);
  });

  it("refuses a key that rewards choosing everything or cannot be met", () => {
    const generous = key("s1");
    generous.levelRules[1] = { level: 3, minAcceptableSelected: 2 };
    expect(problems(study({ scoring: [generous, key("s2"), key("s3")] }))).toMatch(/chose everything would reach level 3/);
    const impossible = key("s1");
    impossible.levelRules[2] = { level: 4, minAcceptableSelected: 4, maxUnacceptableSelected: 0 };
    expect(problems(study({ scoring: [impossible, key("s2"), key("s3")] }))).toMatch(/more reasons than there are/);
  });

  it("needs a whole content note, and evidence for a stage that exists", () => {
    expect(problems(study({ content_note: "Mentions an injury." }))).toMatch(/what the case does not contain/);
    const link = { stageId: "s1", profile: "sample-arm", property: "payload_kg", note: "What an arm can lift." };
    expect(problems(study({ evidence: [link] }))).toBe("");
    expect(problems(study({ evidence: [{ ...link, stageId: "s9" }] }))).toMatch(/stage that does not exist \(s9\)/);
  });

  it("refuses links that leave the site and repeated slugs", () => {
    expect(problems(study({ links: [{ href: "//example.com", label: "Elsewhere" }] }))).toMatch(/links/);
    expect(problems(study(), study())).toMatch(/more than one case/);
  });
});
