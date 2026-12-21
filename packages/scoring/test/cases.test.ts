import { describe, expect, it } from "vitest";
import { ScoringInputError, parseCaseScoringBundle, scoreCaseAttempt } from "../src/index.ts";

const levelRules = [
  { level: 2, minAcceptableSelected: 1 },
  { level: 3, minAcceptableSelected: 2, maxUnacceptableSelected: 1 },
  { level: 4, minAcceptableSelected: 3, maxUnacceptableSelected: 0 },
];
const key = (criterion: string, stageId: string) => ({
  criterion,
  stageId,
  candidateItemIds: ["a", "b", "c", "x", "y"].map((i) => `${stageId}-${i}`),
  acceptableItemIds: ["a", "b", "c"].map((i) => `${stageId}-${i}`),
  levelRules,
});
const raw = (over: Record<string, unknown> = {}) => ({
  kind: "case",
  attempt_id: "attempt",
  status: "submitted",
  rule: { id: "rule", family: "case_structured", version: "case-rubric-v1" },
  definition: {},
  responses: [],
  scoring_key: [key("R1", "s1"), key("R3", "s2"), key("R5", "s3")],
  ...over,
});
const select = (stageId: string, ...items: string[]) => ({ stageId, selectedItemIds: items.map((i) => `${stageId}-${i}`) });

describe("case scoring", () => {
  it("scores each criterion on the reasons selected at its stage", () => {
    const { keys } = parseCaseScoringBundle(raw());
    const { scores } = scoreCaseAttempt("standard", keys, [select("s1", "a", "b", "c"), select("s2", "a", "x"), select("s3")]);
    expect(scores.map((s) => [s.criterion, s.stage_id, s.level])).toEqual([
      ["R1", "s1", 4],
      ["R3", "s2", 2],
      ["R5", "s3", 1],
    ]);
  });

  it("does not reward selecting everything", () => {
    const { keys } = parseCaseScoringBundle(raw());
    const { scores } = scoreCaseAttempt("standard", keys, [select("s1", "a", "b", "c", "x", "y")]);
    expect(scores[0]?.level).toBe(2);
  });

  it("does not score a stage the reader's path did not reach", () => {
    const { keys } = parseCaseScoringBundle(raw());
    expect(scoreCaseAttempt("standard", keys, [select("s1", "a"), select("s3", "a")]).scores).toHaveLength(2);
    expect(() => scoreCaseAttempt("standard", keys, [select("elsewhere")])).toThrow(ScoringInputError);
  });

  it("ignores items from another stage", () => {
    const { keys } = parseCaseScoringBundle(raw());
    const { scores } = scoreCaseAttempt("standard", keys, [{ stageId: "s1", selectedItemIds: ["s2-a", "s2-b", "s2-c"] }]);
    expect(scores[0]).toMatchObject({ level: 1, acceptable_selected: 0, unacceptable_selected: 0 });
  });

  it("refuses a malformed bundle, another rule or a doubled key", () => {
    expect(() => parseCaseScoringBundle(null)).toThrow(ScoringInputError);
    expect(() => parseCaseScoringBundle(raw({ scoring_key: [] }))).toThrow(ScoringInputError);
    expect(() => parseCaseScoringBundle(raw({ rule: { id: "r", family: "case_structured", version: "v9" } }))).toThrow(/unsupported/);
    const { keys } = parseCaseScoringBundle(raw({ scoring_key: [key("R1", "s1"), key("R1", "s1")] }));
    expect(() => scoreCaseAttempt("standard", keys, [select("s1", "a")])).toThrow(/duplicate/);
  });
});
