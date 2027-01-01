// GENERATED from architecture/database_design.md §5.1 (Postgres enums). Keep identical to the DB.
// test/db-enums.test.ts re-parses §5.1 and fails on any drift.
import { z } from "zod";

/** Postgres enum `entity_kind`. */
export const ENTITY_KIND_VALUES = ["robot", "model", "organisation", "programme", "software"] as const;
export const EntityKindSchema = z.enum(ENTITY_KIND_VALUES);
export type EntityKind = (typeof ENTITY_KIND_VALUES)[number];

/** Postgres enum `alias_type`. */
export const ALIAS_TYPE_VALUES = ["former_name", "designation", "marketing", "misspelling"] as const;
export const AliasTypeSchema = z.enum(ALIAS_TYPE_VALUES);
export type AliasType = (typeof ALIAS_TYPE_VALUES)[number];

/** Postgres enum `entity_relation_type`. */
export const ENTITY_RELATION_TYPE_VALUES = ["runs_on", "successor_of", "variant_of", "acquired_by", "uses_platform"] as const;
export const EntityRelationTypeSchema = z.enum(ENTITY_RELATION_TYPE_VALUES);
export type EntityRelationType = (typeof ENTITY_RELATION_TYPE_VALUES)[number];

/** Postgres enum `evidence_class`. */
export const EVIDENCE_CLASS_VALUES = ["IV", "MD", "RD", "PR", "UC"] as const;
export const EvidenceClassSchema = z.enum(EVIDENCE_CLASS_VALUES);
export type EvidenceClass = (typeof EVIDENCE_CLASS_VALUES)[number];

/** Postgres enum `confidence_band`. */
export const CONFIDENCE_BAND_VALUES = ["high", "medium", "low"] as const;
export const ConfidenceBandSchema = z.enum(CONFIDENCE_BAND_VALUES);
export type ConfidenceBand = (typeof CONFIDENCE_BAND_VALUES)[number];

/** Postgres enum `claim_rank`. */
export const CLAIM_RANK_VALUES = ["preferred", "normal", "deprecated"] as const;
export const ClaimRankSchema = z.enum(CLAIM_RANK_VALUES);
export type ClaimRank = (typeof CLAIM_RANK_VALUES)[number];

/** Postgres enum `claim_status`. */
export const CLAIM_STATUS_VALUES = ["proposed", "in_review", "approved", "rejected", "published", "superseded"] as const;
export const ClaimStatusSchema = z.enum(CLAIM_STATUS_VALUES);
export type ClaimStatus = (typeof CLAIM_STATUS_VALUES)[number];

/** Postgres enum `capability_status`. */
export const CAPABILITY_STATUS_VALUES = ["demonstrated", "claimed", "target"] as const;
export const CapabilityStatusSchema = z.enum(CAPABILITY_STATUS_VALUES);
export type CapabilityStatus = (typeof CAPABILITY_STATUS_VALUES)[number];

/** Postgres enum `capability_context`. */
export const CAPABILITY_CONTEXT_VALUES = ["lab", "demo", "pilot", "deployment"] as const;
export const CapabilityContextSchema = z.enum(CAPABILITY_CONTEXT_VALUES);
export type CapabilityContext = (typeof CAPABILITY_CONTEXT_VALUES)[number];

/** Postgres enum `term_type`. */
export const TERM_TYPE_VALUES = ["technical", "marketing", "official"] as const;
export const TermTypeSchema = z.enum(TERM_TYPE_VALUES);
export type TermType = (typeof TERM_TYPE_VALUES)[number];

/** Postgres enum `autonomy_mode`. */
export const AUTONOMY_MODE_VALUES = ["not_established", "remote_controlled", "teleoperated", "assisted_autonomy", "task_level_autonomy", "conditional_autonomy", "high_autonomy_defined_domain"] as const;
export const AutonomyModeSchema = z.enum(AUTONOMY_MODE_VALUES);
export type AutonomyMode = (typeof AUTONOMY_MODE_VALUES)[number];

