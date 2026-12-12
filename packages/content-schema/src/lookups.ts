// Seeded lookup-table vocabularies (database_design.md §5.2, §7.2, §15) and other closed
// vocabularies from the strategy documents. Codes marked [PROPOSED CODE] are not spelled out
// in database_design.md and were chosen here; they must match the seed migration.
import { z } from "zod";
import type { CaseTemplate, ObservatoryColumn, StageType, TrlBand } from "./db-enums.ts";

// ---------------------------------------------------------------------------
// Maturity labels (brief §8; content.maturity_labels, exactly 3 rows)
// ---------------------------------------------------------------------------
export const MATURITY_LABEL_VALUES = ["existing", "emerging", "speculative"] as const;
export const MaturityLabelSchema = z.enum(MATURITY_LABEL_VALUES);
export type MaturityLabel = (typeof MATURITY_LABEL_VALUES)[number];

export const MATURITY_LABEL_DISPLAY: Readonly<Record<MaturityLabel, string>> = {
  existing: "Existing",
  emerging: "Emerging",
  speculative: "Speculative",
};

// ---------------------------------------------------------------------------
// Deployment statuses (content.deployment_statuses, 11 rows, §15 / DL19)
// ---------------------------------------------------------------------------
export const DEPLOYMENT_STATUS_VALUES = [
  "announced",
  "concept",
  "research",
  "research_concluded",
  "prototype",
  "testing",
  "pilot",
  "commercially_available",
  "operational",
  "discontinued",
  "status_unclear",
] as const;
export const DeploymentStatusSchema = z.enum(DEPLOYMENT_STATUS_VALUES);
export type DeploymentStatus = (typeof DEPLOYMENT_STATUS_VALUES)[number];

export interface DeploymentStatusMapping {
  readonly mapsToMaturity: MaturityLabel | null;
  readonly observatoryColumn: ObservatoryColumn | null;
  readonly displaySuffix: string | null;
}

/** Seed mapping from §15. `status_unclear` maps to null: an editor must choose. */
export const DEPLOYMENT_STATUS_MAPPING: Readonly<Record<DeploymentStatus, DeploymentStatusMapping>> = {
  announced: { mapsToMaturity: "speculative", observatoryColumn: null, displaySuffix: null },
  concept: { mapsToMaturity: "speculative", observatoryColumn: null, displaySuffix: null },
  research: { mapsToMaturity: "emerging", observatoryColumn: "research", displaySuffix: null },
  research_concluded: { mapsToMaturity: "emerging", observatoryColumn: "research", displaySuffix: null },
  prototype: { mapsToMaturity: "emerging", observatoryColumn: "experimental", displaySuffix: null },
  testing: { mapsToMaturity: "emerging", observatoryColumn: "experimental", displaySuffix: null },
  pilot: { mapsToMaturity: "emerging", observatoryColumn: "experimental", displaySuffix: null },
  commercially_available: { mapsToMaturity: "existing", observatoryColumn: "commercial", displaySuffix: null },
  operational: { mapsToMaturity: "existing", observatoryColumn: "operational", displaySuffix: null },
  discontinued: { mapsToMaturity: "existing", observatoryColumn: null, displaySuffix: "discontinued" },
  status_unclear: { mapsToMaturity: null, observatoryColumn: null, displaySuffix: null },
};

// ---------------------------------------------------------------------------
// Classification tiers (D&N spec §4; content.classification_tiers, 5 rows)
// ---------------------------------------------------------------------------
export const CLASSIFICATION_TIER_VALUES = [
  "real_technology_foundation",
  "research_demonstrated",
  "emerging_development",
  "hypothetical_extrapolation",
  "fictional",
] as const;
export const ClassificationTierSchema = z.enum(CLASSIFICATION_TIER_VALUES);
export type ClassificationTier = (typeof CLASSIFICATION_TIER_VALUES)[number];

