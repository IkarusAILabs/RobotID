import { describe, expect, it } from "vitest";
import { QUIZ_KEYED_RULE, ScoringInputError, parseQuizScoringBundle, scoreQuizAttempt } from "../src/index.ts";

/** A bundle as learning.get_scoring_bundle returns it. */
function rawBundle(overrides: Record<string, unknown> = {}) {
  return {
    kind: "quiz",
    attempt_id: "att-1",
    purpose: "practice",
    status: "submitted",
    rule: { id: "rule-1", family: "quiz_keyed", version: "quiz-keyed-v1", rules: {} },
    answers: [
      { question_id: "q1", item_version: 1, selected_option_ids: ["o1"], correct_option_ids: ["o1"] },
      { question_id: "q2", item_version: 1, selected_option_ids: ["o3"], correct_option_ids: ["o4"] },
      { question_id: "q3", item_version: 2, selected_option_ids: ["o6", "o5"], correct_option_ids: ["o5", "o6"] },
    ],
    ...overrides,
  };
}

describe("parseQuizScoringBundle", () => {
  it("reads the database bundle", () => {
    const b = parseQuizScoringBundle(rawBundle());
    expect(b.attemptId).toBe("att-1");
    expect(b.rule).toEqual({ id: "rule-1", family: "quiz_keyed", version: "quiz-keyed-v1", rules: {} });
    expect(b.answers).toHaveLength(3);
    expect(b.answers[2]).toEqual({ questionId: "q3", selectedOptionIds: ["o6", "o5"], correctOptionIds: ["o5", "o6"] });
  });

  it("rejects anything that is not a quiz bundle", () => {
    expect(() => parseQuizScoringBundle(null)).toThrow(ScoringInputError);
    expect(() => parseQuizScoringBundle(rawBundle({ kind: "case" }))).toThrow(ScoringInputError);
    expect(() => parseQuizScoringBundle(rawBundle({ purpose: "quiz" }))).toThrow(ScoringInputError);
    expect(() => parseQuizScoringBundle(rawBundle({ answers: [] }))).toThrow(ScoringInputError);
    expect(() => parseQuizScoringBundle(rawBundle({ answers: [{ question_id: "q1", selected_option_ids: "o1" }] }))).toThrow(
      ScoringInputError,
    );
  });
});

describe("scoreQuizAttempt", () => {
  it("marks each answer by exact match with its key, in the shape apply_score_result expects", () => {
    expect(scoreQuizAttempt(parseQuizScoringBundle(rawBundle()))).toEqual({
      answers: [
        { question_id: "q1", is_correct: true },
        { question_id: "q2", is_correct: false },
        { question_id: "q3", is_correct: true },
      ],
    });
  });

  it("is deterministic", () => {
    const bundle = parseQuizScoringBundle(rawBundle());
    expect(scoreQuizAttempt(bundle)).toEqual(scoreQuizAttempt(bundle));
  });

  it("scores only practice attempts with the rule version it implements", () => {
    expect(QUIZ_KEYED_RULE).toEqual({ family: "quiz_keyed", version: "quiz-keyed-v1" });
    expect(() => scoreQuizAttempt(parseQuizScoringBundle(rawBundle({ purpose: "post_test" })))).toThrow(ScoringInputError);
    const other = rawBundle({ rule: { id: "rule-2", family: "quiz_keyed", version: "quiz-keyed-v2" } });
    expect(() => scoreQuizAttempt(parseQuizScoringBundle(other))).toThrow(ScoringInputError);
  });

  it("decides an assessed check against the pinned pass ratio", () => {
    const heldOut = (selected: string[], ratio: unknown = 0.8) =>
      parseQuizScoringBundle(
        rawBundle({
          purpose: "retrieval_check",
          rule: { id: "rule-h", family: "quiz_keyed", version: "quiz-held-out-v1", rules: { pass_ratio: ratio } },
          answers: ["a", "b", "c", "d", "e"].map((k, i) => ({
            question_id: `q${i}`,
            selected_option_ids: [selected[i] ?? "x"],
            correct_option_ids: [k],
          })),
        }),
      );
    expect(scoreQuizAttempt(heldOut(["a", "b", "c", "d", "x"])).outcome).toEqual({ passed: true });
    expect(scoreQuizAttempt(heldOut(["a", "b", "c", "x", "x"])).outcome).toEqual({ passed: false });
    expect(scoreQuizAttempt(heldOut(["a", "b", "c", "x", "x"], 0.6)).outcome).toEqual({ passed: true });
    expect(() => scoreQuizAttempt(heldOut(["a"], 1.5))).toThrow(ScoringInputError);
    expect(() => scoreQuizAttempt(heldOut(["a"], "0.8"))).toThrow(ScoringInputError);
    // A practice rule cannot score an assessed check, nor the reverse.
    const wrongRule = rawBundle({ purpose: "retrieval_check" });
    expect(() => scoreQuizAttempt(parseQuizScoringBundle(wrongRule))).toThrow(ScoringInputError);
    expect(scoreQuizAttempt(parseQuizScoringBundle(rawBundle())).outcome).toBeUndefined();
  });

  it("refuses a question that appears twice or has no key", () => {
    const twice = rawBundle({
      answers: [
        { question_id: "q1", selected_option_ids: ["o1"], correct_option_ids: ["o1"] },
        { question_id: "q1", selected_option_ids: ["o2"], correct_option_ids: ["o1"] },
      ],
    });
    expect(() => scoreQuizAttempt(parseQuizScoringBundle(twice))).toThrow(ScoringInputError);
    const noKey = rawBundle({ answers: [{ question_id: "q1", selected_option_ids: ["o1"], correct_option_ids: [] }] });
    expect(() => scoreQuizAttempt(parseQuizScoringBundle(noKey))).toThrow(ScoringInputError);
  });
});