/** Postgres enum `supervision_structure`. */
export const SUPERVISION_STRUCTURE_VALUES = ["teleoperation", "human_in_loop", "human_on_loop", "remote_assistance_on_request", "safety_driver_or_observer", "none_documented"] as const;
export const SupervisionStructureSchema = z.enum(SUPERVISION_STRUCTURE_VALUES);
export type SupervisionStructure = (typeof SUPERVISION_STRUCTURE_VALUES)[number];

/** Postgres enum `autonomy_flag`. */
export const AUTONOMY_FLAG_VALUES = ["teleoperation_reported", "contested", "editorial_inference", "demonstration_only", "withdrawn"] as const;
export const AutonomyFlagSchema = z.enum(AUTONOMY_FLAG_VALUES);
export type AutonomyFlag = (typeof AUTONOMY_FLAG_VALUES)[number];

/** Postgres enum `use_context`. */
export const USE_CONTEXT_VALUES = ["civil", "commercial", "public_safety", "security", "defence_policy_level"] as const;
export const UseContextSchema = z.enum(USE_CONTEXT_VALUES);
export type UseContext = (typeof USE_CONTEXT_VALUES)[number];

/** Postgres enum `source_tier`. */
export const SOURCE_TIER_VALUES = ["T1", "T2", "T3", "T4", "T5"] as const;
export const SourceTierSchema = z.enum(SOURCE_TIER_VALUES);
export type SourceTier = (typeof SOURCE_TIER_VALUES)[number];

/** Postgres enum `fetch_mode`. */
export const FETCH_MODE_VALUES = ["full", "snippet_only", "blocked", "binary_unparsed"] as const;
export const FetchModeSchema = z.enum(FETCH_MODE_VALUES);
export type FetchMode = (typeof FETCH_MODE_VALUES)[number];

/** Postgres enum `agent_kind`. */
export const AGENT_KIND_VALUES = ["human_editor", "llm", "rule_extractor", "crawler"] as const;
export const AgentKindSchema = z.enum(AGENT_KIND_VALUES);
export type AgentKind = (typeof AGENT_KIND_VALUES)[number];

/** Postgres enum `activity_kind`. */
export const ACTIVITY_KIND_VALUES = ["fetch", "extract", "resolve", "score", "review", "publish"] as const;
export const ActivityKindSchema = z.enum(ACTIVITY_KIND_VALUES);
export type ActivityKind = (typeof ACTIVITY_KIND_VALUES)[number];

/** Postgres enum `merge_method`. */
export const MERGE_METHOD_VALUES = ["deterministic", "trigram", "llm_suggested"] as const;
export const MergeMethodSchema = z.enum(MERGE_METHOD_VALUES);
export type MergeMethod = (typeof MERGE_METHOD_VALUES)[number];

/** Postgres enum `editorial_section_type`. */
export const EDITORIAL_SECTION_TYPE_VALUES = ["benefits", "misuse", "governance", "uncertainty"] as const;
export const EditorialSectionTypeSchema = z.enum(EDITORIAL_SECTION_TYPE_VALUES);
export type EditorialSectionType = (typeof EDITORIAL_SECTION_TYPE_VALUES)[number];

/** Postgres enum `capability_edge_type`. */
export const CAPABILITY_EDGE_TYPE_VALUES = ["prerequisite", "related"] as const;
export const CapabilityEdgeTypeSchema = z.enum(CAPABILITY_EDGE_TYPE_VALUES);
export type CapabilityEdgeType = (typeof CAPABILITY_EDGE_TYPE_VALUES)[number];

/** Postgres enum `content_kind`. */
export const CONTENT_KIND_VALUES = ["entity", "claim", "autonomy_assessment", "profile_editorial_section", "asset_2d", "asset_3d", "asset_licence", "futures_article", "speculative_concept", "concept_perspective", "concept_element", "concept_panel", "concept_asset", "case_study", "case_study_stage", "learning_path", "module", "lesson", "quiz", "question", "badge", "special_achievement", "rubric_criterion", "signposting_resource"] as const;
export const ContentKindSchema = z.enum(CONTENT_KIND_VALUES);
export type ContentKind = (typeof CONTENT_KIND_VALUES)[number];