export const CLASSIFICATION_TIER_SHORT_CODE_VALUES = ["RTF", "RDC", "ED", "HE", "FIC"] as const;
export const ClassificationTierShortCodeSchema = z.enum(CLASSIFICATION_TIER_SHORT_CODE_VALUES);
export type ClassificationTierShortCode = (typeof CLASSIFICATION_TIER_SHORT_CODE_VALUES)[number];

export interface ClassificationTierDefinition {
  readonly code: ClassificationTier;
  readonly shortCode: ClassificationTierShortCode;
  readonly displayLabel: string;
  readonly mapsToMaturity: MaturityLabel | null;
  readonly allowedTrlBands: readonly TrlBand[];
  readonly requiresSource: boolean;
  readonly requiresExtrapolatedFrom: boolean;
}

export const CLASSIFICATION_TIERS: Readonly<Record<ClassificationTier, ClassificationTierDefinition>> = {
  real_technology_foundation: {
    code: "real_technology_foundation",
    shortCode: "RTF",
    displayLabel: "Real technology foundation",
    mapsToMaturity: "existing",
    allowedTrlBands: ["trl_8_9"],
    requiresSource: true,
    requiresExtrapolatedFrom: false,
  },
  research_demonstrated: {
    code: "research_demonstrated",
    shortCode: "RDC",
    displayLabel: "Research-demonstrated capability",
    mapsToMaturity: "emerging",
    allowedTrlBands: ["trl_3_4", "trl_5_7"],
    requiresSource: true,
    requiresExtrapolatedFrom: false,
  },
  emerging_development: {
    code: "emerging_development",
    shortCode: "ED",
    displayLabel: "Emerging development",
    mapsToMaturity: "emerging",
    allowedTrlBands: ["trl_5_7"],
    requiresSource: true,
    requiresExtrapolatedFrom: false,
  },
  hypothetical_extrapolation: {
    code: "hypothetical_extrapolation",
    shortCode: "HE",
    displayLabel: "Hypothetical extrapolation",
    mapsToMaturity: "speculative",
    allowedTrlBands: ["trl_1_2_or_nd"],
    requiresSource: true,
    requiresExtrapolatedFrom: true,
  },
  fictional: {
    code: "fictional",
    shortCode: "FIC",
    displayLabel: "Fictional",
    mapsToMaturity: null,
    allowedTrlBands: [],
    requiresSource: false,
    requiresExtrapolatedFrom: false,
  },
};

/** Tiers that must never be treated as established fact (R7 cap, D&N spec §8.4). */
export const SPECULATIVE_OR_FICTIONAL_TIERS: readonly ClassificationTier[] = [
  "hypothetical_extrapolation",
  "fictional",
];

// ---------------------------------------------------------------------------
// Evidence classes: display text (brief §7 A2). Values are the DB enum evidence_class.
// ---------------------------------------------------------------------------
export const EVIDENCE_CLASS_DISPLAY = {
  IV: "Independently verified",
  MD: "Manufacturer documented",
  RD: "Research demonstrated",
  PR: "Publicly reported",
  UC: "Unverified claim",
} as const;

// ---------------------------------------------------------------------------
// Evidence-profile attributes A1–A11 (brief §7). Never summed into a number.
// [PROPOSED CODE] snake_case codes.
// ---------------------------------------------------------------------------
export const EVIDENCE_ATTRIBUTE_VALUES = [
  "autonomy_mode",
  "evidence_classification",
  "development_and_deployment_status",
  "human_involvement_and_oversight",
  "demonstrated_vs_claimed_capabilities",
  "technical_limitations",
  "safety_mechanisms",
  "known_uncertainties",
  "potential_beneficial_applications",
  "potential_misuse_implications",
  "ethical_and_governance_questions",
] as const;
export const EvidenceAttributeSchema = z.enum(EVIDENCE_ATTRIBUTE_VALUES);
export type EvidenceAttribute = (typeof EVIDENCE_ATTRIBUTE_VALUES)[number];

