import { describe, expect, it } from "vitest";
import { WORK_PATH, findLesson } from "./work-path";

describe("Work and career path", () => {
  it("has five lessons with unique slugs and two answerable questions each", () => {
    expect(WORK_PATH).toHaveLength(5);
    expect(new Set(WORK_PATH.map((l) => l.slug)).size).toBe(5);
    for (const lesson of WORK_PATH) {
      expect(lesson.questions).toHaveLength(2);
      for (const q of lesson.questions) {
        expect(q.options.some((o) => o.id === q.answer)).toBe(true);
        expect(new Set(q.options.map((o) => o.id)).size).toBe(q.options.length);
      }
    }
  });

  it("finds lessons by slug", () => {
    expect(findLesson("reading-a-claim")?.index).toBe(1);
    expect(findLesson("nope")).toBeNull();
  });

  it("never scores people or jobs (readiness content policy)", () => {
    const text = JSON.stringify(WORK_PATH.map((l) => [l.title, l.summary, l.questions]));
    // "risk score" appears on purpose, as a wrong answer to choose against.
    expect(text).not.toMatch(/\d+\s?%|probability of/i);
  });
});
