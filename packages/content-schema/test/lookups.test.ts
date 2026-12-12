import { describe, expect, it } from "vitest";
import {
  APP_ROLE_VALUES,
  CHALLENGE_DIMENSION_ROLLUP,
  CHALLENGE_DIMENSION_VALUES,
  CLASSIFICATION_TIERS,
  CLASSIFICATION_TIER_VALUES,
  COMPETENCY_SHORT_CODE,
  COMPETENCY_VALUES,
  CompetencySchema,
  DB_ENUMS,
  DEPLOYMENT_STATUS_MAPPING,
  DEPLOYMENT_STATUS_VALUES,
  DN_SEVEN_STAGE_DECISION_STAGE_NOS,
  DN_SEVEN_STAGE_SEQUENCE,
  EVIDENCE_ATTRIBUTE_NUMBER,
  EVIDENCE_ATTRIBUTE_VALUES,
  EVIDENCE_CLASS_DISPLAY,
  MATURITY_LABEL_VALUES,
  MaturityLabelSchema,
  RANK_VALUES,
  RUBRIC_CRITERION_TEMPLATES,
  RUBRIC_CRITERION_VALUES,
  SPECIAL_ACHIEVEMENT_INFO,
  SPECIAL_ACHIEVEMENT_VALUES,
  competencyLevelName,
  rankDisplayName,
  rankForLevelNo,
  rubricLevelName,
} from "../src/index.ts";

describe("maturity labels", () => {
  it("are exactly Existing / Emerging / Speculative", () => {
    expect(MATURITY_LABEL_VALUES).toEqual(["existing", "emerging", "speculative"]);
    expect(MaturityLabelSchema.safeParse("hypothetical").success).toBe(false);
  });
});

describe("deployment statuses", () => {
  it("has the 11 seeded statuses with §15 mappings", () => {
    expect(DEPLOYMENT_STATUS_VALUES).toHaveLength(11);
    expect(Object.keys(DEPLOYMENT_STATUS_MAPPING).sort()).toEqual([...DEPLOYMENT_STATUS_VALUES].sort());
    expect(DEPLOYMENT_STATUS_MAPPING.pilot.mapsToMaturity).toBe("emerging");
    expect(DEPLOYMENT_STATUS_MAPPING.discontinued).toEqual({
      mapsToMaturity: "existing",
      observatoryColumn: null,
      displaySuffix: "discontinued",
    });
    expect(DEPLOYMENT_STATUS_MAPPING.status_unclear.mapsToMaturity).toBeNull();
  });

  it("only uses observatory columns from the DB enum", () => {
    for (const m of Object.values(DEPLOYMENT_STATUS_MAPPING)) {
      if (m.observatoryColumn !== null) {
        expect(DB_ENUMS.observatory_column).toContain(m.observatoryColumn);
      }
    }
  });
});

describe("classification tiers", () => {
  it("are the five DB codes with short codes RTF/RDC/ED/HE/FIC", () => {
    expect(CLASSIFICATION_TIER_VALUES).toEqual([
      "real_technology_foundation",
      "research_demonstrated",
      "emerging_development",
      "hypothetical_extrapolation",
      "fictional",
    ]);
    expect(CLASSIFICATION_TIER_VALUES.map((t) => CLASSIFICATION_TIERS[t].shortCode)).toEqual([
      "RTF",
      "RDC",
      "ED",
      "HE",
      "FIC",
    ]);
  });

  it("fictional has no maturity and needs no source; HE needs extrapolated_from", () => {
    expect(CLASSIFICATION_TIERS.fictional.mapsToMaturity).toBeNull();
    expect(CLASSIFICATION_TIERS.fictional.requiresSource).toBe(false);
    expect(CLASSIFICATION_TIERS.hypothetical_extrapolation.requiresExtrapolatedFrom).toBe(true);
    expect(CLASSIFICATION_TIERS.hypothetical_extrapolation.mapsToMaturity).toBe("speculative");
  });

  it("uses only TRL bands from the DB enum", () => {
    for (const t of Object.values(CLASSIFICATION_TIERS)) {
      for (const band of t.allowedTrlBands) expect(DB_ENUMS.trl_band).toContain(band);
    }
  });
});

