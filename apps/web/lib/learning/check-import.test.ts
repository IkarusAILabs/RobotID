import { describe, expect, it } from "vitest";
import { parseCheckImport, problemSummary } from "./check-import";

const TODAY = "2026-12-21";

interface Question {
  item_key: string;
  stem: string;
  explanation: string;
  options: { option_key: string; text: string; is_correct: boolean }[];
}

interface Check {
  slug: string;
  title: string;
  competency: string;
  level: number;
  draw_count: number;
  review: { written_by: string; reviewed_by: string; reviewed_on: string } | undefined;
  questions: Question[];
}

function question(n: number, over: Partial<Question> = {}): Question {
  return {
    item_key: `sample-${n}`,
    stem: `Sample question ${n}?`,
    explanation: "Sample explanation.",
    options: [
      { option_key: "a", text: "Sample answer", is_correct: true },
      { option_key: "b", text: "Not the sample answer", is_correct: false },
      { option_key: "c", text: "Also not it", is_correct: false },
    ],
    ...over,
  };
}

function check(over: Partial<Check> = {}): Check {
  return {
    slug: "sample-bank",
    title: "Sample bank",
    competency: "evidence_assessment",
    level: 1,
    draw_count: 6,
    review: { written_by: "Author", reviewed_by: "Reviewer", reviewed_on: "2026-12-20" },
    questions: Array.from({ length: 12 }, (_, i) => question(i + 1)),
    ...over,
  };
}

function problems(...checks: unknown[]): string {
  const result = parseCheckImport({ checks }, TODAY);
  return result.ok ? "" : result.problems.join("\n");
}

describe("assessed-check import", () => {
  it("accepts a reviewed bank", () => {
    expect(parseCheckImport({ checks: [check()] }, TODAY).ok).toBe(true);
  });

  it("refuses a bank without a review by someone else", () => {
    const review = { written_by: "Author", reviewed_by: "", reviewed_on: "" };
    expect(problems(check({ review }))).toMatch(/sample-bank: not reviewed yet/);
    expect(problems(check({ review: { ...review, reviewed_by: "Reviewer", reviewed_on: "2026-02-30" } }))).toMatch(/not reviewed yet/);
    expect(problems(check({ review: { ...review, reviewed_by: "author", reviewed_on: "2026-12-20" } }))).toMatch(/other than the author/);
    expect(problems(check({ review: { ...review, reviewed_by: "Reviewer", reviewed_on: "2026-12-22" } }))).toMatch(/in the future/);
    expect(problems(check({ review: undefined }))).toMatch(/^sample-bank, review: /);
  });

  it("needs twice as many questions as are drawn", () => {
    expect(problems(check({ draw_count: 7 }))).toMatch(/has 12 questions and needs at least 14/);
  });

  it("needs exactly one right answer, because readers choose one", () => {
    const options = question(1).options;
    const two = question(1, { options: options.map((o) => ({ ...o, is_correct: o.option_key !== "c" })) });
    const none = question(2, { options: options.map((o) => ({ ...o, is_correct: false })) });
    const rest = Array.from({ length: 10 }, (_, i) => question(i + 3));
    const found = problems(check({ questions: [two, none, ...rest] }));
    expect(found).toMatch(/sample-1: needs exactly one right answer, and has 2/);
    expect(found).toMatch(/sample-2: needs exactly one right answer, and has 0/);
  });

  it("names repeated slugs, questions and options", () => {
    expect(problems(check(), check())).toMatch(/used by more than one check/);
    const questions = [...check().questions.slice(0, 11), question(1)];
    expect(problems(check({ questions }))).toMatch(/question key sample-1 is used twice/);
    const same = question(1, { options: question(1).options.map((o) => ({ ...o, text: "Same" })) });
    expect(problems(check({ questions: [same, ...check().questions.slice(1)] }))).toMatch(/say the same thing/);
  });

  it("refuses a bank that can be passed by picking the longest option", () => {
    const questions = check().questions.map((q) => ({
      ...q,
      options: q.options.map((o) => (o.is_correct ? { ...o, text: "The sample answer, which is by far the longest" } : o)),
    }));
    expect(problems(check({ questions }))).toMatch(/longest option in 12 of 12 questions/);
  });

  it("says where a badly formed field is", () => {
    const bad = [question(1, { stem: "" }), ...check().questions.slice(1)];
    expect(problems(check({ questions: bad }))).toMatch(/^sample-bank, sample-1, stem: /);
    expect(problems(check({ level: 4 }))).toMatch(/^sample-bank, level: /);
    expect(parseCheckImport({ checks: [] }, TODAY).ok).toBe(false);
    expect(parseCheckImport(null, TODAY).ok).toBe(false);
  });

  it("summarises a long list of problems", () => {
    expect(problemSummary(["One.", "Two.", "Three."], 2)).toBe("Nothing was imported. One. Two. And 1 more.");
    expect(problemSummary(["One."])).toBe("Nothing was imported. One.");
  });
});