/** Postgres enum `workflow_status`. */
export const WORKFLOW_STATUS_VALUES = ["proposal", "creation_approval", "draft", "automated_checks", "editorial_review", "policy_review", "second_approval", "external_review", "approved", "published", "due_for_review", "superseded", "rejected", "withdrawn"] as const;
export const WorkflowStatusSchema = z.enum(WORKFLOW_STATUS_VALUES);
export type WorkflowStatus = (typeof WORKFLOW_STATUS_VALUES)[number];

/** Postgres enum `review_stage`. */
export const REVIEW_STAGE_VALUES = ["automated_checks", "creation_approval", "editorial", "policy", "uplift_test", "second_approval", "external", "asset", "red_team", "merge", "claim"] as const;
export const ReviewStageSchema = z.enum(REVIEW_STAGE_VALUES);
export type ReviewStage = (typeof REVIEW_STAGE_VALUES)[number];

/** Postgres enum `review_decision`. */
export const REVIEW_DECISION_VALUES = ["accept", "edit", "reject", "defer", "changes_requested", "pass", "fail", "unsure"] as const;
export const ReviewDecisionSchema = z.enum(REVIEW_DECISION_VALUES);
export type ReviewDecision = (typeof REVIEW_DECISION_VALUES)[number];

/** Postgres enum `policy_flag`. */
export const POLICY_FLAG_VALUES = ["sensitive_system_no_3d", "policy_level_only", "defence_variant", "second_approval_required", "content_note", "info_hazard_reviewed", "fictional_concept", "ai_generated_media", "concept_3d_restricted", "external_review_required"] as const;
export const PolicyFlagSchema = z.enum(POLICY_FLAG_VALUES);
export type PolicyFlag = (typeof POLICY_FLAG_VALUES)[number];

/** Postgres enum `licence_status`. */
export const LICENCE_STATUS_VALUES = ["incomplete", "complete", "under_counsel_review", "rejected"] as const;
export const LicenceStatusSchema = z.enum(LICENCE_STATUS_VALUES);
export type LicenceStatus = (typeof LICENCE_STATUS_VALUES)[number];

/** Postgres enum `fidelity_label`. */
export const FIDELITY_LABEL_VALUES = ["genuine_model", "derived_from_open_model", "illustrative_asset"] as const;
export const FidelityLabelSchema = z.enum(FIDELITY_LABEL_VALUES);
export type FidelityLabel = (typeof FIDELITY_LABEL_VALUES)[number];

/** Postgres enum `futures_class`. */
export const FUTURES_CLASS_VALUES = ["projected", "probable", "plausible", "possible", "wildcard"] as const;
export const FuturesClassSchema = z.enum(FUTURES_CLASS_VALUES);
export type FuturesClass = (typeof FUTURES_CLASS_VALUES)[number];

/** Postgres enum `valence`. */
export const VALENCE_VALUES = ["dream", "nightmare", "mixed"] as const;
export const ValenceSchema = z.enum(VALENCE_VALUES);
export type Valence = (typeof VALENCE_VALUES)[number];

/** Postgres enum `trl_band`. */
export const TRL_BAND_VALUES = ["trl_8_9", "trl_5_7", "trl_3_4", "trl_1_2_or_nd"] as const;
export const TrlBandSchema = z.enum(TRL_BAND_VALUES);
export type TrlBand = (typeof TRL_BAND_VALUES)[number];

/** Postgres enum `perspective`. */
export const PERSPECTIVE_VALUES = ["dream", "nightmare", "dual_use"] as const;
export const PerspectiveSchema = z.enum(PERSPECTIVE_VALUES);
export type Perspective = (typeof PERSPECTIVE_VALUES)[number];

/** Postgres enum `concept_development_level`. */
export const CONCEPT_DEVELOPMENT_LEVEL_VALUES = ["brief", "profile", "fully_developed_interactive"] as const;
export const ConceptDevelopmentLevelSchema = z.enum(CONCEPT_DEVELOPMENT_LEVEL_VALUES);
export type ConceptDevelopmentLevel = (typeof CONCEPT_DEVELOPMENT_LEVEL_VALUES)[number];