describe("evidence classes and attributes", () => {
  it("display text covers every evidence class", () => {
    expect(Object.keys(EVIDENCE_CLASS_DISPLAY)).toEqual([...DB_ENUMS.evidence_class]);
  });

  it("has eleven evidence-profile attributes A1–A11", () => {
    expect(EVIDENCE_ATTRIBUTE_VALUES).toHaveLength(11);
    expect(EVIDENCE_ATTRIBUTE_VALUES.map((a) => EVIDENCE_ATTRIBUTE_NUMBER[a])).toEqual(
      Array.from({ length: 11 }, (_, i) => `A${i + 1}`),
    );
  });
});

describe("competencies and D&N dimensions", () => {
  it("has five competencies with short codes", () => {
    expect(COMPETENCY_VALUES).toHaveLength(5);
    expect(COMPETENCY_VALUES.map((c) => COMPETENCY_SHORT_CODE[c])).toEqual(["SU", "EA", "CT", "SA", "RDM"]);
    expect(CompetencySchema.safeParse("risk_awareness").success).toBe(false);
  });

  it("rolls six dimensions into five competencies (DL80)", () => {
    expect(CHALLENGE_DIMENSION_VALUES).toHaveLength(6);
    expect(CHALLENGE_DIMENSION_ROLLUP.risk_awareness).toEqual({ rollsUpTo: "safety_awareness", rollupGroup: "safety_pair" });
    expect(CHALLENGE_DIMENSION_ROLLUP.human_safety).toEqual({ rollsUpTo: "safety_awareness", rollupGroup: "safety_pair" });
    expect(CHALLENGE_DIMENSION_ROLLUP.ethical_judgement.rollsUpTo).toBe("responsible_decision_making");
    const targets = new Set(Object.values(CHALLENGE_DIMENSION_ROLLUP).map((r) => r.rollsUpTo));
    expect([...targets].sort()).toEqual([...COMPETENCY_VALUES].sort());
  });

  it("names levels Recognise/Apply/Decide/Contribute", () => {
    expect([1, 2, 3, 4].map((n) => competencyLevelName(n as 1 | 2 | 3 | 4))).toEqual([
      "Recognise",
      "Apply",
      "Decide",
      "Contribute",
    ]);
  });
});

describe("ranks", () => {
  it("displays as 'Level n · Name'", () => {
    expect(RANK_VALUES.map(rankDisplayName)).toEqual([
      "Level 1 · Robotics Explorer",
      "Level 2 · Robotics Analyst",
      "Level 3 · Safety Specialist",
      "Level 4 · Systems Strategist",
      "Level 5 · Responsible AI Leader",
    ]);
    expect(rankForLevelNo(3)).toBe("safety_specialist");
  });
});

describe("rubric", () => {
  it("has R1–R7 with R7 restricted to dn_seven_stage", () => {
    expect(RUBRIC_CRITERION_VALUES).toEqual(["R1", "R2", "R3", "R4", "R5", "R6", "R7"]);
    expect(RUBRIC_CRITERION_TEMPLATES.R7).toEqual(["dn_seven_stage"]);
    expect(RUBRIC_CRITERION_TEMPLATES.R1).toEqual(["standard", "dn_seven_stage"]);
    expect(rubricLevelName(3)).toBe("Proficient");
  });
});

describe("D&N seven-stage template", () => {
  it("fixes the stage sequence and the four decision points", () => {
    expect(DN_SEVEN_STAGE_SEQUENCE).toEqual([
      "discover",
      "foundations",
      "dream",
      "nightmare",
      "safeguards",
      "governance",
      "assessment",
    ]);
    for (const s of DN_SEVEN_STAGE_SEQUENCE) expect(DB_ENUMS.stage_type).toContain(s);
    expect(DN_SEVEN_STAGE_DECISION_STAGE_NOS).toEqual([3, 4, 5, 6]);
  });
});

describe("special achievements and roles", () => {
  it("has the six renamed achievements (DL88)", () => {
    expect(SPECIAL_ACHIEVEMENT_VALUES.map((a) => SPECIAL_ACHIEVEMENT_INFO[a].name)).toEqual([
      "Daybreak",
      "Lantern",
      "Twin Paths",
      "Signal Reader",
      "Tomorrow's Steward",
      "Foresight Architect",
    ]);
  });

  it("has the six conventions roles; staff roles are a subset", () => {
    expect(APP_ROLE_VALUES).toEqual(["anon", "learner", "editor", "senior_editor", "admin", "research_service"]);
    for (const r of DB_ENUMS.staff_role) expect(APP_ROLE_VALUES).toContain(r);
  });
});
