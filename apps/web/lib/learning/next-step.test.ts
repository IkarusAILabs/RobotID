import { describe, expect, it } from "vitest";
import type { AssessedCheck, CheckState } from "./checks";
import { parseContinueAnswer } from "./continue-card";
import { learningNextStep } from "./next-step";
import type { PracticeRecordEntry } from "./practice";

const LESSONS = [
  { slug: "one", title: "Lesson one" },
  { slug: "two", title: "Lesson two" },
];

function saved(slug: string): PracticeRecordEntry {
  return {
    quiz_slug: `work-${slug}`,
    title: slug,
    lesson_path: `/ready/work/path/${slug}`,
    last_practised_at: "2026-12-20T10:00:00Z",
    correct: 0,
    total: 2,
  };
}

function check(slug: string, status: CheckState["status"], extra: Partial<CheckState> = {}): AssessedCheck {
  return {
    slug,
    title: `Check ${slug}`,
    description: null,
    competency: "evidence_assessment",
    level_no: 1,
    question_count: 5,
    attempt_limit: 3,
    attempt_period_hours: 24,
    state: { status, recheck_due_at: null, confirmed_at: null, attempts_left: 3, next_attempt_at: null, ...extra },
  };
}

const ALL = [saved("one"), saved("two")];

describe("learningNextStep", () => {
  it("starts with the first lesson, then the first one without saved answers", () => {
    expect(learningNextStep(LESSONS, [], [])).toMatchObject({ title: "Lesson one", href: "/ready/work/path/one" });
    const second = learningNextStep(LESSONS, [saved("one")], [check("a", "available")]);
    expect(second?.title).toBe("Lesson two");
    expect(second?.text).toContain("Lesson 2 of 2");
    expect(learningNextStep(LESSONS, [saved("two")], [])?.title).toBe("Lesson one");
  });

  it("puts an open re-check before everything else", () => {
    expect(learningNextStep(LESSONS, [], [check("a", "available"), check("b", "recheck_due")])).toMatchObject({
      href: "/ready/checks/b",
      action: "Take the re-check",
    });
  });

  it("offers a check once every lesson is saved, skipping those that can't be taken", () => {
    const checks = [check("a", "confirmed"), check("b", "attempt_limit", { attempts_left: 0 }), check("c", "available")];
    expect(learningNextStep(LESSONS, ALL, checks)?.href).toBe("/ready/checks/c");
  });

  it("names the re-check that opens first when only waiting is left", () => {
    const step = learningNextStep(LESSONS, ALL, [
      check("late", "recheck_waiting", { recheck_due_at: "2027-01-09T10:00:00Z" }),
      check("soon", "recheck_waiting", { recheck_due_at: "2027-01-02T10:00:00Z" }),
    ]);
    expect(step?.title).toBe("Check soon");
    expect(step?.text).toContain("2 January");
  });

  it("has no step when everything is confirmed", () => {
    expect(learningNextStep(LESSONS, ALL, [check("a", "confirmed")])).toBeNull();
  });
});

describe("parseContinueAnswer", () => {
  const step = { title: "T", text: "X", href: "/ready", action: "Go" };

  it("reads an answer and never shows a step to a signed-out reader", () => {
    expect(parseContinueAnswer({ signedIn: true, step })).toEqual({ signedIn: true, step });
    expect(parseContinueAnswer({ signedIn: false, step })).toEqual({ signedIn: false, step: null });
  });

  it("drops malformed steps and links to other sites", () => {
    expect(parseContinueAnswer(null)).toBeNull();
    expect(parseContinueAnswer({ step })).toBeNull();
    for (const href of ["https://example.com", "//example.com", "/\\example.com", 3]) {
      expect(parseContinueAnswer({ signedIn: true, step: { ...step, href } })?.step).toBeNull();
    }
  });
});