/** Postgres enum `hazard_sensitivity`. */
export const HAZARD_SENSITIVITY_VALUES = ["standard", "elevated", "high"] as const;
export const HazardSensitivitySchema = z.enum(HAZARD_SENSITIVITY_VALUES);
export type HazardSensitivity = (typeof HAZARD_SENSITIVITY_VALUES)[number];

/** Postgres enum `concept_element_type`. */
export const CONCEPT_ELEMENT_TYPE_VALUES = ["component", "capability_claim", "panel_statement", "scenario_element", "safeguard_feature"] as const;
export const ConceptElementTypeSchema = z.enum(CONCEPT_ELEMENT_TYPE_VALUES);
export type ConceptElementType = (typeof CONCEPT_ELEMENT_TYPE_VALUES)[number];

/** Postgres enum `hotspot_view_mode`. */
export const HOTSPOT_VIEW_MODE_VALUES = ["both", "dream", "nightmare"] as const;
export const HotspotViewModeSchema = z.enum(HOTSPOT_VIEW_MODE_VALUES);
export type HotspotViewMode = (typeof HOTSPOT_VIEW_MODE_VALUES)[number];

/** Postgres enum `safeguard_type`. */
export const SAFEGUARD_TYPE_VALUES = ["engineering", "organisational", "regulatory", "international"] as const;
export const SafeguardTypeSchema = z.enum(SAFEGUARD_TYPE_VALUES);
export type SafeguardType = (typeof SAFEGUARD_TYPE_VALUES)[number];

/** Postgres enum `foundation_relation`. */
export const FOUNDATION_RELATION_VALUES = ["demonstrates", "limits", "governs"] as const;
export const FoundationRelationSchema = z.enum(FOUNDATION_RELATION_VALUES);
export type FoundationRelation = (typeof FOUNDATION_RELATION_VALUES)[number];

/** Postgres enum `imagery_provenance`. */
export const IMAGERY_PROVENANCE_VALUES = ["commissioned", "human_made", "ai_generated", "composite"] as const;
export const ImageryProvenanceSchema = z.enum(IMAGERY_PROVENANCE_VALUES);
export type ImageryProvenance = (typeof IMAGERY_PROVENANCE_VALUES)[number];

/** Postgres enum `ai_involvement`. */
export const AI_INVOLVEMENT_VALUES = ["none", "ai_reference_only", "ai_assisted", "ai_generated"] as const;
export const AiInvolvementSchema = z.enum(AI_INVOLVEMENT_VALUES);
export type AiInvolvement = (typeof AI_INVOLVEMENT_VALUES)[number];

/** Postgres enum `iptc_digital_source_type`. */
export const IPTC_DIGITAL_SOURCE_TYPE_VALUES = ["trainedAlgorithmicMedia", "compositeWithTrainedAlgorithmicMedia", "digitalCapture", "digitalArt", "not_applicable"] as const;
export const IptcDigitalSourceTypeSchema = z.enum(IPTC_DIGITAL_SOURCE_TYPE_VALUES);
export type IptcDigitalSourceType = (typeof IPTC_DIGITAL_SOURCE_TYPE_VALUES)[number];

/** Postgres enum `c2pa_status`. */
export const C2PA_STATUS_VALUES = ["attached_verified", "attached_unverified", "not_feasible", "not_supported_or_not_verified", "pending"] as const;
export const C2paStatusSchema = z.enum(C2PA_STATUS_VALUES);
export type C2paStatus = (typeof C2PA_STATUS_VALUES)[number];

/** Postgres enum `check_result`. */
export const CHECK_RESULT_VALUES = ["pending", "pass", "fail"] as const;
export const CheckResultSchema = z.enum(CHECK_RESULT_VALUES);
export type CheckResult = (typeof CHECK_RESULT_VALUES)[number];

/** Postgres enum `concept_asset_kind`. */
export const CONCEPT_ASSET_KIND_VALUES = ["image_2d", "model_3d", "animation_clip"] as const;
export const ConceptAssetKindSchema = z.enum(CONCEPT_ASSET_KIND_VALUES);
export type ConceptAssetKind = (typeof CONCEPT_ASSET_KIND_VALUES)[number];