export const EVIDENCE_ATTRIBUTE_NUMBER: Readonly<Record<EvidenceAttribute, string>> = {
  autonomy_mode: "A1",
  evidence_classification: "A2",
  development_and_deployment_status: "A3",
  human_involvement_and_oversight: "A4",
  demonstrated_vs_claimed_capabilities: "A5",
  technical_limitations: "A6",
  safety_mechanisms: "A7",
  known_uncertainties: "A8",
  potential_beneficial_applications: "A9",
  potential_misuse_implications: "A10",
  ethical_and_governance_questions: "A11",
};

// ---------------------------------------------------------------------------
// Competencies (CPF; content.competencies, 5 rows). [PROPOSED CODE] snake_case codes;
// short codes SU/EA/CT/SA/RDM are those used in database_design.md §15.
// Weights live in @platform/scoring (they are scoring configuration).
// ---------------------------------------------------------------------------
export const COMPETENCY_VALUES = [
  "scientific_understanding",
  "evidence_assessment",
  "critical_thinking",
  "safety_awareness",
  "responsible_decision_making",
] as const;
export const CompetencySchema = z.enum(COMPETENCY_VALUES);
export type Competency = (typeof COMPETENCY_VALUES)[number];

export const COMPETENCY_SHORT_CODE: Readonly<Record<Competency, string>> = {
  scientific_understanding: "SU",
  evidence_assessment: "EA",
  critical_thinking: "CT",
  safety_awareness: "SA",
  responsible_decision_making: "RDM",
};

export const COMPETENCY_NAME: Readonly<Record<Competency, string>> = {
  scientific_understanding: "Scientific understanding",
  evidence_assessment: "Evidence assessment",
  critical_thinking: "Critical thinking",
  safety_awareness: "Safety awareness",
  responsible_decision_making: "Responsible decision-making",
};

// ---------------------------------------------------------------------------
// Competency levels (content.competency_levels: level_no 1–4)
// ---------------------------------------------------------------------------
export const COMPETENCY_LEVEL_NAMES = ["Recognise", "Apply", "Decide", "Contribute"] as const;
export type CompetencyLevelName = (typeof COMPETENCY_LEVEL_NAMES)[number];
/** 1 Recognise · 2 Apply · 3 Decide · 4 Contribute. */
export type CompetencyLevelNo = 1 | 2 | 3 | 4;
/** 0 means "no confirmed level yet" (learning.user_progress.confirmed_level_no default). */
export type ConfirmedLevelNo = 0 | CompetencyLevelNo;
export const CompetencyLevelNoSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export const ConfirmedLevelNoSchema = z.union([z.literal(0), CompetencyLevelNoSchema]);

export const COMPETENCY_LEVEL = {
  recognise: 1,
  apply: 2,
  decide: 3,
  contribute: 4,
} as const satisfies Record<string, CompetencyLevelNo>;

export function competencyLevelName(levelNo: CompetencyLevelNo): CompetencyLevelName {
  return COMPETENCY_LEVEL_NAMES[levelNo - 1] as CompetencyLevelName;
}

// ---------------------------------------------------------------------------
// D&N challenge dimensions (content.challenge_dimensions, 6 rows, DL80)
// ---------------------------------------------------------------------------
export const CHALLENGE_DIMENSION_VALUES = [
  "scientific_understanding",
  "evidence_assessment",
  "critical_thinking",
  "risk_awareness",
  "human_safety",
  "ethical_judgement",
] as const;
export const ChallengeDimensionSchema = z.enum(CHALLENGE_DIMENSION_VALUES);
export type ChallengeDimension = (typeof CHALLENGE_DIMENSION_VALUES)[number];

export interface ChallengeDimensionRollup {
  readonly rollsUpTo: Competency;
  /** Dimensions sharing a group must ALL meet a level for the competency to count at it. */
  readonly rollupGroup: "safety_pair" | null;
}

