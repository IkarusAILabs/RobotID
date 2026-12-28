import { describe, expect, it } from "vitest";
import { achievementByCode, badgeStage, badgeStateSentence, evidenceSentence, parseAchievements, parseCatalogue } from "./academy";

/** Shapes as `academy_catalogue()` and `my_achievements()` return them (jsonb). */
const catalogue = {
  competencies: [
    { code: "evidence_assessment", name: "Evidence assessment", short_code: "EA", weight_percent: 20, display_order: 2 },
  ],
  levels: [
    { level_no: 1, name: "Recognise" },
    { level_no: 2, name: "Apply" },
    { level_no: 3, name: "Decide" },
    { level_no: 4, name: "Contribute" },
  ],
  ranks: [{ code: "robotics_explorer", level_no: 1, name: "Robotics Explorer" }],
  lenses: [{ code: "evidence", name: "Evidence lens" }],
  badges: [
    {
      code: "evidence_claims",
      name: "Evidence & Claims",
      level_no: 2,
      criteria_narrative: "Apply level in evidence assessment, confirmed by a re-check.",
      lens: { code: "evidence", name: "Evidence lens" },
      competencies: [{ code: "evidence_assessment", name: "Evidence assessment", min_level_no: 2 }],
    },
  ],
};

const badgeRow = {
  code: "evidence_claims",
  name: "Evidence & Claims",
  level_no: 2,
  lens: { code: "evidence", name: "Evidence lens" },
  met: false,
  earned_at: null,
  evidence_count: 0,
  evidence: [],
  competencies: [
    { code: "evidence_assessment", name: "Evidence assessment", min_level_no: 2, confirmed_level_no: 0, met: false },
  ],
};

describe("the Academy catalogue", () => {
  it("parses the reference data and drops a malformed reply", () => {
    expect(parseCatalogue(catalogue)?.badges).toHaveLength(1);
    expect(parseCatalogue(catalogue)?.ranks[0]?.code).toBe("robotics_explorer");
    expect(parseCatalogue({ badges: [] })).toBeNull();
    expect(parseCatalogue(null)).toBeNull();
  });

  it("names the stage of a badge from its level", () => {
    expect(badgeStage(2)).toBe("Apply");
    expect(badgeStage(4)).toBe("Contribute");
    expect(badgeStage(0)).toBe("");
    expect(badgeStage(9)).toBe("");
  });
});

describe("a reader's own badges", () => {
  it("says what is still missing before the badge is earned", () => {
    const parsed = parseAchievements({ badges: [badgeRow], lenses: [] });
    expect(parsed).not.toBeNull();
    const badge = achievementByCode(parsed).get("evidence_claims");
    expect(badge?.met).toBe(false);
    expect(badge && badgeStateSentence(badge)).toMatch(/needs Apply, no confirmed level yet/);
  });

  it("says where the reader stands once a level is confirmed", () => {
    const parsed = parseAchievements({
      badges: [{ ...badgeRow, competencies: [{ ...badgeRow.competencies[0], confirmed_level_no: 1 }] }],
      lenses: [],
    });
    const badge = achievementByCode(parsed).get("evidence_claims");
    expect(badge && badgeStateSentence(badge)).toMatch(/you are at Recognise/);
  });

  it("marks a badge with every competency met as ready to be written", () => {
    const parsed = parseAchievements({
      badges: [{ ...badgeRow, competencies: [{ ...badgeRow.competencies[0], confirmed_level_no: 2, met: true }] }],
      lenses: [],
    });
    const badge = achievementByCode(parsed).get("evidence_claims");
    expect(badge && badgeStateSentence(badge)).toMatch(/Criteria met/);
  });

  it("keeps an earned badge on the record", () => {
    const parsed = parseAchievements({ badges: [{ ...badgeRow, met: true }], lenses: [] });
    const badge = achievementByCode(parsed).get("evidence_claims");
    expect(badge && badgeStateSentence(badge)).toMatch(/Earned/);
    expect(achievementByCode(parsed).get("safety_resilience")).toBeUndefined();
  });

  it("lists the evidence behind an earned badge", () => {
    const evidence = {
      competency_name: "Evidence assessment",
      level_no: 2,
      source_kind: "quiz_answer",
      check_title: "Evidence assessment: Apply",
      check_slug: "evidence-assessment-apply",
      passed_at: "2026-12-01T10:00:00+00:00",
      confirmed_at: "2026-12-09T10:00:00+00:00",
    };
    const parsed = parseAchievements({
      badges: [{ ...badgeRow, met: true, evidence_count: 1, evidence: [evidence] }],
      lenses: [],
    });
    const first = parsed?.badges[0]?.evidence[0];
    expect(first && evidenceSentence(first)).toBe(
      "Evidence assessment, Apply: passed 1 December 2026, confirmed by a re-check on 9 December 2026.",
    );
    expect(evidenceSentence({ ...evidence, source_kind: "rubric_score", confirmed_at: null })).toBe(
      "Evidence assessment, Apply: passed 1 December 2026.",
    );
  });

  it("still parses a reply from before the evidence was added", () => {
    const older = { ...badgeRow, evidence: undefined };
    expect(parseAchievements({ badges: [older], lenses: [] })?.badges[0]?.evidence).toEqual([]);
  });

  it("returns nothing for a reply that does not match the contract", () => {
    expect(parseAchievements({ badges: [{ code: "evidence_claims" }] })).toBeNull();
    expect(parseAchievements(null)).toBeNull();
  });
});