/** Postgres enum `animation_type`. */
export const ANIMATION_TYPE_VALUES = ["configuration_change", "illustrative_locomotion", "sensor_field"] as const;
export const AnimationTypeSchema = z.enum(ANIMATION_TYPE_VALUES);
export type AnimationType = (typeof ANIMATION_TYPE_VALUES)[number];

/** Postgres enum `case_template`. */
export const CASE_TEMPLATE_VALUES = ["standard", "dn_seven_stage"] as const;
export const CaseTemplateSchema = z.enum(CASE_TEMPLATE_VALUES);
export type CaseTemplate = (typeof CASE_TEMPLATE_VALUES)[number];

/** Postgres enum `stage_type`. */
export const STAGE_TYPE_VALUES = ["standard_decision", "discover", "foundations", "dream", "nightmare", "safeguards", "governance", "assessment"] as const;
export const StageTypeSchema = z.enum(STAGE_TYPE_VALUES);
export type StageType = (typeof STAGE_TYPE_VALUES)[number];

/** Postgres enum `case_decision_type`. */
export const CASE_DECISION_TYPE_VALUES = ["oversight", "safety", "governance", "procurement", "incident_response", "communication"] as const;
export const CaseDecisionTypeSchema = z.enum(CASE_DECISION_TYPE_VALUES);
export type CaseDecisionType = (typeof CASE_DECISION_TYPE_VALUES)[number];

/** Postgres enum `case_source_basis`. */
export const CASE_SOURCE_BASIS_VALUES = ["fictionalised", "real_incident"] as const;
export const CaseSourceBasisSchema = z.enum(CASE_SOURCE_BASIS_VALUES);
export type CaseSourceBasis = (typeof CASE_SOURCE_BASIS_VALUES)[number];

/** Postgres enum `case_item_kind`. */
export const CASE_ITEM_KIND_VALUES = ["stakeholder", "risk", "benefit", "constraint", "excluded_group", "principle", "mitigation", "safeguard", "actor", "instrument", "evidence", "reason", "tier_sort_element", "foundation_match", "gap", "info_hazard_judgement", "balanced_summary_statement"] as const;
export const CaseItemKindSchema = z.enum(CASE_ITEM_KIND_VALUES);
export type CaseItemKind = (typeof CASE_ITEM_KIND_VALUES)[number];

/** Postgres enum `rubric_cap`. */
export const RUBRIC_CAP_VALUES = ["none", "r7_one_sided", "r7_speculative_as_certain", "r6_fear_only", "r6_benefit_only"] as const;
export const RubricCapSchema = z.enum(RUBRIC_CAP_VALUES);
export type RubricCap = (typeof RUBRIC_CAP_VALUES)[number];

/** Postgres enum `quiz_purpose`. */
export const QUIZ_PURPOSE_VALUES = ["practice", "retrieval_check", "pre_test", "post_test"] as const;
export const QuizPurposeSchema = z.enum(QUIZ_PURPOSE_VALUES);
export type QuizPurpose = (typeof QUIZ_PURPOSE_VALUES)[number];

/** Postgres enum `evidence_source_kind`. */
export const EVIDENCE_SOURCE_KIND_VALUES = ["quiz_answer", "rubric_score", "case_item_score", "contribute_artefact", "recheck"] as const;
export const EvidenceSourceKindSchema = z.enum(EVIDENCE_SOURCE_KIND_VALUES);
export type EvidenceSourceKind = (typeof EVIDENCE_SOURCE_KIND_VALUES)[number];

/** Postgres enum `evidence_status`. */
export const EVIDENCE_STATUS_VALUES = ["provisional", "confirmed", "superseded"] as const;
export const EvidenceStatusSchema = z.enum(EVIDENCE_STATUS_VALUES);
export type EvidenceStatus = (typeof EVIDENCE_STATUS_VALUES)[number];

/** Postgres enum `retrieval_kind`. */
export const RETRIEVAL_KIND_VALUES = ["recheck_7d", "retention_30d"] as const;
export const RetrievalKindSchema = z.enum(RETRIEVAL_KIND_VALUES);
export type RetrievalKind = (typeof RETRIEVAL_KIND_VALUES)[number];