export const CHALLENGE_DIMENSION_ROLLUP: Readonly<Record<ChallengeDimension, ChallengeDimensionRollup>> = {
  scientific_understanding: { rollsUpTo: "scientific_understanding", rollupGroup: null },
  evidence_assessment: { rollsUpTo: "evidence_assessment", rollupGroup: null },
  critical_thinking: { rollsUpTo: "critical_thinking", rollupGroup: null },
  risk_awareness: { rollsUpTo: "safety_awareness", rollupGroup: "safety_pair" },
  human_safety: { rollsUpTo: "safety_awareness", rollupGroup: "safety_pair" },
  ethical_judgement: { rollsUpTo: "responsible_decision_making", rollupGroup: null },
};

// ---------------------------------------------------------------------------
// Achievement types (content.achievement_types, 2 rows, DL82)
// ---------------------------------------------------------------------------
export const ACHIEVEMENT_TYPE_VALUES = ["core_badge", "special_achievement"] as const;
export const AchievementTypeSchema = z.enum(ACHIEVEMENT_TYPE_VALUES);
export type AchievementType = (typeof ACHIEVEMENT_TYPE_VALUES)[number];

// ---------------------------------------------------------------------------
// Ranks (content.progression_levels, level_no 1–5; displayed "Level n · Name")
// [PROPOSED CODE] rank ids.
// ---------------------------------------------------------------------------
export const RANK_VALUES = [
  "robotics_explorer",
  "robotics_analyst",
  "safety_specialist",
  "systems_strategist",
  "responsible_ai_leader",
] as const;
export const RankSchema = z.enum(RANK_VALUES);
export type Rank = (typeof RANK_VALUES)[number];
export type RankLevelNo = 1 | 2 | 3 | 4 | 5;

export const RANK_NAME: Readonly<Record<Rank, string>> = {
  robotics_explorer: "Robotics Explorer",
  robotics_analyst: "Robotics Analyst",
  safety_specialist: "Safety Specialist",
  systems_strategist: "Systems Strategist",
  responsible_ai_leader: "Responsible AI Leader",
};

export const RANK_LEVEL_NO: Readonly<Record<Rank, RankLevelNo>> = {
  robotics_explorer: 1,
  robotics_analyst: 2,
  safety_specialist: 3,
  systems_strategist: 4,
  responsible_ai_leader: 5,
};

export const RANK_DISCLAIMER = "Levels reflect learning on RobotID, not a professional qualification.";

export function rankForLevelNo(levelNo: RankLevelNo): Rank {
  return RANK_VALUES[levelNo - 1] as Rank;
}

/** "Level n · Name" (brief §10.3; progression_levels.display_name). */
export function rankDisplayName(rank: Rank): string {
  return `Level ${RANK_LEVEL_NO[rank]} · ${RANK_NAME[rank]}`;
}

// ---------------------------------------------------------------------------
// Rubric (content.rubric_criteria R1–R7, content.rubric_levels 1–4)
// ---------------------------------------------------------------------------
export const RUBRIC_CRITERION_VALUES = ["R1", "R2", "R3", "R4", "R5", "R6", "R7"] as const;
export const RubricCriterionSchema = z.enum(RUBRIC_CRITERION_VALUES);
export type RubricCriterion = (typeof RUBRIC_CRITERION_VALUES)[number];

export const RUBRIC_CRITERION_NAME: Readonly<Record<RubricCriterion, string>> = {
  R1: "Issue recognition",
  R2: "Stakeholders and perspectives",
  R3: "Use of evidence",
  R4: "Application of a framework or principle",
  R5: "Objections and residual risk",
  R6: "Proportionate, actionable decision",
  R7: "Balanced reasoning",
};

/** rubric_criteria.applies_to_templates: R1–R6 both templates; R7 dn_seven_stage only. */
export const RUBRIC_CRITERION_TEMPLATES: Readonly<Record<RubricCriterion, readonly CaseTemplate[]>> = {
  R1: ["standard", "dn_seven_stage"],
  R2: ["standard", "dn_seven_stage"],
  R3: ["standard", "dn_seven_stage"],
  R4: ["standard", "dn_seven_stage"],
  R5: ["standard", "dn_seven_stage"],
  R6: ["standard", "dn_seven_stage"],
  R7: ["dn_seven_stage"],
};

