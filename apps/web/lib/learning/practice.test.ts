import { describe, expect, it } from "vitest";
import { WORK_PATH } from "../readiness/work-path";
import {
  answersForAttempt,
  buildPracticeImport,
  parsePracticeRecord,
  parseScored,
  parseStartedAttempt,
  practiceQuizSlug,
  practiceQuizSource,
  practiceSourceHash,
  savePracticeFailure,
} from "./practice";

const lesson = WORK_PATH[0]!;

describe("practice quiz source", () => {
  it("mirrors the lesson questions with one correct option each", () => {
    const source = practiceQuizSource(lesson);
    expect(source.slug).toBe(`work-${lesson.slug}`);
    expect(source.lesson_path).toBe(`/ready/work/path/${lesson.slug}`);
    expect(source.questions).toHaveLength(lesson.questions.length);
    for (const q of source.questions) {
      expect(q.options.filter((o) => o.is_correct)).toHaveLength(1);
    }
  });

  it("uses slugs, keys and paths the database accepts", () => {
    for (const quiz of buildPracticeImport(WORK_PATH).quizzes) {
      expect(quiz.slug).toMatch(/^[a-z0-9][a-z0-9-]{2,79}$/);
      expect(quiz.lesson_path).toMatch(/^\/[a-z0-9/-]{1,200}$/);
      expect(quiz.source_hash).toMatch(/^[0-9a-f]{64}$/);
      for (const q of quiz.questions) {
        expect(q.item_key).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        for (const o of q.options) expect(o.option_key).toMatch(/^[a-z0-9][a-z0-9-]{0,39}$/);
      }
    }
  });

  it("hashes deterministically and changes when a question changes", () => {
    const source = practiceQuizSource(lesson);
    expect(practiceSourceHash(source)).toBe(practiceSourceHash(practiceQuizSource(lesson)));
    const edited = { ...source, questions: source.questions.map((q, i) => (i === 0 ? { ...q, stem: `${q.stem} ` } : q)) };
    expect(practiceSourceHash(edited)).not.toBe(practiceSourceHash(source));
  });

  it("gives every lesson its own quiz", () => {
    const slugs = buildPracticeImport(WORK_PATH).quizzes.map((q) => q.slug);
    expect(new Set(slugs).size).toBe(WORK_PATH.length);
    expect(slugs[0]).toBe(practiceQuizSlug(lesson.slug));
  });
});

describe("answersForAttempt", () => {
  const attempt = parseStartedAttempt({
    attempt_id: "a1",
    quiz_slug: "work-x",
    questions: [
      { question_id: "q1", item_key: "dod-1", stem: "?", options: [{ option_id: "o1", option_key: "a", text: "A" }, { option_id: "o2", option_key: "b", text: "B" }] },
      { question_id: "q2", item_key: "dod-2", stem: "?", options: [{ option_id: "o3", option_key: "a", text: "A" }, { option_id: "o4", option_key: "c", text: "C" }] },
    ],
  })!;

  it("maps question and option keys to the served ids", () => {
    expect(answersForAttempt(attempt, { "dod-1": "b", "dod-2": "c" })).toEqual([
      { question_id: "q1", selected_option_ids: ["o2"] },
      { question_id: "q2", selected_option_ids: ["o4"] },
    ]);
  });

  it("refuses missing answers and unknown options", () => {
    expect(answersForAttempt(attempt, { "dod-1": "b" })).toBeNull();
    expect(answersForAttempt(attempt, { "dod-1": "b", "dod-2": "z" })).toBeNull();
  });

  it("rejects a malformed start payload", () => {
    expect(parseStartedAttempt({ attempt_id: "a1" })).toBeNull();
    expect(parseStartedAttempt(null)).toBeNull();
  });
});

describe("parsing results", () => {
  it("accepts a consistent score only", () => {
    expect(parseScored({ attempt_id: "a1", correct: 1, total: 2 })).toEqual({ correct: 1, total: 2 });
    expect(parseScored({ correct: 3, total: 2 })).toBeNull();
    expect(parseScored({ error: "scoring_failed" })).toBeNull();
  });

  it("reads the practice record and ignores anything malformed", () => {
    const row = {
      quiz_slug: "work-demo-or-deployment",
      title: "Demo",
      lesson_path: "/ready/work/path/demo-or-deployment",
      last_practised_at: "2026-12-13T10:00:00+00:00",
      correct: 2,
      total: 2,
    };
    expect(parsePracticeRecord([row])).toEqual([row]);
    expect(parsePracticeRecord([{ quiz_slug: "x" }])).toEqual([]);
    expect(parsePracticeRecord(null)).toEqual([]);
  });

  it("maps database errors to what the reader is told", () => {
    expect(savePracticeFailure({ message: "not_signed_in: …" })).toEqual({ status: "signed_out" });
    expect(savePracticeFailure({ message: "quiz_out_of_date: …" })).toEqual({ status: "unavailable" });
    expect(savePracticeFailure({ message: "quiz_not_found: …" })).toEqual({ status: "unavailable" });
    expect(savePracticeFailure({ message: "rate_limited: …" })).toEqual({ status: "rate_limited" });
    expect(savePracticeFailure({ message: "invalid_answers: …" })).toEqual({ status: "invalid" });
    expect(savePracticeFailure(new Error("boom"))).toEqual({ status: "error" });
  });
});