/** Postgres enum `retrieval_status`. */
export const RETRIEVAL_STATUS_VALUES = ["scheduled", "passed", "refresh_suggested", "cancelled"] as const;
export const RetrievalStatusSchema = z.enum(RETRIEVAL_STATUS_VALUES);
export type RetrievalStatus = (typeof RETRIEVAL_STATUS_VALUES)[number];

/** Postgres enum `framework_code`. */
export const FRAMEWORK_CODE_VALUES = ["unesco_2024", "oecd_ec_ailit_2026", "digcomp_3_0", "digital_promise_2024"] as const;
export const FrameworkCodeSchema = z.enum(FRAMEWORK_CODE_VALUES);
export type FrameworkCode = (typeof FRAMEWORK_CODE_VALUES)[number];

/** Postgres enum `staff_role`. */
export const STAFF_ROLE_VALUES = ["editor", "senior_editor", "admin"] as const;
export const StaffRoleSchema = z.enum(STAFF_ROLE_VALUES);
export type StaffRole = (typeof STAFF_ROLE_VALUES)[number];

/** Postgres enum `staff_capability`. */
export const STAFF_CAPABILITY_VALUES = ["policy_review", "asset_review", "creation_approval", "learning_design", "artefact_review", "marketplace_moderation", "evidence_review"] as const;
export const StaffCapabilitySchema = z.enum(STAFF_CAPABILITY_VALUES);
export type StaffCapability = (typeof STAFF_CAPABILITY_VALUES)[number];

/** Postgres enum `company_role`. */
export const COMPANY_ROLE_VALUES = ["contributor", "admin", "owner"] as const;
export const CompanyRoleSchema = z.enum(COMPANY_ROLE_VALUES);
export type CompanyRole = (typeof COMPANY_ROLE_VALUES)[number];

/** Postgres enum `solution_stage`. */
export const SOLUTION_STAGE_VALUES = ["concept", "prototype", "pilot", "commercially_available", "production", "discontinued"] as const;
export const SolutionStageSchema = z.enum(SOLUTION_STAGE_VALUES);
export type SolutionStage = (typeof SOLUTION_STAGE_VALUES)[number];

/** Postgres enum `capability_answer`. */
export const CAPABILITY_ANSWER_VALUES = ["stated", "not_disclosed", "not_applicable"] as const;
export const CapabilityAnswerSchema = z.enum(CAPABILITY_ANSWER_VALUES);
export type CapabilityAnswer = (typeof CAPABILITY_ANSWER_VALUES)[number];

/** Postgres enum `age_screen_outcome`. */
export const AGE_SCREEN_OUTCOME_VALUES = ["passed", "not_passed"] as const;
export const AgeScreenOutcomeSchema = z.enum(AGE_SCREEN_OUTCOME_VALUES);
export type AgeScreenOutcome = (typeof AGE_SCREEN_OUTCOME_VALUES)[number];

/** Postgres enum `user_status`. */
export const USER_STATUS_VALUES = ["active", "suspended", "pending_deletion", "removed_underage"] as const;
export const UserStatusSchema = z.enum(USER_STATUS_VALUES);
export type UserStatus = (typeof USER_STATUS_VALUES)[number];

/** Postgres enum `dsr_kind`. */
export const DSR_KIND_VALUES = [
  "export",
  "erasure",
  "rectification",
  "complaint",
  "access",
  "portability",
  "restriction",
  "objection",
] as const;
export const DsrKindSchema = z.enum(DSR_KIND_VALUES);
export type DsrKind = (typeof DSR_KIND_VALUES)[number];

/** Postgres enum `observatory_column`. */
export const OBSERVATORY_COLUMN_VALUES = ["research", "experimental", "commercial", "operational"] as const;
export const ObservatoryColumnSchema = z.enum(OBSERVATORY_COLUMN_VALUES);
export type ObservatoryColumn = (typeof OBSERVATORY_COLUMN_VALUES)[number];

