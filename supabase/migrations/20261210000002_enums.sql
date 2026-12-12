-- RobotID Stage 2, slice 1 — migration 0003 (database_design.md §5.1)
-- Only the enums the first slice needs. Names and values are verbatim from §5.1;
-- the remaining enums arrive with the tables that use them.

-- account
create type account.age_screen_outcome as enum ('passed', 'not_passed');
create type account.user_status        as enum ('active', 'suspended', 'pending_deletion', 'removed_underage');
create type account.dsr_kind           as enum ('export', 'erasure', 'rectification', 'complaint');

-- editorial
create type editorial.staff_role       as enum ('editor', 'senior_editor', 'admin');
create type editorial.staff_capability as enum ('policy_review', 'asset_review', 'creation_approval',
  'learning_design', 'artefact_review');

-- content
create type content.entity_kind        as enum ('robot', 'model', 'organisation', 'programme', 'software');
create type content.evidence_class     as enum ('IV', 'MD', 'RD', 'PR', 'UC');
create type content.confidence_band    as enum ('high', 'medium', 'low');
create type content.claim_rank         as enum ('preferred', 'normal', 'deprecated');
create type content.claim_status       as enum ('proposed', 'in_review', 'approved', 'rejected', 'published', 'superseded');
create type content.capability_status  as enum ('demonstrated', 'claimed', 'target');
create type content.term_type          as enum ('technical', 'marketing', 'official');
create type content.use_context        as enum ('civil', 'commercial', 'public_safety', 'security', 'defence_policy_level');
create type content.trl_band           as enum ('trl_8_9', 'trl_5_7', 'trl_3_4', 'trl_1_2_or_nd');
create type content.observatory_column as enum ('research', 'experimental', 'commercial', 'operational');
create type content.workflow_status    as enum ('proposal', 'creation_approval', 'draft', 'automated_checks',
  'editorial_review', 'policy_review', 'second_approval', 'external_review', 'approved', 'published',
  'due_for_review', 'superseded', 'rejected', 'withdrawn');
create type content.content_kind       as enum ('entity', 'claim', 'autonomy_assessment', 'profile_editorial_section',
  'asset_2d', 'asset_3d', 'asset_licence', 'futures_article', 'speculative_concept', 'concept_perspective',
  'concept_element', 'concept_panel', 'concept_asset', 'case_study', 'case_study_stage', 'learning_path', 'module',
  'lesson', 'quiz', 'question', 'badge', 'special_achievement', 'rubric_criterion', 'signposting_resource');
create type content.review_stage       as enum ('automated_checks', 'creation_approval', 'editorial', 'policy',
  'uplift_test', 'second_approval', 'external', 'asset', 'red_team', 'merge', 'claim');
create type content.review_decision    as enum ('accept', 'edit', 'reject', 'defer', 'changes_requested',
  'pass', 'fail', 'unsure');
create type content.policy_flag        as enum ('sensitive_system_no_3d', 'policy_level_only', 'defence_variant',
  'second_approval_required', 'content_note', 'info_hazard_reviewed', 'fictional_concept', 'ai_generated_media',
  'concept_3d_restricted');
create type content.licence_status     as enum ('incomplete', 'complete', 'under_counsel_review', 'rejected');
create type content.fidelity_label     as enum ('genuine_model', 'derived_from_open_model', 'illustrative_asset');
create type content.check_result       as enum ('pending', 'pass', 'fail');

-- staging
create type staging.source_tier        as enum ('T1', 'T2', 'T3', 'T4', 'T5');
create type staging.fetch_mode         as enum ('full', 'snippet_only', 'blocked', 'binary_unparsed');
create type staging.agent_kind         as enum ('human_editor', 'llm', 'rule_extractor', 'crawler');
create type staging.activity_kind      as enum ('fetch', 'extract', 'resolve', 'score', 'review', 'publish');

-- Types are referenced by function signatures callable by `authenticated`.
grant usage on type content.content_kind, content.review_stage, content.review_decision,
  content.policy_flag, content.workflow_status to authenticated;