export const RUBRIC_LEVEL_NAMES = ["Beginning", "Developing", "Proficient", "Advanced"] as const;
export type RubricLevelName = (typeof RUBRIC_LEVEL_NAMES)[number];
/** 1 Beginning · 2 Developing · 3 Proficient · 4 Advanced. */
export type RubricLevelNo = 1 | 2 | 3 | 4;
export const RubricLevelNoSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);

export const RUBRIC_LEVEL = {
  beginning: 1,
  developing: 2,
  proficient: 3,
  advanced: 4,
} as const satisfies Record<string, RubricLevelNo>;

export function rubricLevelName(levelNo: RubricLevelNo): RubricLevelName {
  return RUBRIC_LEVEL_NAMES[levelNo - 1] as RubricLevelName;
}

// ---------------------------------------------------------------------------
// D&N seven-stage template (D&N spec §8.1–8.2; database_design.md §7.9)
// ---------------------------------------------------------------------------
/** Stage n (1-based) has DN_SEVEN_STAGE_SEQUENCE[n - 1]. */
export const DN_SEVEN_STAGE_SEQUENCE = [
  "discover",
  "foundations",
  "dream",
  "nightmare",
  "safeguards",
  "governance",
  "assessment",
] as const satisfies readonly StageType[];

/** Stage numbers that are branching decision points in dn_seven_stage (exactly 4). */
export const DN_SEVEN_STAGE_DECISION_STAGE_NOS = [3, 4, 5, 6] as const;

/** Standard cases: 3–6 decision points (brief §10.1). */
export const STANDARD_DECISION_POINTS = { min: 3, max: 6 } as const;

/** Decision stages offer 3–5 options (IA), including ≥ 1 gather-or-escalate option. */
export const DECISION_STAGE_OPTIONS = { min: 3, max: 5 } as const;

// ---------------------------------------------------------------------------
// Special achievements (CPF authoritative criteria table; DL88). [PROPOSED CODE]
// ---------------------------------------------------------------------------
export const SPECIAL_ACHIEVEMENT_VALUES = [
  "daybreak",
  "lantern",
  "twin_paths",
  "signal_reader",
  "tomorrows_steward",
  "foresight_architect",
] as const;
export const SpecialAchievementSchema = z.enum(SPECIAL_ACHIEVEMENT_VALUES);
export type SpecialAchievement = (typeof SPECIAL_ACHIEVEMENT_VALUES)[number];

export const SPECIAL_ACHIEVEMENT_SUBTITLE = "DREAMS & NIGHTMARES achievement";

export const SPECIAL_ACHIEVEMENT_INFO: Readonly<
  Record<SpecialAchievement, { readonly name: string; readonly formerlyName: string }>
> = {
  daybreak: { name: "Daybreak", formerlyName: "Future Dreamer" },
  lantern: { name: "Lantern", formerlyName: "Nightmare Investigator" },
  twin_paths: { name: "Twin Paths", formerlyName: "Dual-Use Analyst" },
  signal_reader: { name: "Signal Reader", formerlyName: "Emerging Technology Explorer" },
  tomorrows_steward: { name: "Tomorrow's Steward", formerlyName: "Responsible Innovation Guardian" },
  foresight_architect: { name: "Foresight Architect", formerlyName: "Future Risk Strategist" },
};

// ---------------------------------------------------------------------------
// Roles (architecture/_conventions; database_design.md §4). Staff roles are the DB enum staff_role.
// ---------------------------------------------------------------------------
export const APP_ROLE_VALUES = ["anon", "learner", "editor", "senior_editor", "admin", "research_service"] as const;
export const AppRoleSchema = z.enum(APP_ROLE_VALUES);
export type AppRole = (typeof APP_ROLE_VALUES)[number];