/** Every §5.1 enum keyed by its Postgres type name. */
export const DB_ENUMS = {
  entity_kind: ENTITY_KIND_VALUES,
  alias_type: ALIAS_TYPE_VALUES,
  entity_relation_type: ENTITY_RELATION_TYPE_VALUES,
  evidence_class: EVIDENCE_CLASS_VALUES,
  confidence_band: CONFIDENCE_BAND_VALUES,
  claim_rank: CLAIM_RANK_VALUES,
  claim_status: CLAIM_STATUS_VALUES,
  capability_status: CAPABILITY_STATUS_VALUES,
  capability_context: CAPABILITY_CONTEXT_VALUES,
  term_type: TERM_TYPE_VALUES,
  autonomy_mode: AUTONOMY_MODE_VALUES,
  supervision_structure: SUPERVISION_STRUCTURE_VALUES,
  autonomy_flag: AUTONOMY_FLAG_VALUES,
  use_context: USE_CONTEXT_VALUES,
  source_tier: SOURCE_TIER_VALUES,
  fetch_mode: FETCH_MODE_VALUES,
  agent_kind: AGENT_KIND_VALUES,
  activity_kind: ACTIVITY_KIND_VALUES,
  merge_method: MERGE_METHOD_VALUES,
  editorial_section_type: EDITORIAL_SECTION_TYPE_VALUES,
  capability_edge_type: CAPABILITY_EDGE_TYPE_VALUES,
  content_kind: CONTENT_KIND_VALUES,
  workflow_status: WORKFLOW_STATUS_VALUES,
  review_stage: REVIEW_STAGE_VALUES,
  review_decision: REVIEW_DECISION_VALUES,
  policy_flag: POLICY_FLAG_VALUES,
  licence_status: LICENCE_STATUS_VALUES,
  fidelity_label: FIDELITY_LABEL_VALUES,
  futures_class: FUTURES_CLASS_VALUES,
  valence: VALENCE_VALUES,
  trl_band: TRL_BAND_VALUES,
  perspective: PERSPECTIVE_VALUES,
  concept_development_level: CONCEPT_DEVELOPMENT_LEVEL_VALUES,
  hazard_sensitivity: HAZARD_SENSITIVITY_VALUES,
  concept_element_type: CONCEPT_ELEMENT_TYPE_VALUES,
  hotspot_view_mode: HOTSPOT_VIEW_MODE_VALUES,
  safeguard_type: SAFEGUARD_TYPE_VALUES,
  foundation_relation: FOUNDATION_RELATION_VALUES,
  imagery_provenance: IMAGERY_PROVENANCE_VALUES,
  ai_involvement: AI_INVOLVEMENT_VALUES,
  iptc_digital_source_type: IPTC_DIGITAL_SOURCE_TYPE_VALUES,
  c2pa_status: C2PA_STATUS_VALUES,
  check_result: CHECK_RESULT_VALUES,
  concept_asset_kind: CONCEPT_ASSET_KIND_VALUES,
  animation_type: ANIMATION_TYPE_VALUES,
  case_template: CASE_TEMPLATE_VALUES,
  stage_type: STAGE_TYPE_VALUES,
  case_decision_type: CASE_DECISION_TYPE_VALUES,
  case_source_basis: CASE_SOURCE_BASIS_VALUES,
  case_item_kind: CASE_ITEM_KIND_VALUES,
  rubric_cap: RUBRIC_CAP_VALUES,
  quiz_purpose: QUIZ_PURPOSE_VALUES,
  evidence_source_kind: EVIDENCE_SOURCE_KIND_VALUES,
  evidence_status: EVIDENCE_STATUS_VALUES,
  retrieval_kind: RETRIEVAL_KIND_VALUES,
  retrieval_status: RETRIEVAL_STATUS_VALUES,
  framework_code: FRAMEWORK_CODE_VALUES,
  staff_role: STAFF_ROLE_VALUES,
  staff_capability: STAFF_CAPABILITY_VALUES,
  company_role: COMPANY_ROLE_VALUES,
  solution_stage: SOLUTION_STAGE_VALUES,
  capability_answer: CAPABILITY_ANSWER_VALUES,
  age_screen_outcome: AGE_SCREEN_OUTCOME_VALUES,
  user_status: USER_STATUS_VALUES,
  dsr_kind: DSR_KIND_VALUES,
  observatory_column: OBSERVATORY_COLUMN_VALUES,
} as const;

export type DbEnumName = keyof typeof DB_ENUMS;
