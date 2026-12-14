import { describe, expect, it } from "vitest";
import {
  answersForCheck,
  levelLabel,
  parseChecks,
  parseProgress,
  parseScoredCheck,
  parseStartedCheck,
  startCheckFailure,
  stateSentence,
} from "./checks";

const check = {
  slug: "evidence-recognise",
  title: "Evidence assessment: Recognise",
  description: null,
  competency: "evidence_assessment",
  level_no: 1,
  question_count: 5,
  attempt_limit: 3,
  attempt_period_hours: 24,
  state: null,
};

describe("assessed checks", () => {
  it("parses the list and drops malformed rows", () => {
    expect(parseChecks([check])).toHaveLength(1);
    expect(parseChecks([{ ...check, competency: "nope" }])).toEqual([]);
    expect(parseChecks(null)).toEqual([]);
  });

  it("describes each state", () => {
    expect(stateSentence(null)).toMatch(/Sign in/);
    const base = { recheck_due_at: null, confirmed_at: null, attempts_left: 3, next_attempt_at: null };
    expect(stateSentence({ ...base, status: "available" })).toMatch(/3 attempts left/);
    expect(stateSentence({ ...base, status: "available", attempts_left: 1 })).toMatch(/1 attempt left/);
    expect(stateSentence({ ...base, status: "confirmed" })).toMatch(/Confirmed/);
    expect(stateSentence({ ...base, status: "recheck_due" })).toMatch(/re-check is open/);
    expect(stateSentence({ ...base, status: "recheck_waiting", recheck_due_at: "2026-12-21T10:00:00Z" })).toMatch(
      /21 December/,
    );
  });

  it("maps answers to served questions only", () => {
    const started = parseStartedCheck({
      attempt_id: "a1",
      is_recheck: false,
      questions: [
        { question_id: "q1", stem: "?", options: [{ option_id: "o1", text: "A" }, { option_id: "o2", text: "B" }] },
        { question_id: "q2", stem: "?", options: [{ option_id: "o3", text: "A" }, { option_id: "o4", text: "B" }] },
      ],
    })!;
    expect(answersForCheck(started, { q1: "o2", q2: "o3" })).toEqual([
      { question_id: "q1", selected_option_ids: ["o2"] },
      { question_id: "q2", selected_option_ids: ["o3"] },
    ]);
    expect(answersForCheck(started, { q1: "o2" })).toBeNull();
    expect(answersForCheck(started, { q1: "o2", q2: "o1" })).toBeNull();
  });

  it("parses scored results", () => {
    const ok = { correct: 4, total: 5, passed: true, is_recheck: false, confirmed: false, recheck_due_at: "2026-12-21T10:00:00Z" };
    expect(parseScoredCheck(ok)).toMatchObject({ passed: true });
    expect(parseScoredCheck({ correct: 1, total: 2 })).toBeNull();
  });

  it("maps start refusals", () => {
    expect(startCheckFailure({ message: "attempt_limit: x" })).toEqual({ status: "attempt_limit" });
    expect(startCheckFailure({ message: "recheck_not_due: x" })).toEqual({ status: "recheck_not_due" });
    expect(startCheckFailure({ message: "already_confirmed: x" })).toEqual({ status: "already_confirmed" });
    expect(startCheckFailure({ message: "quiz_not_found: x" })).toEqual({ status: "unavailable" });
    expect(startCheckFailure({ message: "not_signed_in: x" })).toEqual({ status: "signed_out" });
    expect(startCheckFailure(null)).toEqual({ status: "error" });
  });

  it("parses progress and names levels", () => {
    const p = parseProgress({
      competencies: [{ code: "critical_thinking", name: "Critical thinking", confirmed_level_no: 1, pending: [] }],
      ranks: [{ code: "robotics_explorer", level_no: 1, name: "Robotics Explorer", awarded_at: "2026-12-14T10:00:00Z" }],
    });
    expect(p?.ranks[0]?.name).toBe("Robotics Explorer");
    expect(levelLabel(1)).toBe("Recognise");
    expect(levelLabel(0)).toBe("Not yet shown");
  });
});
