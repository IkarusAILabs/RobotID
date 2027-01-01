# RobotID: database design

**Date:** 2026-12-10
**Status:** Stage 1 — approved 2026-12-10 (revision 2.5); **revision 2.6 (2026-12-10): under-18 re-verification changes applied (#DL162–#DL165): complaints on `account.data_subject_requests`, one-month erasure due dates, immediate underage deletion, random analytics session ID and analytics opt-out**; retention values and the deletion grace window remain placeholders pending counsel / DPIA (#DL118, #DL123); TRL bands provisional (#DL116)
**Scope:** logical and physical data design for Supabase Postgres. Design document only: the SQL in this file and in Appendix A is **illustrative draft DDL, not a runnable migration**.
**Companion Stage 1 documents:** [architecture_overview.md](architecture_overview.md) · [adr/](adr/) · [user_journeys.md](user_journeys.md) · [screen_map.md](screen_map.md) · [design_system.md](design_system.md) · [product_backlog.md](product_backlog.md) · risk_register.md (internal)

**Authoritative inputs.** implementation_impact_assessment.md (internal) (IIA, "Proposed revised table list" and Revision 2.2 table sketch; authoritative for table names per DL17) · dreams_and_nightmares_extension_spec.md (internal) (DNX) · information_architecture.md (internal) (IA) · competency_and_progression_framework.md (internal) (CPF) · research_engine_design.md (internal) (RED) · revised_product_brief.md (internal) v2.4 (Brief) · decision_log.md (internal) (DL) · under18_requirements.md (internal) (U18) · technical_feasibility.md (internal) (TF) · project_dragonfly_case_study_design.md (internal) (PDC).

**Tagging used in this document.**
- **[IIA]**, **[DNX]**, **[IA]**, **[CPF]**, **[RED]**, **[Brief §n]**, **[DLnn]**: the requirement comes from that input.
- **[DB-Proposal]**: a design choice made here to implement an input requirement. It does not create a product rule.
- **[GAP]**: the inputs do not specify something the schema needs. A placeholder is proposed and listed in "Decisions requiring approval".
- **[INCONSISTENCY]**: the inputs disagree. The resolution used here is stated, and the item is listed in §19.

---

## 1. What the database must guarantee

The product's hard rules become database invariants, so they cannot depend on editorial memory or on application code alone:

| # | Invariant | Input | Where enforced |
|---|---|---|---|
| I1 | Nothing publishes without a human approval event; sensitive content also needs a second, independent approver | Brief §11.1–11.2; DL27; DNX §10 | `editorial.publish_entity()` is the only path to `status = 'published'`; status-guard trigger |
| I2 | Every public claim has ≥ 1 reference with a verified verbatim span, an evidence class, a confidence band and a last-verified date | Brief §15; RED | CHECK + constraint trigger on `content.claims`; publish checks |
| I3 | No numeric threat, danger or ranking score is stored anywhere | Brief §7, §14, §15; IIA | Schema review rule + pgTAP test that scans the catalogue for forbidden column names (§17) |
| I4 | An entity flagged `sensitive_system_no_3d` can never be linked to a 3D asset | Brief §12–13; IA | Triggers on `content.assets_3d` and `content.content_policy_flags` |
| I5 | A non-fictional concept element cannot publish without a claim or verified source span; a hypothetical extrapolation must name what it extrapolates from | DNX §4; DL77 | CHECK on `content.concept_elements` (published rows) + publish checks |
| I6 | Fiction stays in its own lane: concepts are not entities, concept assets never attach to real-robot profiles | DL75; DL79 | Separate tables with no FK path from `concept_assets` to `entities` |
| I7 | Learner scores, evidence, badges, achievements, unlocks and ranks are written only by server functions | CPF scoring rule 1; IIA | RLS denies all client writes; SECURITY DEFINER functions only |
| I8 | No user-to-user surface: no learner row is ever readable by another learner | DL09; U18 B7 | RLS `user_id = auth.uid()` on every learner table; no public profile columns |
| I9 | The Research Engine writes only to staging | Conventions; Brief §11.1 | Dedicated `research_service` DB role with grants only on `staging` |
| I10 | Published history is immutable and restorable | RED stage 10; IA | Append-only `profile_versions`, `publication_events`, `change_events` |
| I11 | Age screen precedes any account, and stores the outcome, not the date of birth | IIA #1; U18 B5; DL08 | `account.record_age_screen()` + trigger on `auth.users` insert |
| I12 | Special achievements unlock no lens and never count toward ranks | DL82; CPF | Structural: `special_achievements` has no lens or rank columns; `compute_progression()` ignores them |

---

## 2. Design principles

1. **Postgres on Supabase (Pro).** Supabase Auth owns `auth.users`; RobotID's own user rows live in `account.users`, keyed by the same UUID [TF; Brief §14]. Free tier is ruled out by its inactivity pause [TF].
2. **RLS on every table, in every schema, with no exceptions.** `ALTER TABLE … ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on all tables, including lookups and staging. Lookups get an explicit read policy, never "RLS off". A pgTAP test fails the build if any table in a RobotID schema lacks RLS (§17).
3. **UUID primary keys.** `id uuid primary key default gen_random_uuid()` everywhere, except `account.users.id` (= `auth.users.id`) and natural-key lookup tables, which use a short `code text` primary key (for example `maturity_labels.code = 'existing'`). [DB-Proposal] Natural codes make seed data, CHECKs and fixtures readable; they never change once seeded.
4. **Audit columns.** Every mutable table has `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`, `created_by uuid null references account.users(id)`, `updated_by uuid null references account.users(id)`. `updated_at`/`updated_by` are set by the shared trigger `util.set_audit_columns()` from `now()` and `auth.uid()` (null for service roles, in which case `util.actor_id()` falls back to the `app.actor_id` setting the calling function sets). Append-only tables carry only `created_at` and `created_by`. Below, **"+ audit"** in a table spec means these four columns.
5. **Soft delete where history matters; hard delete where the law requires it.**
   - Editorial content is never hard-deleted once it has been published: it moves to `status = 'withdrawn'` and gets `archived_at`. Drafts that were never published may be hard-deleted by their author or an admin.
   - Learner data is **hard-deleted** on account deletion (UK GDPR erasure), with no soft-delete tombstone holding personal data (§12).
   - Staging rows are retained as evidence (snapshots) or purged on schedule (leads, rejected proposals) (§12).
6. **Versioning by immutable snapshots, not in-place history.** Publishing writes an immutable `editorial.profile_versions` row (content snapshot + exact claim IDs and ranks) and an `editorial.publication_events` row [RED; IIA #11]. Row-level changes to content tables are recorded append-only in `editorial.change_events` by trigger. Claims keep `valid_from`/`valid_to` and `rank` rather than being overwritten [RED, Wikidata practice].
7. **Enums vs lookup tables** [DB-Proposal]:
   - **Postgres enums** for closed vocabularies that the code branches on and that change only by migration (evidence class, claim status, workflow status, stage type, perspective, futures class, valence, imagery provenance…). The full register is in §5.
   - **Lookup tables** where the vocabulary carries attributes, mapping rules, weights or display text that editors or seed data own: `maturity_labels`, `deployment_statuses` (with maturity mapping), `classification_tiers` (with maturity and TRL mapping), `robot_categories`, `competencies` (weights), `competency_levels`, `challenge_dimensions` (roll-up), `achievement_types`, `progression_levels`, `learning_lenses`. IIA names several of these as lookup tables explicitly.
8. **Naming conventions.**
   - snake_case; tables plural (`claims`), columns singular; FK columns `<singular>_id`; timestamps `*_at`; dates `*_on`; booleans `is_*`/`has_*`; JSON columns `*_json` (jsonb).
   - Constraint names: `pk_<table>`, `fk_<table>__<column>`, `uq_<table>__<cols>`, `ck_<table>__<rule>`, `ix_<table>__<cols>`, triggers `tg_<table>__<purpose>`.
   - Functions: `verb_noun` (`publish_entity`, `submit_quiz_attempt`); schema-qualified always; helpers in schema `util`.
   - Authoritative table names from IIA are used verbatim (DL17). Where this design adds a table that IIA does not list, it is marked **[DB-Proposal]** or **[GAP]** in §7.
9. **Server-side scoring only.** The client submits raw responses; scores are computed by the deterministic `packages/scoring` rules and written through SECURITY DEFINER functions (§10) [CPF rules 1–2; DL29].
10. **No secrets or answer keys in exposed objects.** Correct options, acceptable sets and scoring keys live in columns that no `public` view projects and that RLS denies to learners.
11. **Minimal personal data.** No date of birth, no avatar, no bio, no public username, no third-party analytics identifiers [IIA #1–2; U18 B11; DL08–DL09]. Email lives only in `auth.users`.
12. **Design for the 2D-first, fiction-labelled product.** Structural choices (separate concept tables, no 3D column on case studies, no lens column on special achievements) make prohibited states unrepresentable rather than merely checked.

---

## 3. Schemas and why

| Schema | Holds | Who writes | Exposed to the Data API? | Justification |
|---|---|---|---|---|
| `public` | **Views and RPC wrappers only.** Published read views (`public.robots`, `public.evidence_profiles`, …), learner "my_*" views, and thin RPC wrappers that call the definer functions in other schemas | Nobody (no tables) | Yes: `anon`, `authenticated` | Supabase exposes `public` by default. Keeping it table-free means nothing unpublished is reachable by default, and every public column is an explicit projection |
| `content` | Catalogue, evidence, evidence-profile attributes, connections, content policy, assets and licences, D&N futures and concepts, case studies and rubrics, Academy content (paths, quizzes, items), competency model, badge and achievement definitions, lookups | Staff via Studio (RLS) and definer functions | Yes, to `authenticated` only (RLS restricts to staff) | One home for everything that is *published*. Separating it from learner data makes "public content" and "personal data" different security domains |
| `learning` | Learner-generated data: attempts, answers, responses, rubric scores, competency evidence, progress, retrieval schedule, ranks, badges, achievements, unlocks, saved items, private notes, Contribute artefacts | Learners write raw responses **only through functions**; scores only through definer functions | Yes, to `authenticated` (RLS: own rows, read-only) | Personal data: export, erasure and retention apply schema-wide, which makes `export_my_data`/`delete_my_account` auditable |
| `account` | `users`, `user_profiles` (settings), `age_screen_records`, `data_subject_requests`, `consent_records` | Learner (own settings), definer functions | Yes, to `authenticated` (own rows) | Identity and LTBA evidence separated from learning data so staff accounts and learner accounts share one identity model [DB-Proposal; the brief's example list did not include this schema — see §20 D2] |
| `editorial` | `staff_roles`, `reviews`, `profile_versions`, `publication_events`, `change_events`, `corrections`, `error_reports`, `policy_parameters` | Staff via definer functions; triggers | Yes, to `authenticated` (staff only via RLS) | The approval gate, publication history and audit trail. Kept apart so that their write paths can be audited and frozen |
| `staging` | Research Engine outputs: `agents`, `activities`, `discovery_leads`, `gap_records`, `sources`, `source_snapshots`, `entity_mentions`, `merge_candidates`, `claim_proposals`, `claim_proposal_references` | `research_service` role; editors (manual research, merge decisions) | Yes, to `authenticated` (staff only); `research_service` connects directly | Enforces "Research Engine writes only to draft/staging tables; never publishes" at the grant level [Conventions; Brief §11.1] |
| `ops` | `observatory_snapshots`, `job_runs`, `child_use_signals`, `underage_account_removals`, `analytics_events`, `rate_limits` | Cron jobs and definer functions | No (read via `public.observatory_*` views and Studio RPCs) | Operational and aggregate data with its own retention rules |
| `marketplace` | What suppliers and buyers write (`companies`, `company_members`, `company_invites`; `solutions` with `solution_terms`, `solution_capabilities`, `solution_specifications` and `solution_media`), the locked copies that are checked and published (`solution_versions`), checks that a company exists (`company_checks`), why one was suspended (`company_suspensions`), reports (`content_reports`), objections to our decisions (`objections`), standards and laws to choose from (`frameworks`), what companies state about them and about cybersecurity (`claims`), documents for that (`evidence_documents`, `claim_evidence`) and what reviewers found (`evidence_reviews`), price and delivery (`commercial_offers`), output (`production_declarations`) and how open the design is (`solution_openness`), who opened the preview and for whom (`preview_decisions`), the words listings are sorted by (`taxonomy_terms`), and its log (`audit_events`). Closed while `marketplace_mode` is `off` ([ADR-018](adr/ADR-018-marketplace-scope-and-switch.md), [ADR-019](adr/ADR-019-marketplace-schema-and-company-roles.md)) | Definer functions only | No | Suppliers own their records and staff cannot edit them, so they stay out of `content`; personal data, so whole rows never enter `editorial.change_events` |
| `util` | Helper functions only (`set_audit_columns`, `actor_id`, `has_staff_role`, `is_active_learner`, `record_change_event`, `slugify`) | Migrations | No | Keeps helpers out of the API surface |

**Exposure model [DB-Proposal; §20 D3].** `anon` gets `USAGE` on `public` only. `authenticated` gets `USAGE` on `public`, `content`, `learning`, `account`, `editorial`, `staging`, with RLS deciding row access (learners see only their own rows in `learning`/`account` and nothing in `content`/`editorial`/`staging` base tables, because public reading goes through views). Supabase's `service_role` key is **not** used by the web app or the Research Engine, because it bypasses RLS; it is reserved for migrations and break-glass admin.

**Published views run as a dedicated owner.** `public` views are owned by the NOLOGIN role `pub_view_owner`, created with `security_invoker = false`, and every base table has a `FOR SELECT TO pub_view_owner` policy restricted to published rows. A view that forgot its `status = 'published'` filter would still return only published rows (defence in depth). This triggers Supabase's "security definer view" linter warning by design; the warning is documented and suppressed per view in migrations.

---

## 4. Roles and how they map to Postgres

| Conventions role | Postgres / Supabase identity | How the database recognises it |
|---|---|---|
| `anon` | Supabase `anon` role (no JWT subject) | `auth.role() = 'anon'`. Reads only `public` views |
| `learner` | Supabase `authenticated`, including anonymous sign-in sessions (`is_anonymous = true`) [TF; U18 B11] | `util.is_active_learner()`: a row in `account.users` with `status = 'active'` and a linked passed age screen |
| `editor` | `authenticated` + active `editorial.staff_roles` row with `role = 'editor'` | `util.has_staff_role('editor')` (true also for `senior_editor`, `admin`) |
| `senior_editor` | as above, `role = 'senior_editor'` (second approver) | `util.has_staff_role('senior_editor')` (true also for `admin`) |
| `admin` | as above, `role = 'admin'` | `util.has_staff_role('admin')` |
| `research_service` | Dedicated Postgres LOGIN role `research_service`: **not** `service_role`, `NOBYPASSRLS`, connection-limited, used only by `packages/research-engine` | `current_user = 'research_service'`; policies `TO research_service` exist only on `staging` tables |
| (internal) `scoring_service` | NOLOGIN role granted to the Edge Function's DB user; can `EXECUTE` only `learning.apply_score_result()` and the progression functions | §10 [DB-Proposal; §20 D7] |
| (internal) `pub_view_owner` | NOLOGIN owner of `public` views | Policies `FOR SELECT TO pub_view_owner` on published rows |
| (internal) `ops_job` | NOLOGIN role used by pg_cron jobs | Grants on `ops` and on named maintenance functions |
| (CI only) migration owner | The project's Postgres owner role (`postgres`), used only by the CI migration job in a protected environment; never held by a runtime | Owns schemas and runs DDL. [Stage 1 reconciliation] This is what [architecture_overview.md](architecture_overview.md) earlier called `migration_owner`; its `scoring_writer` is `scoring_service` here, and its `account_admin` is replaced by the `account` definer functions (`export_my_data`, `delete_my_account`) plus the `ops.purge_auth_users()` job (ADR-016) |

**Staff review capabilities [INCONSISTENCY → §19 X6].** Conventions define three staff roles (editor, senior_editor, admin). IA's Studio lists six (researcher, editor, reviewer, second approver, learning designer, admin), and DNX §10 names gate owners (editorial lead for creation approval, policy reviewer, asset reviewer). Resolution: `staff_roles.role` uses the three conventions roles; an additional `capabilities staff_capability[]` column carries `policy_review`, `asset_review`, `creation_approval` (editorial lead), `learning_design`, `artefact_review`. The publish function checks the capability each gate needs. [Stage 1 reconciliation — proposed] Name mapping used across Stage 1 docs: the editorial-lead designation (`is_editorial_lead` in [screen_map.md](screen_map.md)) **is** capability `creation_approval`; "policy reviewer" **is** capability `policy_review`. Capabilities may be held by `editor` or `senior_editor`. The second approver must hold the `senior_editor` role exactly (the `admin` role alone does not confer approval rights, matching [screen_map.md](screen_map.md) §5.1 and architecture_overview §8.3) and be neither the author nor the first (editorial) approver; there is **no override** when only one eligible senior editor exists. External reviewers are not users: their sign-off is a `reviews` row recorded by staff with `reviewer_kind = 'external'`.

---

## 5. Enum and lookup register

### 5.1 Postgres enums (closed vocabularies)

| Enum | Values | Source |
|---|---|---|
| `entity_kind` | `robot`, `model`, `organisation`, `programme`, `software` | IIA #3 (RED also lists `capability`, which IIA moves to `capability_nodes`) |
| `alias_type` | `former_name`, `designation`, `marketing`, `misspelling` | RED |
| `entity_relation_type` | `runs_on`, `successor_of`, `variant_of`, `acquired_by`, `uses_platform` | IIA #13; RED (RED's `category` relation is replaced by `entity_categories`) |
| `evidence_class` | `IV`, `MD`, `RD`, `PR`, `UC` | Brief A2; RED |
| `confidence_band` | `high`, `medium`, `low` | RED (High ≥ 0.75, Medium 0.50–0.74, Low < 0.50) |
| `claim_rank` | `preferred`, `normal`, `deprecated` | RED |
| `claim_status` | `proposed`, `in_review`, `approved`, `rejected`, `published`, `superseded` | RED |
| `capability_status` | `demonstrated`, `claimed`, `target` | IIA #6; IA |
| `capability_context` | `lab`, `demo`, `pilot`, `deployment` | IA (Brief A5 adds `piloted`/`deployed`/`independently_verified` as display wording; mapped in the view) |
| `term_type` | `technical`, `marketing`, `official` | RED rule 3 (`marketing` from RED; others [DB-Proposal]) |
| `autonomy_mode` | `not_established`, `remote_controlled`, `teleoperated`, `assisted_autonomy`, `task_level_autonomy`, `conditional_autonomy`, `high_autonomy_defined_domain` | Brief A1; IA |
| `supervision_structure` | `teleoperation`, `human_in_loop`, `human_on_loop`, `remote_assistance_on_request`, `safety_driver_or_observer`, `none_documented` | RED rule 6; Brief A4 |
| `autonomy_flag` | `teleoperation_reported`, `contested`, `editorial_inference`, `demonstration_only`, `withdrawn` | IA vocabulary |
| `use_context` | `civil`, `commercial`, `public_safety`, `security`, `defence_policy_level` | IA ([Proposal] there) |
| `source_tier` | `T1`, `T2`, `T3`, `T4`, `T5` | RED |
| `fetch_mode` | `full`, `snippet_only`, `blocked`, `binary_unparsed` | RED |
| `agent_kind` | `human_editor`, `llm`, `rule_extractor`, `crawler` | RED |
| `activity_kind` | `fetch`, `extract`, `resolve`, `score`, `review`, `publish` | RED |
| `merge_method` | `deterministic`, `trigram`, `llm_suggested` | RED |
| `editorial_section_type` | `benefits`, `misuse`, `governance`, `uncertainty` | IIA; IA |
| `capability_edge_type` | `prerequisite`, `related` | IA ER |
| `content_kind` | `entity`, `claim`, `autonomy_assessment`, `profile_editorial_section`, `asset_2d`, `asset_3d`, `asset_licence`, `futures_article`, `speculative_concept`, `concept_perspective`, `concept_element`, `concept_panel`, `concept_asset`, `case_study`, `case_study_stage`, `learning_path`, `module`, `lesson`, `quiz`, `question`, `badge`, `special_achievement`, `rubric_criterion`, `signposting_resource` | [DB-Proposal] polymorphic target for reviews, flags, versions |
| `workflow_status` | `proposal`, `creation_approval`, `draft`, `automated_checks`, `editorial_review`, `policy_review`, `second_approval`, `external_review`, `approved`, `published`, `due_for_review`, `superseded`, `rejected`, `withdrawn` | IA review workflow + DNX §10 state machine ("Corrected" is an event in `corrections`, not a status) |
| `review_stage` | `automated_checks`, `creation_approval`, `editorial`, `policy`, `uplift_test`, `second_approval`, `external`, `asset`, `red_team`, `merge`, `claim` | IA; DNX §10 gates; PDC §11 |
| `review_decision` | `accept`, `edit`, `reject`, `defer`, `changes_requested`, `pass`, `fail`, `unsure` | RED (`accept/edit/reject/defer`); DNX uplift ("unsure" escalates) |
| `policy_flag` | `sensitive_system_no_3d`, `policy_level_only`, `defence_variant`, `second_approval_required`, `content_note`, `info_hazard_reviewed`, `fictional_concept`, `ai_generated_media`, `concept_3d_restricted`, `external_review_required` | IIA; DNX §3.1 (`concept_3d_restricted`, Rev 2.3); STU-14 (`external_review_required`) |
| `licence_status` | `incomplete`, `complete`, `under_counsel_review`, `rejected` | [DB-Proposal] from IIA #12 field list |
| `fidelity_label` | `genuine_model`, `derived_from_open_model`, `illustrative_asset` | Brief §12; IA |
| `futures_class` | `projected`, `probable`, `plausible`, `possible`, `wildcard` | Brief §9 |
| `valence` | `dream`, `nightmare`, `mixed` | Brief §9 |
| `trl_band` | `trl_8_9`, `trl_5_7`, `trl_3_4`, `trl_1_2_or_nd` | IA taxonomy; DNF |
| `perspective` | `dream`, `nightmare`, `dual_use` | DNX §3.2 |
| `concept_development_level` | `brief`, `profile`, `fully_developed_interactive` | DNX §3.1 |
| `hazard_sensitivity` | `standard`, `elevated`, `high` | DNX §3.1 ([Proposal] there, adopted by DL63) |
| `concept_element_type` | `component`, `capability_claim`, `panel_statement`, `scenario_element`, `safeguard_feature` | DNX §3.2 (`safeguard_feature` [DB-Proposal] for fictional safeguard design proposals, DNX §6.4) |
| `hotspot_view_mode` | `both`, `dream`, `nightmare` | DNX §3.2 |
| `safeguard_type` | `engineering`, `organisational`, `regulatory`, `international` | DNX §3.2; Brief/IA mitigations box |
| `foundation_relation` | `demonstrates`, `limits`, `governs` | DNX §3.2 |
| `imagery_provenance` | `commissioned`, `human_made`, `ai_generated`, `composite` | IIA; IA; DL79 |
| `ai_involvement` | `none`, `ai_reference_only`, `ai_assisted`, `ai_generated` | DNX §7.4 |
| `iptc_digital_source_type` | `trainedAlgorithmicMedia`, `compositeWithTrainedAlgorithmicMedia`, `digitalCapture`, `digitalArt`, `not_applicable` | DNX I3 (first two); others [DB-Proposal] |
| `c2pa_status` | `attached_verified`, `attached_unverified`, `not_feasible`, `not_supported_or_not_verified`, `pending` | DNX §7.4 |
| `check_result` | `pending`, `pass`, `fail` | [DB-Proposal] for weapon-component, resemblance, likeness and policy checks |
| `concept_asset_kind` | `image_2d`, `model_3d`, `animation_clip` | IIA ("images, 3D models and animation clips") |
| `animation_type` | `configuration_change`, `illustrative_locomotion`, `sensor_field` | DNX §3.2; DL78 |
| `case_template` | `standard`, `dn_seven_stage` | DNX §8.1; IIA corrected to the same value (§19 X1) |
| `stage_type` | `standard_decision`, `discover`, `foundations`, `dream`, `nightmare`, `safeguards`, `governance`, `assessment` | DNX §8.2; IA vocabulary; DL81 |
| `case_decision_type` | `oversight`, `safety`, `governance`, `procurement`, `incident_response`, `communication` | IA |
| `case_source_basis` | `fictionalised`, `real_incident` | IA |
| `case_item_kind` | `stakeholder`, `risk`, `benefit`, `constraint`, `excluded_group`, `principle`, `mitigation`, `safeguard`, `actor`, `instrument`, `evidence`, `reason`, `tier_sort_element`, `foundation_match`, `gap`, `info_hazard_judgement`, `balanced_summary_statement` | DNX §8.2; CPF rule 5 |
| `rubric_cap` | `none`, `r7_one_sided`, `r7_speculative_as_certain`, `r6_fear_only`, `r6_benefit_only` | DNX §8.4 |
| `quiz_purpose` | `practice`, `retrieval_check`, `pre_test`, `post_test` | IIA #14 |
| `evidence_source_kind` | `quiz_answer`, `rubric_score`, `case_item_score`, `contribute_artefact`, `recheck` | [DB-Proposal] from CPF |
| `evidence_status` | `provisional`, `confirmed`, `superseded` | CPF mastery gating (re-check before award) |
| `retrieval_kind` | `recheck_7d`, `retention_30d` | CPF ("≥ 7 days"; optional 30-day) |
| `retrieval_status` | `scheduled`, `passed`, `refresh_suggested`, `cancelled` | CPF rule 7 (no downgrade, refresh suggestion) |
| `framework_code` | `unesco_2024`, `oecd_ec_ailit_2026`, `digcomp_3_0`, `digital_promise_2024` | CPF |
| `staff_role` | `editor`, `senior_editor`, `admin` | Conventions |
| `staff_capability` | `policy_review`, `asset_review`, `creation_approval`, `learning_design`, `artefact_review`, `marketplace_moderation`, `evidence_review` | IA Studio; DNX §10 (§19 X6); ADR-019 |
| `company_role` | `contributor`, `admin`, `owner` | ADR-019 |
| `solution_stage` | `concept`, `prototype`, `pilot`, `commercially_available`, `production`, `discontinued` | ADR-021 |
| `capability_answer` | `stated`, `not_disclosed`, `not_applicable` | ADR-021 |
| `age_screen_outcome` | `passed`, `not_passed` | IIA #1; U18 B5 |
| `user_status` | `active`, `suspended`, `pending_deletion`, `removed_underage` | U18 B6 |
| `dsr_kind` | `export`, `erasure`, `rectification`, `complaint`, `access`, `portability`, `restriction`, `objection` | UK GDPR; U18 B10 |
| `observatory_column` | `research`, `experimental`, `commercial`, `operational` | IA Observatory |

### 5.2 Lookup tables (seeded; attributes owned by data)

`content.maturity_labels`, `content.deployment_statuses`, `content.classification_tiers`, `content.robot_categories`, `content.competencies`, `content.competency_levels`, `content.challenge_dimensions`, `content.achievement_types`, `content.progression_levels`, `content.learning_lenses`. Specifications in §7.2; seed values in §15.

---

## 6. Entity-relationship diagrams by domain

Schema prefixes are omitted inside the diagrams (Mermaid does not accept dots); the schema of each table is given in §7. Audit columns are omitted.

### 6.1 Identity and catalogue

```mermaid
erDiagram
  entities ||--o{ entity_aliases : "known as"
  entities ||--o{ entity_relations : "from"
  entities ||--o{ entity_relations : "to"
  entity_relations }o--|| claims : "evidenced by"
  entities ||--o{ entity_categories : "in"
  robot_categories ||--o{ entity_categories : "groups"
  entity_categories }o--o| claims : "evidenced by"
  entities }o--|| maturity_labels : "labelled"
  entities }o--o| deployment_statuses : "status"
  deployment_statuses }o--|| maturity_labels : "maps to"
  entities }o--o| entities : "manufacturer_id"
  entity_mentions }o--o| entities : "resolves to"
  entity_mentions }o--|| source_snapshots : "found in"
  merge_candidates }o--|| entities : "a"
  merge_candidates }o--|| entities : "b"
  entities {
    uuid id PK
    entity_kind kind
    text canonical_name
    text slug UK
    uuid manufacturer_id FK
    text model
    text generation
    text variant
    text deployment_status_code FK
    text maturity_label_code FK
    text maturity_label_derived_code FK
    text maturity_override_rationale
    text wikidata_qid
    workflow_status status
    timestamptz last_verified_at
  }
```

### 6.2 Evidence and provenance

```mermaid
erDiagram
  sources ||--o{ source_snapshots : "fetched as"
  activities ||--o{ source_snapshots : "generated"
  agents ||--o{ activities : "performed"
  discovery_leads }o--o| sources : "becomes"
  discovery_leads }o--o| gap_records : "budget gap"
  source_snapshots ||--o{ claim_proposal_references : "quoted by"
  claim_proposals ||--|{ claim_proposal_references : "supported by"
  claim_proposals }o--o| claims : "promoted to"
  claims }o--|| entities : "about"
  claims ||--|{ claim_references : "supported by"
  claim_references }o--|| source_snapshots : "quotes"
  claims }o--o| activities : "generated by"
  claims }o--o| agents : "attributed to"
  claims ||--o{ conflict_set_members : "member"
  conflict_sets ||--|{ conflict_set_members : "contains"
  source_snapshots ||--o{ change_events : "hash changed"
  profile_versions ||--o{ publication_events : "published by"
  claims {
    uuid id PK
    uuid entity_id FK
    text property
    jsonb value_json
    text unit
    text value_raw_text
    jsonb qualifiers_json
    claim_rank rank
    text deprecation_reason
    evidence_class evidence_class
    numeric confidence
    confidence_band confidence_band "generated"
    capability_status capability_status
    term_type term_type
    text maturity_label_code FK
    bool inference
    text inference_rationale
    date valid_from
    date valid_to
    claim_status status
    timestamptz last_verified_at
  }
  claim_references {
    uuid id PK
    uuid claim_id FK
    uuid snapshot_id FK
    text quote_verbatim
    int quote_char_start
    int quote_char_end
    bool quote_verified
    text locator
  }
```

### 6.3 Evidence-profile attributes

```mermaid
erDiagram
  entities ||--o{ autonomy_assessments : "per mode and context"
  autonomy_assessments ||--o{ autonomy_assessment_claims : "evidenced by"
  autonomy_assessment_claims }o--|| claims : "cites"
  entities ||--o{ profile_editorial_sections : "benefits / misuse / governance / uncertainty"
  profile_editorial_sections ||--o{ editorial_section_claims : "cites"
  editorial_section_claims }o--|| claims : "cites"
  maturity_labels ||--o{ claims : "labels"
  deployment_statuses ||--o{ entities : "status"
  autonomy_assessments {
    uuid id PK
    uuid entity_id FK
    autonomy_mode mode
    use_context deployment_context
    text odd_qualifier
    supervision_structure supervision_structure
    text human_role_statement
    bool teleoperation_disclosed
    autonomy_flag_array flags
    bool inference
    text inference_rationale
    uuid inference_reviewer_id FK
    text sae_level_as_stated
    timestamptz last_verified_at
  }
```

### 6.4 Connections

```mermaid
erDiagram
  capability_nodes ||--o{ capability_edges : "from"
  capability_nodes ||--o{ capability_edges : "to"
  entities ||--o{ robot_capabilities : "demonstrates or claims"
  robot_capabilities }o--|| capability_nodes : "of"
  robot_capabilities ||--|{ robot_capability_claims : "evidenced by"
  robot_capability_claims }o--|| claims : "cites"
  entity_relations }o--|| entities : "runs_on / uses_platform"
```

### 6.5 Content policy, assets and licences

```mermaid
erDiagram
  content_policy_flags }o--|| entities : "target (polymorphic)"
  asset_licences ||--o{ assets_3d : "licenses"
  asset_licences ||--o{ assets_2d : "licenses"
  asset_licences ||--o{ concept_assets : "commission or generator terms"
  entities ||--o{ assets_3d : "shown by (blocked if sensitive_system_no_3d)"
  entities ||--o{ assets_2d : "shown by"
  assets_3d }o--|{ assets_2d : "2D fallback"
  corrections }o--|| publication_events : "corrects"
  error_reports }o--o| corrections : "leads to"
  asset_licences {
    uuid id PK
    text source_repo
    text pinned_version
    text spdx_id
    text licence_file_sha256
    text attribution
    text notice_text
    text statement_of_changes
    jsonb modifications_log
    text trademark_notes
    bool logo_removed
    uuid reviewer_id FK
    date reviewed_on
    text commission_contract_ref
    text generator_terms_ref
    licence_status status
  }
```

### 6.6 Dreams & Nightmares: futures articles and speculative concepts

```mermaid
erDiagram
  futures_articles ||--|{ futures_labels : "carries"
  futures_articles ||--o{ futures_signals : "signals today"
  futures_articles ||--o{ futures_mitigations : "mitigations"
  futures_signals }o--o| claims : "cites"
  futures_signals }o--o| entities : "links"
  speculative_concepts ||--|{ concept_perspectives : "dream / nightmare / dual_use"
  speculative_concepts ||--|{ concept_elements : "has"
  speculative_concepts ||--o{ concept_panels : "science panels"
  speculative_concepts ||--o{ concept_assets : "shown by"
  speculative_concepts ||--o{ futures_signals : "technology foundations"
  concept_perspectives ||--|| futures_labels : "futures class (dated)"
  concept_perspectives ||--o{ futures_mitigations : "human safeguards"
  concept_elements }o--|| classification_tiers : "tiered"
  concept_elements }o--o| claims : "cites (non-fictional)"
  concept_elements }o--o| source_snapshots : "verbatim span"
  concept_elements ||--o{ concept_element_extrapolations : "HE projected from"
  concept_element_extrapolations }o--|| concept_elements : "RDC or ED basis"
  concept_elements }o--o| concept_perspectives : "belongs to"
  concept_panels }o--o{ concept_elements : "sentences cite"
  concept_assets }o--|| asset_licences : "licensed"
  speculative_concepts ||--o{ case_studies : "D&N challenge"
  speculative_concepts {
    uuid id PK
    text slug UK
    text code_name
    text tagline
    text premise
    text_array exploration_topics
    concept_development_level development_level
    hazard_sensitivity hazard_sensitivity
    uuid creation_approval_review_id FK
    uuid primary_concept_asset_3d_id FK
    uuid hero_concept_asset_2d_id FK
    workflow_status status
  }
  concept_elements {
    uuid id PK
    uuid concept_id FK
    concept_element_type element_type
    text body
    text tier_code FK
    text derived_maturity_label_code "generated"
    trl_band trl_band
    perspective perspective
    uuid claim_id FK
    uuid source_snapshot_id FK
    text quote_verbatim
    text hotspot_node
    hotspot_view_mode hotspot_view_mode
    uuid uplift_review_id FK
  }
  concept_assets {
    uuid id PK
    uuid concept_id FK
    concept_asset_kind asset_kind
    imagery_provenance imagery_provenance
    bool ai_generated "generated"
    text generator_tool
    date generated_on
    iptc_digital_source_type iptc_digital_source_type
    c2pa_status c2pa_status
    text c2pa_manifest_sha256
    text visible_label_text
    jsonb human_contribution_log
    check_result weapon_component_check
    check_result real_military_resemblance_check
    check_result real_person_venue_check
  }
```

### 6.7 Case studies, D&N challenge template and rubrics

```mermaid
erDiagram
  case_studies ||--|{ case_study_stages : "has"
  case_studies }o--o| speculative_concepts : "challenge for"
  case_studies }o--o| case_studies : "skip-route alternative"
  case_studies ||--o{ case_study_entities : "involves"
  case_study_entities }o--|| entities : "real system"
  case_study_stages ||--o{ case_study_options : "offers"
  case_study_options }o--o| case_study_stages : "next stage"
  case_study_stages ||--o{ case_study_items : "structured items"
  case_study_items }o--o| concept_elements : "tier-sort element"
  case_study_stages ||--|{ case_study_stage_criteria : "mapped to"
  case_study_options ||--o{ case_study_option_criteria : "evidences"
  rubric_criteria ||--o{ case_study_stage_criteria : "assessed in"
  rubric_criteria ||--o{ case_study_option_criteria : "evidenced by"
  rubric_criteria ||--|{ rubric_levels : "levels 1-4"
  rubric_criteria }o--|| competencies : "primary"
  rubric_criteria }o--o| challenge_dimensions : "D&N dimension"
  case_study_stages }o--o| signposting_resources : "support"
  case_studies {
    uuid id PK
    text slug UK
    case_template template
    uuid concept_id FK
    case_decision_type decision_type
    case_source_basis source_basis
    text aiid_id
    text cset_harm_type
    text gmf_failure_cause
    text learner_role
    text content_note
    uuid skip_route_case_id FK
    workflow_status status
  }
  case_study_stages {
    uuid id PK
    uuid case_study_id FK
    smallint stage_no
    stage_type stage_type
    text situation
    text info_available
    text info_unknown
    bool is_decision_point
    uuid media_asset_2d_id FK
  }
  rubric_criteria {
    text code PK "R1..R7"
    text name
    uuid primary_competency_id FK
    uuid secondary_competency_id FK
    case_template_array applies_to_templates
  }
```

### 6.8 Learning content and progression definitions

```mermaid
erDiagram
  learning_paths ||--|{ modules : "contains"
  modules ||--o{ lessons : "contains"
  modules ||--o{ quizzes : "checks"
  quizzes ||--o{ questions : "practice items"
  questions ||--|{ question_options : "options"
  questions ||--o{ question_claims : "tests"
  question_claims }o--|| claims : "claim"
  questions }o--|| competencies : "dimension"
  questions }o--|| competency_levels : "level"
  questions }o--o| challenge_dimensions : "D&N dimension"
  questions }o--o| speculative_concepts : "concept item bank"
  competencies ||--|{ competency_levels : "Recognise..Contribute"
  competency_levels ||--o{ competency_alignments : "aligned with"
  challenge_dimensions }o--|| competencies : "rolls up into"
  progression_levels }o--o{ competencies : "criteria_json thresholds"
  badges }o--|| achievement_types : "core_badge"
  badges ||--|{ badge_competencies : "requires"
  badge_competencies }o--|| competencies : "dimension"
  badges }o--o| learning_lenses : "unlocks"
  special_achievements }o--|| achievement_types : "special_achievement"
  scoring_rule_versions ||--o{ quizzes : "pinned rule"
  competencies {
    uuid id PK
    text code UK
    text name
    numeric weight_percent
    smallint display_order
  }
```

### 6.9 Learner data and progression records

```mermaid
erDiagram
  users ||--o{ quiz_attempts : "makes"
  quiz_attempts ||--|{ quiz_answers : "contains"
  quiz_answers }o--|| questions : "answers"
  users ||--o{ case_study_attempts : "makes"
  case_study_attempts ||--|{ case_study_responses : "per stage"
  case_study_attempts ||--o{ rubric_scores : "scored"
  rubric_scores }o--|| rubric_criteria : "criterion"
  users ||--o{ competency_evidence : "earns"
  competency_evidence }o--|| competencies : "for"
  competency_evidence }o--|| competency_levels : "at level"
  competency_evidence }o--o| challenge_dimensions : "D&N dimension"
  users ||--o{ user_progress : "per competency"
  users ||--o{ retrieval_schedule : "re-checks"
  users ||--o{ user_ranks : "rank history"
  user_ranks }o--|| progression_levels : "rank"
  users ||--o{ user_badges : "holds"
  user_badges }o--|| badges : "badge"
  user_badges }o--o{ competency_evidence : "evidence_ids"
  users ||--o{ user_special_achievements : "holds"
  user_special_achievements }o--|| special_achievements : "achievement"
  users ||--o{ user_unlocks : "has"
  user_unlocks }o--|| learning_lenses : "lens"
  users ||--o{ contribute_artefacts : "submits (to staff only)"
  contribute_artefacts ||--o{ artefact_reviews : "human-reviewed"
  users ||--o{ saved_items : "private"
  users ||--o{ private_notes : "private"
```

### 6.10 Users, editorial and operations

```mermaid
erDiagram
  auth_users ||--|| users : "same id"
  users ||--|| user_profiles : "settings"
  age_screen_records ||--o| users : "precedes"
  users ||--o{ data_subject_requests : "requests"
  users ||--o{ staff_roles : "staff only"
  reviews }o--|| users : "reviewer"
  reviews }o--o| profile_versions : "approves"
  profile_versions ||--|{ publication_events : "published / rolled back"
  change_events }o--o| users : "actor"
  corrections }o--|| profile_versions : "corrects"
  error_reports }o--o| users : "reporter (nullable)"
  observatory_snapshots }o--o| job_runs : "computed by"
  child_use_signals }o--o| job_runs : "aggregated by"
  underage_account_removals }o--o| child_use_signals : "triggered by"
  age_screen_records {
    uuid id PK
    uuid user_id FK "null until account created"
    age_screen_outcome outcome
    text screen_version
    text terms_version
    timestamptz screened_at
    timestamptz claimed_at
  }
```

---

## 7. Table-by-table specification

**Conventions for this section.**
- "+ audit" = `created_at`, `updated_at`, `created_by`, `updated_by` (§2.4). "+ created" = `created_at`, `created_by` only (append-only table).
- "+ workflow" = `status workflow_status not null default 'draft'`, `published_version_id uuid null → editorial.profile_versions`, `last_reviewed_at timestamptz null`, `archived_at timestamptz null`, plus the status-guard trigger `tg_<table>__status_guard` (status may change only inside `editorial.transition_status()` / `editorial.publish_entity()`, detected via the transaction-local setting `app.workflow_txn`).
- Every table also has `tg_<table>__audit` (sets `updated_*`) and, for content tables, `tg_<table>__change_event` (appends to `editorial.change_events`) unless stated otherwise.
- Types: `text` with a CHECK on length is used instead of `varchar(n)`.
- **N** = nullable; **NN** = not null.

### 7.1 Schema `account` (5 tables)

#### `account.users` [IIA #1]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK; FK → `auth.users(id)` ON DELETE CASCADE |
| `status` | user_status | NN | default `active` |
| `is_anonymous_session` | bool | NN | mirrors `auth.users.is_anonymous` at creation [TF] |
| `age_screen_id` | uuid | NN | FK → `account.age_screen_records`; UNIQUE. [Stage 1 reconciliation — proposed] Required for **every** account, including anonymous sessions and staff; there is no staff exemption (the earlier `age_screen_exempt_reason = 'staff_invite'` column is removed; §20 D11) |
| `terms_version_accepted` | text | NN | 18+ terms version [IIA #1] |
| `terms_accepted_at` | timestamptz | NN | |
| `last_active_on` | date | N | day-granular only (retention clock, §12) [DB-Proposal] |
| `deletion_requested_at` | timestamptz | N | Set by `delete_my_account`; cleared when signing in cancels the request [#DL123, approved 2026-12-10] |
| `deletion_scheduled_for` | timestamptz | N | `deletion_requested_at` + grace window (policy parameter `account_deletion_grace_days`, default 14; subject to counsel confirmation; the parameter is CHECK-capped below 28 days so self-service erasure always completes within one month, #DL165). CHECK: both deletion columns are non-null iff `status = 'pending_deletion'` [#DL123] |
| + audit | | | |

Created only by trigger `tg_auth_users__create_account` (AFTER INSERT on `auth.users`, SECURITY DEFINER), which — for learners, anonymous sessions and invited staff alike (staff complete the same neutral screen on the invite-acceptance page before their account row is created) — requires `raw_user_meta_data->>'age_screen_id'` to reference a `passed`, unclaimed `age_screen_records` row less than 30 minutes old, else raises (blocks sign-up) [DB-Proposal implementing U18 B5]. No email, name or DOB columns [IIA #1; DL08].

#### `account.user_profiles` [IIA #2]
| Column | Type | Null | Notes |
|---|---|---|---|
| `user_id` | uuid | NN | PK; FK → `account.users` ON DELETE CASCADE |
| `reduced_motion` | bool | NN | default false [IIA #2] |
| `prefer_2d` | bool | NN | default false ("2D by default") |
| `text_size` | text | NN | CHECK in (`default`,`large`,`x_large`) [GAP: scale unspecified] |
| `retrieval_reminders_opt_in` | bool | NN | **default false** (reminders opt-in) [CPF mastery rule 4] |
| `analytics_opt_out` | bool | NN | default false. [Revision 2.6, #DL163] Records the learner's objection to statistical analytics (PECR Sch. A1 para. 5 "simple means of objecting"); when true, the client sends no analytics events. Replaces the earlier `analytics_opt_in`. Visitors without an account object on `/privacy` (a first-party flag in the browser; Global Privacy Control also honoured) |
| `show_content_notes` | bool | NN | default true; content notes are never suppressible for Dragonfly [PDC §2] |
| + audit | | | |

No avatar, bio or username column, by design [IIA #2; IA Profile]. Learner may update own row (RLS).

#### `account.age_screen_records` [IIA #1; U18 B5; DL08]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `user_id` | uuid | N | FK → `account.users` ON DELETE SET NULL; set when claimed |
| `outcome` | age_screen_outcome | NN | computed server-side from the entered DOB; **DOB is never stored** |
| `screen_version` | text | NN | which neutral screen design was shown |
| `terms_version` | text | NN | 18+ terms version presented |
| `screened_at` | timestamptz | NN | default now() |
| `claimed_at` | timestamptz | N | when linked to an account |
| `client_hint_hash` | text | N | salted hash of a per-browser token to apply the retry policy without storing identifiers [GAP → §20 D10] |

CHECK `outcome = 'passed' or user_id is null` (a failed screen can never be attached to an account). Index on `(screened_at)` for retention purge. Append-only (no update except the claim columns, via function). Failed-screen rows are retained only as aggregates (§12).

#### `account.data_subject_requests` [DB-Proposal; U18 B10, B13; Brief §15 Privacy; extended in revision 2.6, #DL164, #DL165]
`id` PK · `reference text NN UNIQUE` (short public reference shown to the requester) · `user_id` uuid N (FK SET NULL, so the log survives erasure; null also for complainants without an account) · `kind dsr_kind` NN · `channel text NN CHECK in ('self_service','web_form','email','post')` · `status text NN CHECK in ('received','acknowledged','in_progress','responded','closed')` · `requested_at` NN · `acknowledged_at` N · `acknowledge_by timestamptz N` (complaints: `requested_at + 30 days`, DPA 2018 s.164A) · `due_by timestamptz N` (explicit erasure and other Art. 15–21 requests: `requested_at + 1 month`) · `extended_until timestamptz N` + `extension_reason text N` (UK GDPR Art. 12(3) only; CHECK both or neither) · `responded_at` N · `completed_at` N · `contact_email text N` (complaints from people without an account, or a reply address they choose) · `details text N` (complaints, rectification, restriction and objection only) · `identity_status text NN CHECK in ('not_checked','asked','confirmed','not_needed','failed')` · `identity_method text N` (exactly when confirmed) · `owner_user_id uuid` N → users · `response_channel text` N · `outcome_note text` N · `handled_by uuid` N → users · + created.

Records that an export, erasure or complaint happened without retaining exported data. **Complaints (DUAA s.103, in force 19 Jun 2026) use this table rather than a new one** [DB-Proposal, flagged: `dsr_kind` already contains `complaint`, and one log keeps every data-rights deadline in one triage queue]. CHECK `kind = 'complaint'` ⇒ `acknowledge_by` not null; CHECK `details` is null for `export`, `access`, `portability` and `erasure`; any kind may carry `contact_email`. A request other than a complaint cannot be answered, nor an account erased, before the identity check is decided (migration `20270128000004`). Status changes go through definer functions and are trigger-logged to `editorial.change_events` (no complaint text copied). `details` and `contact_email` are redacted on the retention schedule (§12); the non-personal row remains.

#### `account.consent_records` [GAP → §20 D13; Stage 1 reconciliation — proposed; screen_map §8.3, user_journeys UJ-7]
`id` PK · `user_id uuid NN` → `account.users` ON DELETE CASCADE · `consent_kind text NN CHECK in ('terms_18_plus','privacy_notice','retrieval_reminders','learning_gain_study','analytics')` (for `analytics`, `granted = false` records an objection, #DL163) · `version text NN` (text version shown) · `granted bool NN` · `recorded_at timestamptz NN default now()` · `source text NN CHECK in ('sign_up','settings')` · + created. Append-only: a change of mind is a new row; the current state is the latest row per `(user_id, consent_kind)`. Owner may SELECT own rows and INSERT through `public.record_consent()`; no UPDATE/DELETE. Included in `export_my_data`; erased with the account. `user_profiles.retrieval_reminders_opt_in` / `analytics_opt_out` remain the fast-read current values, kept in step by the function.

### 7.2 Schema `content`: lookup tables (10 tables)

| Table | Columns (beyond `code text` PK, `name text NN`, `description text`, `display_order smallint`, + audit) | Rules |
|---|---|---|
| `maturity_labels` [IIA] | `icon_key text NN`; `typical_trl_bands trl_band[] NN` | Exactly 3 rows: `existing`, `emerging`, `speculative` (§15). Rows are not deletable (RLS + FK RESTRICT) |
| `deployment_statuses` [IIA] | `maps_to_maturity_code text N` → `maturity_labels`; `observatory_column observatory_column N`; `display_suffix text N` (e.g. "discontinued") | Mapping rules from Brief §8 / DL19 (§15). `status_unclear` maps to null (editor must choose) |
| `classification_tiers` [IIA; DL77] | `short_code text NN UNIQUE` (RTF/RDC/ED/HE/FIC); `maps_to_maturity_code text N`; `allowed_trl_bands trl_band[] NN`; `requires_source bool NN`; `requires_extrapolated_from bool NN`; `display_label text NN` | 5 rows. `fictional`: maturity null, `requires_source = false` |
| `robot_categories` [IIA #4] | `slug text UNIQUE NN` | 15 categories (IA taxonomy) |
| `competencies` [IIA; DL31] | `id uuid` PK (not code, because evidence rows reference it heavily) + `code text UNIQUE`; `weight_percent numeric(5,2) NN CHECK (weight_percent > 0 and weight_percent <= 100)`; `definition text NN` | 5 rows; **deferred constraint trigger** checks `sum(weight_percent) = 100` at commit |
| `competency_levels` [IIA] | `id uuid` PK; `competency_id` NN FK; `level_no smallint NN CHECK (level_no between 1 and 4)`; `level_name text NN CHECK in ('Recognise','Apply','Decide','Contribute')`; `descriptor text NN`; `requires_human_review bool NN` (true for Contribute) | UNIQUE `(competency_id, level_no)`; 20 rows |
| `challenge_dimensions` [IIA; DL80] | `rolls_up_to_competency_id uuid NN` FK; `rollup_group text N` (`safety_pair` for Risk awareness + Human safety); `rollup_rule text NN` | 6 rows. `rollup_group` drives the "both must meet" rule in `compute_progression()` |
| `achievement_types` [IIA; DL82] | `unlocks_lenses_allowed bool NN`; `counts_toward_rank bool NN` | 2 rows: `core_badge` (true, false — see note), `special_achievement` (false, false). Note: ranks are gated by competency levels, not badges, so neither counts toward rank [CPF] |
| `progression_levels` [IIA #19; DL33] | `id uuid` PK; `level_no smallint UNIQUE NN CHECK (level_no between 1 and 5)`; `display_name text GENERATED ALWAYS AS ('Level ' \|\| level_no::text \|\| ' · ' \|\| name) STORED`; `criteria_json jsonb NN`; `criteria_narrative text NN`; `is_entry_rank bool NN` | Non-compensatory per-dimension criteria in `criteria_json` (§15). Exactly one `is_entry_rank` (partial unique index) |
| `learning_lenses` [IIA #22] | `id uuid` PK; `code text UNIQUE`; `parent_lens_id uuid N` (self FK, for "Oversight annotations within the Governance lens") | Lenses never gate safety, limitation or uncertainty content [Brief §10.5]; enforced in views, not here |

### 7.3 Schema `content`: identity and catalogue (4 tables)

#### `content.entities` [IIA #3, #5; RED]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `kind` | entity_kind | NN | |
| `canonical_name` | text | NN | CHECK length 1–200 |
| `slug` | text | NN | UNIQUE; CHECK `slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'` |
| `manufacturer_id` | uuid | N | FK → `content.entities` (kind organisation, checked by trigger) |
| `model`, `generation`, `variant` | text | N | deterministic resolution key parts [RED] |
| `resolution_key` | text | NN | GENERATED STORED: `lower(coalesce(manufacturer key,'') \|\| '\|' \|\| coalesce(model,'') \|\| '\|' \|\| coalesce(generation,'') \|\| '\|' \|\| coalesce(variant,''))` (manufacturer key = manufacturer slug denormalised into `manufacturer_slug` by trigger) |
| `wikidata_qid` | text | N | UNIQUE where not null; CHECK `~ '^Q[0-9]+$'` |
| `external_ids_json` | jsonb | NN | default `{}` (Menagerie folder, ROS package) [RED] |
| `deployment_status_code` | text | N | FK → `deployment_statuses`; null only for non-robot kinds |
| `deployment_status_evidenced_on` | date | N | Brief A3 "date it was evidenced" |
| `maturity_label_derived_code` | text | N | set by trigger from `deployment_statuses.maps_to_maturity_code` |
| `maturity_label_code` | text | N | FK → `maturity_labels`; CHECK `kind not in ('robot','model') or status <> 'published' or maturity_label_code is not null` |
| `maturity_override_rationale` | text | N | CHECK `maturity_label_code is not distinct from maturity_label_derived_code or maturity_override_rationale is not null` [Brief §8: override with written rationale] |
| `trl_band` | trl_band | N | always an editorial inference [Brief §8]; `trl_is_editorial_inference bool NN default true` |
| `use_contexts` | use_context[] | NN | default `{}` |
| `summary` | text | N | |
| `non_affiliation_name` | text | N | manufacturer name used in the notice [Brief §11.2 #10] |
| `last_verified_at` | timestamptz | N | most recent full review (profile header) [IA] |
| `search_tsv` | tsvector | NN | GENERATED STORED from name/model/variant (aliases added via `search_document` in §13) |
| + workflow, + audit | | | |

Indexes: UNIQUE `resolution_key` where `kind in ('robot','model')` and `archived_at is null` (deterministic dedupe); GIN on `search_tsv`; GIN trigram on `canonical_name` **if `pg_trgm` is available** (§13). `public.robots` view = `entities where kind = 'robot'` [IIA #3]. No column for threat, danger, rank or composite score (I3).

#### `content.entity_aliases` [IIA; RED]
`id` PK · `entity_id` NN FK CASCADE · `alias text NN` · `alias_type alias_type NN` · `source_snapshot_id uuid N` → `staging.source_snapshots` · `is_confirmed bool NN default false` · + audit. UNIQUE `(entity_id, lower(alias))`; GIN trigram on `alias` (if available). Rule: "no new entity from a single [UC] name" [RED] is applied in `staging` promotion, not here.

#### `content.entity_relations` [IIA #13; RED]
`id` PK · `from_entity_id` NN · `to_entity_id` NN · `relation entity_relation_type NN` · `claim_id uuid NN` → `content.claims` ("each relation is itself a claim") · `valid_from date N` · `valid_to date N` · + workflow, + audit. CHECK `from_entity_id <> to_entity_id`; CHECK `valid_to is null or valid_to >= valid_from`; UNIQUE `(from_entity_id, to_entity_id, relation, coalesce(valid_from,'-infinity'))`. Cycle check for `successor_of`/`variant_of` by trigger (recursive CTE).

#### `content.entity_categories` [IIA #4]
`entity_id` NN FK CASCADE · `category_code` NN FK → `robot_categories` · `claim_id uuid N` → claims (category is evidence-backed; required at publish) · `is_primary bool NN default false` · + audit. PK `(entity_id, category_code)`; partial UNIQUE `(entity_id) where is_primary`.

### 7.4 Schema `content`: evidence (4 tables)

#### `content.claims` [IIA #7, #8, #10; RED]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `entity_id` | uuid | NN | FK → entities RESTRICT |
| `property` | text | NN | controlled list in `packages/content-schema` (e.g. `payload_kg`, `sensor`, `deployment_status`, `capability`, `limitation`, `safety_mechanism`, `incident`, `certification`) [GAP: property vocabulary not yet enumerated; §20 D14] |
| `value_json` | jsonb | NN | normalised value |
| `unit` | text | N | |
| `value_raw_text` | text | NN | original text and unit kept [RED guardrail 3] |
| `qualifiers_json` | jsonb | NN | default `{}`; keys: `point_in_time`, `variant`, `condition`, `odd`, `context`, `forward_looking`, `date_precision`, `inferred_year`, `determination_method` [RED]. CHECK `jsonb_typeof(qualifiers_json) = 'object'` |
| `rank` | claim_rank | NN | default `normal` |
| `deprecation_reason` | text | N | CHECK `rank <> 'deprecated' or deprecation_reason is not null` |
| `valid_from`, `valid_to` | date | N | CHECK `valid_to is null or valid_to >= valid_from` |
| `evidence_class` | evidence_class | NN | assigned by rule from source tier, never upgraded by corroboration [RED] |
| `confidence` | numeric(4,3) | NN | CHECK `confidence between 0 and 1`; computed `min(1, T×A×R×C)` by the engine/promotion function |
| `confidence_capped` | bool | NN | default false; true while the claim is in an open conflict set (RED conflict cap) |
| `confidence_band` | confidence_band | NN | **GENERATED ALWAYS AS (case when confidence >= 0.75 and not confidence_capped then 'high' when confidence >= 0.50 then 'medium' else 'low' end) STORED** [RED] |
| `show_unverified_label` | bool | NN | default false; must be true to publish a Low-band claim [Brief §11.2 #2] |
| `capability_status` | capability_status | N | required when `property = 'capability'` (CHECK) |
| `term_type` | term_type | NN | default `technical`; `marketing` never sets autonomy level [RED rule 3] |
| `maturity_label_code` | text | N | FK; required at publish for capability claims [Brief §8] |
| `inference` | bool | NN | default false |
| `inference_rationale` | text | N | CHECK `not inference or inference_rationale is not null` |
| `inference_reviewer_id` | uuid | N | CHECK `not inference or status not in ('approved','published') or inference_reviewer_id is not null` |
| `is_allegation_disputed` | bool | NN | default false [Brief §11.2 #5] |
| `status` | claim_status | NN | default `proposed` |
| `last_verified_at` | timestamptz | N | CHECK `status <> 'published' or last_verified_at is not null` |
| `reverify_due_at` | timestamptz | N | set by trigger from property half-life (6/12/36 months) [DL20] |
| `promoted_from_proposal_id` | uuid | N | → `staging.claim_proposals` |
| `prov_was_generated_by` | uuid | N | → `staging.activities` |
| `prov_was_attributed_to` | uuid | N | → `staging.agents` |
| + audit | | | (claims use `claim_status`, not `workflow_status`) |

Constraint trigger (DEFERRABLE INITIALLY DEFERRED) `tg_claims__publish_requires_verified_quote`: a claim cannot be `approved` or `published` unless ≥ 1 `claim_references` row has `quote_verified = true` [Brief §15; RED]. Constraint trigger: `published` claims with `confidence_band = 'low'` require `evidence_class = 'UC'` or a display label (Brief §11.2 #2 "publish only labelled Unverified") — implemented as CHECK `status <> 'published' or confidence_band <> 'low' or show_unverified_label` with `show_unverified_label bool NN default false`. Indexes: `(entity_id, property, status)`; partial `(entity_id) where status = 'published' and rank = 'preferred'` (public view path); `(reverify_due_at) where status = 'published'`. On status change to `superseded`/`rank → deprecated`, trigger flags dependent futures articles, concepts and questions `due_for_review` [DNX §6.4; DNF].

#### `content.claim_references` [IIA #9; RED]
`id` PK · `claim_id` NN FK CASCADE · `snapshot_id` NN FK → `staging.source_snapshots` RESTRICT · `quote_verbatim text NN` · `quote_char_start int NN` · `quote_char_end int NN` · `quote_verified bool NN default false` · `verified_at timestamptz N` · `locator text N` · + created. CHECK `quote_char_end > quote_char_start`; CHECK `length(quote_verbatim) between 1 and 2000`. Trigger `tg_claim_references__verify_quote`: sets `quote_verified` by exact or whitespace-normalised substring match against `source_snapshots.normalised_text` at the given offsets [RED guardrail 1]. Snapshots with `fetch_mode = 'snippet_only'` may verify but cap the claim's A-factor (engine), and block a `high` band until a full fetch [RED lessons].

#### `content.conflict_sets` [IIA; RED]
`id` PK · `entity_id` NN · `property text NN` · `scope_json jsonb NN` · `status text NN CHECK in ('open','resolved','displayed_dual')` · `resolution_note text N` · `detected_by text NN CHECK in ('engine','editor')` · + audit. CHECK `status = 'open' or resolution_note is not null`.

#### `content.conflict_set_members` [DB-Proposal: replaces RED's `claim_ids[]` for FK integrity]
`conflict_set_id` NN FK CASCADE · `claim_id` NN FK CASCADE · PK both. Trigger: on member insert, sets `claims.confidence_capped = true` on every member while the set is open, so the generated `confidence_band` cannot exceed `medium` [RED conflict cap] (see Appendix A.5).

### 7.5 Schema `content`: evidence-profile attributes (4 tables)

#### `content.autonomy_assessments` [IIA; Brief A1, A4; RED rules 1–13]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `entity_id` | uuid | NN | FK CASCADE |
| `mode` | autonomy_mode | NN | default `not_established` [RED rule 1] |
| `deployment_context` | use_context | NN | one row per mode × context [RED rule 5] |
| `context_label` | text | N | e.g. "Autowalk inspection" |
| `odd_qualifier` | text | N | operating design domain [RED rule 6] |
| `supervision_structure` | supervision_structure | NN | default `none_documented` |
| `human_role_statement` | text | N | verbatim quote; required when `mode <> 'not_established'` at publish |
| `teleoperation_disclosed` | bool | N | [IIA] |
| `flags` | autonomy_flag[] | NN | default `{}` |
| `is_demonstration_only` | bool | NN | CHECK: when true, cannot set the deployed level (`mode` shown under demo context only) [RED rule 7] |
| `sae_level_as_stated` | text | N | only when a source states it [RED rule 9] |
| `inference`, `inference_rationale`, `inference_reviewer_id` | | | as on claims [RED rule 10] |
| `valid_from`, `valid_to` | date | N | withdrawn autonomy [RED rule 11] |
| `last_verified_at` | timestamptz | N | |
| + workflow, + audit | | | |

UNIQUE `(entity_id, mode, deployment_context, coalesce(context_label,''))` where `valid_to is null`. Publish check: `mode <> 'not_established'` requires ≥ 1 linked claim with band ≥ medium whose `term_type <> 'marketing'` and whose qualifiers context ≠ `demonstration` unless `is_demonstration_only` [RED rules 2–3, 7]. Entities flagged `policy_level_only`/`defence_variant` may only set `supervision_structure` and `human_role_statement` text at authorisation level [RED rule 13; Brief §13] — enforced by the review checklist, flagged in `reviews`.

#### `content.autonomy_assessment_claims` [DB-Proposal junction for IIA "claim refs"]
`autonomy_assessment_id` NN FK CASCADE · `claim_id` NN FK RESTRICT · `role text NN CHECK in ('supports','contests','marketing_term')` · PK `(autonomy_assessment_id, claim_id)`.

#### `content.profile_editorial_sections` [IIA; Brief A9–A11; IA]
`id` PK · `entity_id` NN FK CASCADE · `section_type editorial_section_type NN` · `body text NN` · `documented_uses text N` / `potential_uses text N` (benefits split, IA A9) · `governance_questions jsonb N` (2–4 questions, CHECK `jsonb_array_length between 2 and 4` when type = governance) · `info_hazard_review_id uuid N` → `editorial.reviews` · + workflow, + audit. UNIQUE `(entity_id, section_type)` where `archived_at is null`. Publish: `misuse` and `governance` sections are **required** for every published robot profile [IA A10–A11]; `misuse` requires a passed `uplift_test` review [Brief §9 rule 3].

#### `content.editorial_section_claims` [DB-Proposal junction]
`section_id` NN FK CASCADE · `claim_id` NN FK RESTRICT · PK both.

### 7.6 Schema `content`: connections (4 tables)

| Table | Columns | Rules |
|---|---|---|
| `capability_nodes` [IIA #22] | `id` PK · `slug UNIQUE NN` · `name NN` · `description` · + workflow, + audit | Robot capability taxonomy, distinct from learning lenses |
| `capability_edges` [IIA] | `id` PK · `from_node_id` NN · `to_node_id` NN · `edge_type capability_edge_type NN` · + audit | CHECK from ≠ to; UNIQUE `(from,to,edge_type)`; acyclicity for `prerequisite` by trigger (recursive CTE) [TF: adjacency + CTE, no AGE] |
| `robot_capabilities` [IIA #6] | `id` PK · `entity_id` NN · `capability_node_id` NN · `capability_status capability_status NN` · `context capability_context N` · `maturity_label_code NN` · + workflow, + audit | UNIQUE `(entity_id, capability_node_id, capability_status, coalesce(context::text,''))`. Publish requires ≥ 1 published claim in `robot_capability_claims` [IIA "claim-linked edge"]. Edges with `claimed`/`target` render dashed [IA] |
| `robot_capability_claims` | `robot_capability_id` NN FK CASCADE · `claim_id` NN FK RESTRICT · PK both | |

### 7.7 Schema `content`: content policy and assets (5 tables) + signposting (1)

#### `content.content_policy_flags` [IIA; DNX §3.1]
`id` PK · `target_kind content_kind NN` · `target_id uuid NN` · `flag policy_flag NN` · `rationale text NN` · `set_at timestamptz NN default now()` · `cleared_at timestamptz N` · `cleared_rationale text N` · `reader_note text N` (20 to 500 characters, only for `content_note` on an entity: what readers are told first) · + audit. Partial UNIQUE `(target_kind, target_id, flag) where cleared_at is null`. CHECK `cleared_at is null or cleared_rationale is not null`. CHECK `flag <> 'sensitive_system_no_3d' or target_kind = 'entity'`. CHECK `flag not in ('fictional_concept','concept_3d_restricted') or target_kind in ('speculative_concept','concept_asset','concept_perspective','concept_element')`. CHECK `flag <> 'ai_generated_media' or target_kind in ('concept_asset')`.
Triggers:
- `tg_content_policy_flags__target_exists`: validates the polymorphic target exists.
- `tg_content_policy_flags__no_3d_on_sensitive` (I4): inserting `sensitive_system_no_3d` raises if any non-archived `assets_3d` row is linked to the entity.
- `tg_content_policy_flags__protect_concept_flags`: `second_approval_required` and `fictional_concept` on a speculative concept cannot be cleared (every concept has a NIGHTMARE perspective) [DNX §3.1].
- Clearing `sensitive_system_no_3d` requires `util.has_staff_role('senior_editor')`.

#### `content.asset_licences` [IIA #12; DL40; DNX §7.4]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `licence_kind` | text | NN | CHECK in (`open_licence`,`commission_contract`,`generator_terms`,`press_terms`,`government_terms`) |
| `source_repo`, `pinned_version` | text | N | required when `open_licence` |
| `spdx_id` | text | N | required when `open_licence` |
| `licence_file_sha256` | text | N | CHECK `~ '^[0-9a-f]{64}$'` |
| `attribution` | text | N | |
| `notice_text`, `statement_of_changes` | text | N | Apache-2.0 NOTICE + change statement |
| `modifications_log` | jsonb | NN | default `[]` |
| `trademark_notes` | text | N | |
| `logo_removed` | bool | N | |
| `rights_holder`, `permitted_use`, `required_disclaimer`, `insignia_handling` | text | N | 2D record fields [Brief §13 rule 3] |
| `commission_contract_ref` | text | N | concept assets [DL85] |
| `rights_assignment` | text | N | rights assigned or licensed to Ikarus AI Labs |
| `generator_terms_ref`, `generator_terms_checked_on` | text, date | N | AI generator ToS check [DNX I9] |
| `reviewer_id` | uuid | N | |
| `reviewed_on` | date | N | |
| `status` | licence_status | NN | default `incomplete` |
| + audit | | | |

CHECK `status <> 'complete' or (reviewer_id is not null and reviewed_on is not null)`; CHECK `licence_kind <> 'open_licence' or status <> 'complete' or (spdx_id is not null and licence_file_sha256 is not null and source_repo is not null and pinned_version is not null)`; CHECK `licence_kind <> 'commission_contract' or status <> 'complete' or (commission_contract_ref is not null and rights_assignment is not null)`; CHECK `licence_kind <> 'generator_terms' or status <> 'complete' or (generator_terms_ref is not null and generator_terms_checked_on is not null)`. A never-use list (Sketchfab Editorial, Isaac Sim, UR Graphical Documentation) is a CHECK on `source_repo` patterns plus a review checklist item [Brief §12].

#### `content.assets_3d` [IIA #12]
`id` PK · `entity_id uuid NN` FK RESTRICT (real entities only) · `asset_licence_id NN` FK · `storage_path text NN` (Supabase Storage key; GLB) · `fidelity_label fidelity_label NN` · `fidelity_note text N` (e.g. "earlier Skydio X2, not X10") · `triangle_count int N CHECK > 0` · `draw_calls int N` · `file_size_bytes bigint N` · `lods_json jsonb NN default '[]'` · `named_nodes text[] NN default '{}'` (joints surviving conversion) · `device_budget_result check_result NN default 'pending'` · `fallback_2d_asset_ids uuid[] NN` (CHECK `cardinality >= 1` at publish) · `content_policy_check check_result NN default 'pending'` · + workflow, + audit.
Trigger `tg_assets_3d__no_3d_on_sensitive` (I4): BEFORE INSERT/UPDATE OF `entity_id`, raises `P0001 'sensitive_system_no_3d'` if the entity has an active `sensitive_system_no_3d` flag. Publish requires linked licence `status = 'complete'`, `device_budget_result = 'pass'`, `content_policy_check = 'pass'`. Hotspots/illustrative motion definitions: `hotspots_json jsonb` keyed to published claim IDs ("a hotspot exists only where a published claim exists"; validated at publish) [IA Anatomy/Capability].

#### `content.assets_2d` [IIA new; Brief §13 rule 3]
`id` PK · `entity_id uuid N` (real entity) · `asset_licence_id NN` · `storage_path NN` · `media_kind text NN CHECK in ('photo','diagram','render','illustration')` · `alt_text text NN` · `caption text N` · `is_real_world_reference_photo bool NN default false` · `content_policy_check check_result NN` · + workflow, + audit. AI-generated imagery is **not representable** here (no provenance columns): AI concept imagery lives only in `concept_assets` and therefore can never be attached to a real-robot profile [DL79; DNX §5].

#### `content.concept_assets` [IIA Rev 2.2; DL78, DL79; DNX §7]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `concept_id` | uuid | NN | FK → `speculative_concepts` CASCADE. **No entity FK exists** (I6) |
| `asset_kind` | concept_asset_kind | NN | |
| `version_no` | int | NN | UNIQUE `(concept_id, storage_path, version_no)` |
| `storage_path` | text | NN | |
| `asset_licence_id` | uuid | NN | commission contract or generator terms |
| `imagery_provenance` | imagery_provenance | NN | |
| `ai_involvement` | ai_involvement | NN | CHECK consistency: `ai_generated` ↔ `imagery_provenance = 'ai_generated'`; `ai_assisted` ↔ `composite`; `none`/`ai_reference_only` ↔ `commissioned`/`human_made` |
| `ai_generated` | bool | NN | **GENERATED ALWAYS AS (imagery_provenance in ('ai_generated','composite')) STORED** (the IIA "AI-generated flag") |
| `generator_tool`, `generator_tool_version` | text | N | CHECK `not ai_generated or generator_tool is not null` |
| `generated_on` | date | N | CHECK `not ai_generated or generated_on is not null` |
| `iptc_digital_source_type` | iptc_digital_source_type | NN | CHECK `imagery_provenance <> 'ai_generated' or iptc = 'trainedAlgorithmicMedia'`; CHECK `imagery_provenance <> 'composite' or iptc = 'compositeWithTrainedAlgorithmicMedia'` [DNX I3] |
| `c2pa_status` | c2pa_status | NN | default `pending`; CHECK `asset_kind <> 'model_3d' or c2pa_status in ('not_supported_or_not_verified','attached_verified','attached_unverified','pending')` |
| `c2pa_manifest_sha256` | text | N | CHECK `c2pa_status not like 'attached%' or c2pa_manifest_sha256 is not null` |
| `visible_label_text` | text | NN | CHECK `visible_label_text like 'SPECULATIVE CONCEPT — FICTIONAL%'` [DL76]; CHECK `not ai_generated or visible_label_text ilike '%AI-generated illustration%'` [Brief §15; DNX I2] |
| `caption` | text | NN | DNX I2 caption pattern |
| `alt_text` | text | NN | |
| `human_contribution_log` | jsonb | NN | array of `{who, contract_ref, contribution, tools, hours?}`; CHECK `jsonb_typeof = 'array'`; non-empty at publish [IIA; DNX §7.4] |
| `prompts_and_iterations` | jsonb | N | prompts, seeds, iteration count, selection rationale [DNX §7.4] |
| `weapon_component_check`, `real_military_resemblance_check`, `real_person_venue_check`, `likeness_check`, `content_policy_check` | check_result | NN | default `pending`; all `pass` at publish [IIA; DNX §7.3] |
| `animation_type` | animation_type | N | CHECK `(asset_kind = 'animation_clip') = (animation_type is not null)` |
| `animation_caption` | text | N | required for clips ("Illustrative animation of a fictional concept…") |
| `reduced_motion_alternative_id` | uuid | N | self FK to an `image_2d` key-frame sequence; required for clips [DNX §7.2] |
| `fallback_2d_asset_id` | uuid | N | self FK; required for `model_3d` at publish [DL43] |
| `triangle_count`, `draw_calls`, `instance_count` | int | N | SWARM instancing [DL90] |
| `device_budget_result` | check_result | NN | default `pending`; `pass` required for `model_3d` at publish |
| `uplift_review_id` | uuid | N | → `editorial.reviews` |
| + workflow, + audit | | | |

Trigger on insert: auto-creates `fictional_concept` flag and, when `ai_generated`, the `ai_generated_media` flag [IIA Rev 2.2 "build checks block a concept asset without provenance or label"].

**Built (STU-10, 2026-12-29):** `concept_assets` for still images only, and `speculative_concepts.hero_concept_asset_2d_id`. Without the 3D and clip columns (they come with C3D), the C2PA columns (no way to sign or verify files yet), `generator_tool_version` (written with the tool) and `uplift_review_id` (the image question is part of the concept's own uplift test). Added: `visible_label_check`, because the label must be on the image itself. The flags are set by `studio_add_concept_image` instead of a trigger.

#### `content.signposting_resources` [GAP → §20 D15; PDC §2]
`id` PK · `name NN` · `url NN` · `region text NN` (e.g. `UK`) · `description` · `verified_on date NN` · `verified_by uuid NN` · `reverify_due_on date NN` · + workflow, + audit. Required (≥ 1 published, `reverify_due_on >= current_date`) for any case or perspective carrying a `content_note` flag that needs support signposting (Dragonfly). PDC states the list "is not yet compiled or verified".

### 7.8 Schema `content`: Dreams & Nightmares (9 tables)

#### `content.futures_articles` [IIA; Brief §9; DNF]
`id` PK · `slug UNIQUE NN` · `title NN` · `scenario_notice text NN default 'This is one possible future, not a prediction.'` · `scenario text NN` · `valence valence NN` · `what_would_have_to_be_true text NN` · `what_you_can_do_area jsonb NN` (Anticipate/Reflect/Engage/Act keys; CHECK all four present) · `related_case_study_id uuid N` · `is_military_policy_level bool NN default false` · + workflow, + audit.
Publish checks [IA automated checks; Brief §9 rules 1–8]: ≥ 1 `futures_labels` row; ≥ 1 published `futures_signals` row; `valence in ('nightmare','mixed')` ⇒ ≥ 1 `futures_mitigations` with actor; `valence = 'dream'` ⇒ constraints present (`what_would_have_to_be_true` non-empty); nightmare or security topic ⇒ second approval + uplift test; portfolio balance B4 is **warned, not blocked** (Nightmares ≤ 50%, Dreams ≥ 25% per rolling quarter, parameters in `editorial.policy_parameters`) [DL26 "numbers tunable"]. No 3D column (futures articles stay text/2D [DL74]).

#### `content.futures_labels` [IIA]
`id` PK · `futures_article_id uuid N` · `concept_perspective_id uuid N` · `futures_class futures_class NN` · `class_rationale text NN` · `rationale_dated_on date NN` · `technology_label text N` · `trl_band trl_band N` · `maturity_label_code text N` · + audit. CHECK exactly one parent: `num_nonnulls(futures_article_id, concept_perspective_id) = 1`. A perspective has exactly one label (partial UNIQUE on `concept_perspective_id`); an article has one futures-class row plus one row per underlying technology (`technology_label` not null for technology rows) [IIA "a TRL band plus maturity label per underlying technology"; DNX §6.2].

#### `content.futures_signals` [IIA; DNX §3.2 `concept_foundation_links` folded in — §19 X4]
`id` PK · `futures_article_id uuid N` · `concept_id uuid N` · `entity_id uuid N` · `claim_id uuid N` · `source_snapshot_id uuid N` · `relation foundation_relation N` (concepts only) · `note text N` · + audit. CHECK `num_nonnulls(futures_article_id, concept_id) = 1`; CHECK `num_nonnulls(entity_id, claim_id, source_snapshot_id) >= 1`; CHECK `concept_id is null or relation is not null`. Maturity label and evidence class are **never stored here**; they are read from the linked claim/entity ("inherited, never set independently") [DNX §3.2]. Publish: linked claims must be `published` ("signals link only to published claims") [IA].

#### `content.futures_mitigations` [IIA; DNX `concept_safeguards` folded in — §19 X4]
`id` PK · `futures_article_id uuid N` · `concept_perspective_id uuid N` · `safeguard_type safeguard_type NN` · `response text NN` · `actor text NN` · `reference text N` · `reference_claim_id uuid N` · `exists_today bool NN` · `is_fictional_design_proposal bool NN default false` · `addresses_element_ids uuid[] NN default '{}'` · + audit. CHECK exactly one parent; CHECK `not exists_today or reference is not null or reference_claim_id is not null` ("Human Safeguards entries that exist today must cite a real instrument"); CHECK `exists_today <> is_fictional_design_proposal`. Feeds the Human Safeguards index [DL86].

#### `content.speculative_concepts` [IIA Rev 2.2; DL75; DNX §3.1]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `slug` | text | NN | UNIQUE |
| `code_name` | text | NN | UNIQUE (e.g. "PROJECT DRAGONFLY") |
| `tagline` | text | N | |
| `summary` | text | N | ≤ 60 words [IA] CHECK word count |
| `premise` | text | NN | CHECK `premise ~ '^FICTIONAL'`; CHECK word count ≤ 150 [DNX §3.1] |
| `exploration_topics` | text[] | NN | default `{}` |
| `related_category_codes` | text[] | NN | grouping only; never places the concept in a category (no FK into `entity_categories`) [DNX §3.1] |
| `development_level` | concept_development_level | NN | default `brief` |
| `hazard_sensitivity` | hazard_sensitivity | NN | set at creation approval |
| `creation_approval_review_id` | uuid | N | → `editorial.reviews`; CHECK `status in ('proposal','creation_approval','rejected') or creation_approval_review_id is not null` ("no concept record can leave Draft without a logged human approval") [DNX §3.1; DL72] |
| `primary_concept_asset_3d_id` | uuid | N | FK → `concept_assets` (kind `model_3d`, same concept; trigger) |
| `hero_concept_asset_2d_id` | uuid | N | FK → `concept_assets` (kind `image_2d`) |
| `external_review_ref` | text | N | |
| `version` | int | NN | default 1 |
| + workflow (status default `proposal`), + audit | | | |

There is **no `fiction_label` column**: "SPECULATIVE CONCEPT — FICTIONAL" is a system constant emitted by `public.concepts` and the UI, so no editor can alter it [DNX §3.1]. No evidence-profile columns (no autonomy, deployment status, maturity) [DL75]. Insert trigger adds `fictional_concept` and `second_approval_required` flags (both uncleareable). Publish checks by `development_level` (§10.7).

**Built (STU-08, 2026-12-29):** the proposal and approval part of this table, plus `proposal_rationale text NN` for the proposer's reasons. The remaining columns and the `public.concepts` view come with STU-09 and STU-10.

**Built (STU-09, fourth slice, 2026-12-29):** submission and the reviews of §10.5 (common checks 1–5) up to `approved`, in `studio_submit_concept`, `studio_review_concept`, `studio_record_concept_external_review` and `studio_reopen_concept`. `policy_parameters.external_review_first_n_concepts` is 6 (§20 D16).

**Built (STU-09, last slice, 2026-12-29):** `published_version_id`, `studio_publish_concept` and `studio_withdraw_concept`. Instead of the `public.concepts` views, readers call `published_concept` and `published_concepts`, which return the immutable copy.

#### `content.concept_perspectives` [IIA]
`id` PK · `concept_id` NN FK CASCADE · `perspective perspective NN` · `valence valence NN` (GENERATED: dream→dream, nightmare→nightmare, dual_use→mixed [DNX §3.2]) · `sections_json jsonb NN` (required section keys per perspective, DNX §6.2; CHECK keys present at publish) · `companion_section text NN` ("What could go wrong, and who is left out?" / mitigations + "What you can do" / "Who benefits, who bears the risk") · `who_benefits text N` · `who_bears_risk text N` · `content_note text N` · `second_approval_review_id uuid N` · + workflow, + audit. UNIQUE `(concept_id, perspective)`. Publish: all three perspectives present; NIGHTMARE ⇒ ≥ 1 mitigation with actor + `content_note` where `hazard_sensitivity <> 'standard'`; DUAL_USE ⇒ `who_benefits` and `who_bears_risk` non-null.

**Built (STU-09, second slice, 2026-12-29):** `concept_perspectives`, and `futures_mitigations` for concepts. Not stored: `valence` (it follows from the perspective), a workflow status for each perspective (the concept's counts), `second_approval_review_id`, `is_fictional_design_proposal` (it is `not exists_today`), `reference_claim_id` and `addresses_element_ids`. `companion_section` is null for Dual use, whose companion is `who_benefits` and `who_bears_risk`. Futures articles will add their own parent column to `futures_mitigations`.

#### `content.concept_elements` [IIA; DL77; DNX §3.2, §4]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `concept_id` | uuid | NN | FK CASCADE |
| `element_type` | concept_element_type | NN | |
| `body` | text | NN | |
| `tier_code` | text | NN | FK → `classification_tiers` ("no untiered element") |
| `derived_maturity_label_code` | text | N | **GENERATED STORED**: `case tier_code when 'real_technology_foundation' then 'existing' when 'research_demonstrated' then 'emerging' when 'emerging_development' then 'emerging' when 'hypothetical_extrapolation' then 'speculative' else null end` |
| `trl_band` | trl_band | N | CHECK per tier: RTF ⇒ `trl_8_9`; RDC ⇒ `trl_3_4` or `trl_5_7`; ED ⇒ `trl_5_7`; HE ⇒ `trl_1_2_or_nd`; FIC ⇒ null [DNX §4 TRL note] |
| `perspective` | perspective | N | null = shared across perspectives |
| `claim_id` | uuid | N | FK → `content.claims` |
| `source_snapshot_id` | uuid | N | FK → `staging.source_snapshots` |
| `quote_verbatim` | text | N | |
| `quote_verified` | bool | NN | default false; set by the same verifier as claim references |
| `is_forward_looking_target` | bool | NN | default false (ED: company targets labelled as targets) |
| `hotspot_node` | text | N | 3D node name; "no element, no hotspot" is structural: hotspots are only ever defined here |
| `hotspot_view_mode` | hotspot_view_mode | N | CHECK `(hotspot_node is null) = (hotspot_view_mode is null)` |
| `uplift_review_id` | uuid | N | |
| `is_published` | bool | NN | default false; set only by `publish_entity` |
| + audit | | | |

**I5 CHECK (row-level, applies to published rows):**
`ck_concept_elements__source_unless_fictional CHECK (not is_published or tier_code = 'fictional' or claim_id is not null or (source_snapshot_id is not null and quote_verbatim is not null and quote_verified))`.
HE rule: deferred constraint trigger requires ≥ 1 `concept_element_extrapolations` row whose basis element tier is RDC or ED when `tier_code = 'hypothetical_extrapolation' and is_published`. A source flagged `snippet_only` cannot satisfy the rule for publication until re-verified with a full fetch [DNX §4: "[snippet-only, verify]" items].

#### `content.concept_element_extrapolations` [DNX `extrapolated_from`]
`he_element_id` NN FK CASCADE · `basis_element_id` NN FK RESTRICT · PK both. CHECK `he_element_id <> basis_element_id`; trigger checks tiers (HE → RDC/ED) and same concept.

**Built (STU-09, first slice, 2026-12-29):** `classification_tiers`, `concept_elements` and `concept_element_extrapolations`. Still to come on elements: `claim_id`, `hotspot_node`, `hotspot_view_mode`, `uplift_review_id`, `is_published` and the two publication rules above, which `editorial.concept_element_gaps` already reports. `trl_band` is required from the first save, because the tier decides it.

#### `content.concept_panels` [DNX §3.2, §6.3 — not in IIA list; GAP → §20 D13]
`id` PK · `concept_id` NN · `topic NN` · `body NN` (≤ 200 words CHECK) · `what_would_have_to_be_true text NN` · `diagram_concept_asset_id uuid N` · `cited_element_ids uuid[] NN` · `display_order smallint NN` · + workflow, + audit. Publish: ≥ 1 panel for `brief`, ≥ 3 for `fully_developed_interactive` [DNX §6.1]; every sentence-level claim maps to a tiered element (editorial check recorded in `reviews`).

**Built (STU-09, third slice, 2026-12-29):** `concept_panels`, without `diagram_concept_asset_id` (concept assets are STU-10), `display_order` (panels keep the order they were written in; `sort_order` orders those of one import) and a workflow status of its own (the concept's counts).

#### `content.concept_evidence_flags` [DB-Proposal, DNM-13; not in the §7.16 count]
`id` PK · `concept_id` NN FK CASCADE · `source_id` NN FK → `staging.sources` · `claim_id` N FK → `claims` (the retired claim; null: a quote is not in the newest copy of the source) · `raised_at` · `resolved_at N` · `resolved_by N` · `resolution_note N` (10–1000 characters, required with `resolved_at`). One open row per concept, source and claim.

**Built (2026-12-30):** two triggers raise the rows and set a published concept to `due_for_review`; a third refuses `published` while one is open.

**Not created as separate tables** (DNX indicative names): `concept_safeguards` → `futures_mitigations`; `concept_foundation_links` → `futures_signals`; `concept_hotspots` → `concept_elements.hotspot_*` (IIA puts "3D node name for hotspots" on elements); `concept_animations` → `concept_assets` (`asset_kind = 'animation_clip'`; IIA lists "animation clips" in concept_assets); `asset_provenance_log` → `concept_assets` provenance columns, versioned per row (`version_no`). See §19 X4.

### 7.9 Schema `content`: case studies and rubrics (9 tables)

> **As built (2026-12-21, first slice):** `content.case_studies` and immutable `content.case_study_versions` hold a case as one public definition and one server-only scoring key; attempts keep their responses. See `supabase/README.md`, "Scored case studies". The tables below remain the target if cases need editing in the Studio.

#### `content.case_studies` [IIA #24; DNX §8.1; PDC]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `slug`, `title` | text | NN | slug UNIQUE |
| `template` | case_template | NN | default `standard` |
| `concept_id` | uuid | N | FK → `speculative_concepts`; CHECK `template <> 'dn_seven_stage' or concept_id is not null or is_flagship_case` |
| `is_flagship_case` | bool | NN | default false (Project Dragonfly uses the template without being a concept challenge [PDC §5]) |
| `civil_setting` | text | NN | [IIA #24] |
| `learner_role` | text | NN | |
| `decision_type` | case_decision_type | NN | |
| `source_basis` | case_source_basis | NN | |
| `aiid_id`, `cset_harm_type`, `gmf_failure_cause` | text | N | CHECK `source_basis <> 'real_incident' or aiid_id is not null` |
| `content_note` | text | N | |
| `skip_route_case_id` | uuid | N | self FK; CHECK `skip_route_case_id <> id`; required at publish when `content_note` is set on a flagship case [PDC §2] |
| `debrief` | text | NN at publish | |
| `fictional_header_text` | text | N | "Fictional case study: people, places and organisations are invented" — required when `source_basis = 'fictionalised'` [DNX §5] |
| `policy_review_status` | check_result | NN | default `pending` [IIA #24] |
| `has_timer` | bool | NN | default false [IA: no timer by default] |
| + workflow, + audit | | | |

No 3D column and no `case_study_*` table can reference `assets_3d` or a `model_3d` concept asset: case studies are text and 2D only [IA; DL90 "case study itself stays text and 2D only"].

#### `content.case_study_stages` [IIA #25; DL81]
`id` PK · `case_study_id` NN FK CASCADE · `stage_no smallint NN CHECK (stage_no between 1 and 10)` · `stage_type stage_type NN` · `title NN` · `situation text NN` · `info_available text NN` · `info_unknown text NN` · `is_decision_point bool NN` · `media_asset_2d_id uuid N` (→ `assets_2d`) or `media_concept_asset_id uuid N` (trigger: kind must be `image_2d`) · `uplift_review_id uuid N` · + audit. UNIQUE `(case_study_id, stage_no)`. Trigger/deferred check: in `dn_seven_stage`, stage *n* has the fixed type (1 discover, 2 foundations, 3 dream, 4 nightmare, 5 safeguards, 6 governance, 7 assessment) and `is_decision_point` is true exactly for 3–6 [DNX §8.1–8.2]; in `standard`, every stage has `stage_type = 'standard_decision'`. Stage-count range for `standard` is checked at publish: **3–6 decision points** (brief §10.1; [Stage 1 reconciliation — proposed], §19 X2).

#### `content.case_study_options` [IIA #26]
`id` PK · `stage_id` NN FK CASCADE · `option_text NN` · `consequence_text text N` (NN at publish: "an option without a consequence" blocks publish) · `trade_off_revealed text N` · `next_stage_id uuid N` (self-case FK, trigger) · `is_gather_or_escalate bool NN default false` · `display_order smallint NN` · + audit. **No `is_correct` column** [IIA #26]. Publish: each decision stage has 3–5 options [IA] and exactly ≥ 1 `is_gather_or_escalate` [DNX §8.1].

#### `content.case_study_items` [DB-Proposal: structured justification items + scoring keys; CPF rule 5]
`id` PK · `stage_id` NN FK CASCADE · `item_kind case_item_kind NN` · `label text NN` · `concept_element_id uuid N` (tier-sort and foundation items) · `display_order smallint NN` · `scoring_key_json jsonb NN` (acceptable-set membership per criterion, polarity `benefit`/`risk` for R7 caps, expected tier, `is_info_hazard_omit`) — **never projected to learners** · `is_held_out bool NN default false` · `item_version int NN default 1` · + audit.

#### `content.case_study_stage_criteria` [IA automated check "stage not mapped to rubric criteria"]
`stage_id` NN · `criterion_code` NN → `rubric_criteria` · PK both.

#### `content.case_study_option_criteria` [IIA #26 "mapped rubric criteria"]
`option_id` NN · `criterion_code` NN · PK both. (Mapping says which criteria an option's *route* evidences, never a correctness value.)

#### `content.case_study_entities` [IA ER "CASE_STUDY involves ENTITY"]
`case_study_id` NN · `entity_id` NN · PK both. Debrief links.

#### `content.rubric_criteria` [IIA; CPF; DNX §8.4]
`code text` PK (CHECK `~ '^R[1-9]$'`) · `name NN` · `primary_competency_id NN` · `secondary_competency_id N` · `challenge_dimension_codes text[] NN default '{}'` · `applies_to_templates case_template[] NN` (R1–R6: both; R7: `{dn_seven_stage}` [DNX §8.4 "may be offered to other templates later"]) · `scoring_note text N` · + audit.

#### `content.rubric_levels` [IIA]
`criterion_code` NN · `level_no smallint NN CHECK (level_no between 1 and 4)` · `level_name text NN CHECK in ('Beginning','Developing','Proficient','Advanced')` · `descriptor text NN` · `exemplar text N` (exemplar reasoning path; NN at publish of any case using it [Brief §15 "rubric with exemplars"]) · + audit. PK `(criterion_code, level_no)`.

### 7.10 Schema `content`: Academy content, competencies and awards (12 tables)

| Table | Key columns | Rules |
|---|---|---|
| `learning_paths` [IIA new] | `id` PK · `slug UNIQUE` · `title` · `path_no smallint UNIQUE` · `primary_competency_ids uuid[]` · + workflow, + audit | 7 seed paths [IA Academy] |
| `modules` [IIA new] | `id` PK · `learning_path_id NN` · `title` · `display_order` · + workflow, + audit | |
| `lessons` [GAP → §20 D13; IA "modules → lessons"] | `id` PK · `module_id NN` · `title` · `body_mdx text` · `linked_entity_ids uuid[]` · `display_order` · + workflow, + audit | Not in IIA list; needed for "lessons (linked to profiles)" |
| `quizzes` [IIA #14] | `id` PK · `module_id N` · `concept_id N` · `purpose quiz_purpose NN` · `title` · `draw_spec_json jsonb N` (held-out draws by competency/level/concept) · `attempt_limit int N` · `attempt_period interval N` · `scoring_rule_version_id NN` → `scoring_rule_versions` · + workflow, + audit | CHECK `(attempt_limit is null) = (attempt_period is null)`; held-out quizzes require `draw_spec_json` |
| `questions` [IIA #15] | `id` PK · `quiz_id N` · `stem NN` · `explanation NN` · `competency_id NN` · `competency_level_id NN` · `challenge_dimension_code N` · `concept_id N` · `is_held_out bool NN` · `item_version int NN default 1` · + workflow, + audit | CHECK `quiz_id is not null or is_held_out` (held-out bank items are drawn, not attached); trigger: `competency_level_id` belongs to `competency_id`; edits to a published item bump `item_version` (trigger) |
| `question_options` [IIA #16] | `id` PK · `question_id NN` · `option_text NN` · `is_correct bool NN` (**hidden**) · `feedback_rationale text NN` · `display_order` · + audit | Publish: ≥ 1 correct option per question |
| `question_claims` [IIA #15 "linked claim IDs"] | `question_id`, `claim_id` PK | Claim status change flags question `due_for_review` |
| `competency_alignments` [IIA new] | `id` PK · `competency_level_id NN` · `framework framework_code NN` · `framework_ref text NN` · `verified_against_official_text bool NN default false` · + audit | CPF caveat: map competence IDs only after reading official texts; public "aligned with" display requires `verified_against_official_text` [DL46] |
| `badges` [IIA #20; DL34] | `id` PK · `code UNIQUE` · `name UNIQUE` · `client_original_name` · `achievement_type_code NN CHECK = 'core_badge'` · `criteria_json NN` · `criteria_narrative NN` · `required_evidence_json NN` · `unlocks_lens_id N` → `learning_lenses` · `ob3_achievement_type text N` · `ob3_alignment_targets jsonb N` · `rule_version int NN` · + workflow, + audit | 8 rows (§15). OB 3.0-ready fields stored but not issued [DL36] |
| `badge_competencies` [IA ER "BADGE requires level in COMPETENCY"] | `badge_id`, `competency_id` PK · `min_level_no smallint N` | |
| `special_achievements` [IIA Rev 2.2; DL82, DL88] | `id` PK · `code UNIQUE` · `name UNIQUE` · `formerly_name` · `subtitle text NN default 'Dreams & Nightmares achievement'` · `plain_description NN` · `achievement_type_code NN CHECK = 'special_achievement'` · `criteria_json NN` · `required_challenge_evidence_json NN` · `recheck_rule_json NN` · `challenge_dimension_codes text[] NN` · `rule_version int NN` · + workflow, + audit | **No lens column and no rank column** (I12). Criteria seeded as "pending calibration" [§19 X3] |
| `scoring_rule_versions` [DB-Proposal; CPF rule 2] | `id` PK · `rule_family text NN` (`quiz_keyed`, `case_structured`, `dn_challenge`, `progression`, `badge`, `special_achievement`) · `version text NN` · `package_version text NN` (`packages/scoring` semver) · `rules_json jsonb NN` (thresholds, caps, intervals) · `effective_from timestamptz NN` · `retired_at N` · + created | UNIQUE `(rule_family, version)`; immutable once referenced (trigger) |

### 7.11 Schema `learning` (16 tables)

All learner tables: `user_id uuid NN` FK → `account.users` **ON DELETE CASCADE** (erasure); no `updated_by` (writes come from definer functions; `created_by` = user or null). Learners cannot INSERT/UPDATE/DELETE any of them directly (RLS), except `saved_items` and `private_notes`, which are user-owned non-score data.

| Table | Key columns | Constraints and notes |
|---|---|---|
| `quiz_attempts` [IIA #17] | `id` PK · `user_id` · `quiz_id` NN · `purpose quiz_purpose NN` (copied) · `served_item_ids uuid[] NN` · `served_option_order jsonb NN` (randomised) · `scoring_rule_version_id NN` · `status text NN CHECK in ('in_progress','submitted','scored','void')` · `started_at`, `submitted_at`, `scored_at` · `score_summary_json jsonb N` | Attempt limit enforced in `submit_quiz_attempt`; index `(user_id, quiz_id, started_at)` |
| `quiz_answers` [IIA #18] | `id` PK · `attempt_id` NN CASCADE · `question_id` NN · `item_version int NN` · `selected_option_ids uuid[] NN` · `confidence_rating smallint N CHECK between 1 and 5` · `is_correct bool N` (server) · `scored_at N` | UNIQUE `(attempt_id, question_id)`; confidence scale [GAP → §20 D12] |
| `case_study_attempts` [IIA #27] | `id` PK · `user_id` · `case_study_id` NN · `case_version_id NN` → `editorial.profile_versions` (pins the published version) · `path_stage_ids uuid[] NN default '{}'` · `status text CHECK in ('in_progress','completed','abandoned','scored')` · `started_at`, `completed_at`, `scored_at` · `skipped_via_content_note bool NN default false` | Step log is `case_study_responses` ordered by `responded_at` |
| `case_study_responses` [IIA #27 new] | `id` PK · `attempt_id` NN CASCADE · `stage_id` NN · `option_id N` · `selected_item_ids uuid[] NN default '{}'` · `tier_assignments_json jsonb N` · `ranking_json jsonb N` · `confidence_rating smallint N` · `free_text text N` (formative, unscored, CHECK length ≤ 4000) · `responded_at NN` | UNIQUE `(attempt_id, stage_id)`; CHECK option belongs to stage (trigger) |
| `rubric_scores` [IIA #27 new; DNX §8.4] | `id` PK · `attempt_id` NN CASCADE · `user_id` NN (denormalised for RLS) · `criterion_code` NN · `level_no smallint NN CHECK between 1 and 4` · `cap_applied rubric_cap NN default 'none'` · `challenge_dimension_code N` · `stage_id N` · `scoring_rule_version_id NN` · `evidence_json jsonb NN` · `scored_at NN` | CHECK `cap_applied = 'none' or level_no <= 2` (caps are "at Developing") [DNX §8.4]; UNIQUE `(attempt_id, criterion_code, coalesce(stage_id, '0…0'))` |
| `competency_evidence` [IIA new] | `id` PK · `user_id` · `competency_id NN` · `competency_level_id NN` · `challenge_dimension_code N` · `source_kind evidence_source_kind NN` · `source_id uuid NN` · `is_held_out bool NN` · `scoring_rule_version_id NN` · `item_version int N` · `status evidence_status NN default 'provisional'` · `recheck_due_at N` · `confirmed_at N` · `created_at` | CHECK `status <> 'confirmed' or confirmed_at is not null`; CHECK practice items never confirm: `is_held_out or source_kind in ('rubric_score','contribute_artefact')` [CPF rule 3]; Contribute-level rows require `source_kind = 'contribute_artefact'` (trigger checks level) [CPF rule 6] |
| `user_progress` [IIA #28] | `user_id`, `competency_id` PK · `confirmed_level_no smallint NN default 0 CHECK between 0 and 4` · `partial_points smallint NN default 0 CHECK between 0 and 24` · `dimension_score smallint GENERATED ALWAYS AS (confirmed_level_no*25 + partial_points) STORED` · `computed_at NN` · `rule_version_id NN` | CHECK `confirmed_level_no < 4 or partial_points = 0`. Never decreases `confirmed_level_no` (trigger; CPF rule 7). Overall score is **not stored**: computed on read by `learning.my_overall_score()` from weights, visible only to the owner [CPF] |
| `retrieval_schedule` [IIA new] | `id` PK · `user_id` · `competency_id N` · `competency_level_id N` · `badge_id N` · `special_achievement_id N` · `kind retrieval_kind NN` · `first_pass_at NN` · `due_at NN` · `status retrieval_status NN default 'scheduled'` · `resolved_at N` | CHECK `kind <> 'recheck_7d' or due_at >= first_pass_at + interval '7 days'` (value from `scoring_rule_versions`; 7 days per CPF); CHECK `num_nonnulls(competency_level_id, badge_id, special_achievement_id) >= 1` |
| `user_ranks` [DB-Proposal; ranks must be server-written] | `id` PK · `user_id` · `progression_level_id NN` · `awarded_at NN` · `rule_version_id NN` · `evidence_summary_json NN` | UNIQUE `(user_id, progression_level_id)`; append-only; current rank = highest `level_no` (ranks persist, CPF rule 7) |
| `user_badges` [IIA #21] | `id` PK · `user_id` · `badge_id NN` · `competency_level_no smallint N` (display "Sensing & Perception · Apply") · `evidence_ids uuid[] NN` (→ `competency_evidence`, validated by trigger) · `rule_version int NN` · `awarded_at NN` | UNIQUE `(user_id, badge_id, coalesce(competency_level_no,0))`; CHECK `cardinality(evidence_ids) >= 1` |
| `user_special_achievements` [IIA Rev 2.2] | `id` PK · `user_id` · `special_achievement_id NN` · `evidence_ids uuid[] NN` · `rubric_score_ids uuid[] NN` · `rule_version int NN` · `awarded_at NN` | UNIQUE `(user_id, special_achievement_id)`; CHECK `cardinality(evidence_ids) >= 1`. **Server-written only** [IIA] |
| `user_unlocks` [IIA #23] | `user_id`, `learning_lens_id` PK · `unlocked_by_badge_award_id uuid NN` → `user_badges` · `unlocked_at NN` | FK guarantees an unlock always comes from a core badge (never from a special achievement) |
| `saved_items` [GAP → §20 D13; IA Profile] | `id` PK · `user_id` · `target_kind content_kind NN` · `target_id NN` · `saved_at NN` | Private; UNIQUE `(user_id, target_kind, target_id)` |
| `private_notes` [GAP → §20 D13; IA Profile] | `id` PK · `user_id` · `target_kind N` · `target_id N` · `body text NN CHECK length ≤ 10000` · + audit | Visible only to the author (not U2U) [U18 B7] |
| `contribute_artefacts` [GAP → §20 D13; CPF rule 6] | `id` PK · `user_id` · `competency_id NN` · `artefact_kind text NN CHECK in ('explainer','evidence_note','safety_case_outline','decision_memo','scenario_analysis','correction')` · `body text NN` · `submitted_at NN` · `status text CHECK in ('submitted','in_review','accepted','not_accepted')` | Submitted to staff only (user-to-provider); never displayed to other users [CPF] |
| `artefact_reviews` [GAP; CPF rule 6] | `id` PK · `artefact_id NN` CASCADE · `reviewer_id NN` · `criterion_levels_json NN` · `decision text NN` · `is_tiebreak bool NN default false` · `reviewed_at NN` | UNIQUE `(artefact_id, reviewer_id)`; reviewer ≠ artefact owner (CHECK via trigger); rank-5 decisions need two reviewers, third on disagreement [CPF rule 6] |

### 7.12 Schema `editorial` (8 tables)

#### `editorial.staff_roles` [IIA new]
`id` PK · `user_id NN` → `account.users` RESTRICT · `role staff_role NN` · `capabilities staff_capability[] NN default '{}'` · `granted_by NN` · `granted_at NN` · `revoked_at N` · `revoked_by N` · + audit. Partial UNIQUE `(user_id) where revoked_at is null` (one active role per person). CHECK `revoked_at is null or revoked_by is not null`. Only admins insert/update (RLS); a trigger prevents an admin revoking the last active admin.

#### `editorial.reviews` [IIA #30]
| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | uuid | NN | PK |
| `target_kind`, `target_id` | content_kind, uuid | NN | polymorphic target (validated by trigger) |
| `target_version_hash` | text | NN | sha256 of the target's canonical JSON at review time; a later edit invalidates the approval |
| `review_stage` | review_stage | NN | |
| `decision` | review_decision | NN | |
| `reviewer_kind` | text | NN | CHECK in (`staff`,`external`) |
| `reviewer_id` | uuid | N | staff reviewer; CHECK `reviewer_kind <> 'staff' or reviewer_id is not null` |
| `external_reviewer_name`, `external_reviewer_role` | text | N | e.g. protective-security practitioner [PDC §11]; CHECK `reviewer_kind <> 'external' or external_reviewer_role is not null` |
| `checklist_json` | jsonb | NN | checklist results (information-hazard, uplift prompts 1–4, imagery rules I1–I10, Dragonfly §8 checklist) |
| `new_rank` | claim_rank | N | claim reviews [RED] |
| `notes` | text | N | |
| `decided_at` | timestamptz | NN | |
| + created | | | append-only |

Constraint triggers: `second_approval` decisions require `reviewer_id` with the `senior_editor` role (exact match; Stage 1 reconciliation — admin alone does not qualify) and ≠ the latest `editorial` approver and ≠ the target's `created_by` and ≠ the `policy` reviewer on the same hash [Brief §11.2 #6; DL27; #DL101, approved 2026-12-10]; `policy`/`uplift_test` require capability `policy_review`, and a `policy` reviewer cannot be the recorded `second_approval` reviewer on the same hash (checked in both directions, whichever review is recorded first); `asset` requires `asset_review`; `creation_approval` requires `creation_approval`. Uplift decisions `fail` or `unsure` escalate (return to draft) [DNX §10].

#### `editorial.profile_versions` [IIA #11; RED] — append-only
`id` PK · `content_kind NN` · `content_id NN` · `version_no int NN` · `snapshot_json jsonb NN` (canonical rendered content) · `snapshot_sha256 text NN` · `claim_ids uuid[] NN default '{}'` · `claim_ranks jsonb NN default '{}'` · `approval_review_ids uuid[] NN` · `created_at`, `created_by`. UNIQUE `(content_kind, content_id, version_no)`. UPDATE/DELETE revoked from every role (and blocked by trigger). Generalised from RED (entity profiles only) to every publishable kind [DB-Proposal; §20 D5].

#### `editorial.publication_events` [IIA #11; RED] — append-only
`id` PK · `profile_version_id NN` · `event_kind text NN CHECK in ('publish','rollback','withdraw','supersede')` · `published_by NN` · `second_approver_id N` · `change_summary text NN` · `rollback_of uuid N` (self FK) · `cache_tags text[] NN` (static page cache invalidation) · `created_at`. CHECK `event_kind <> 'rollback' or rollback_of is not null`.

#### `editorial.change_events` [IIA #11] — append-only
`id bigint generated always as identity` PK (high volume) · `occurred_at NN` · `event_source text NN CHECK in ('db_trigger','research_engine')` · `schema_name`, `table_name` NN · `row_id uuid NN` · `operation text CHECK in ('insert','update','delete','status_change','source_changed')` · `changed_columns text[] N` · `old_values_json jsonb N` · `new_values_json jsonb N` · `actor_id uuid N` · `actor_role text NN` · `source_id uuid N` · `old_snapshot_id`, `new_snapshot_id` N · `diff_summary text N`. Range-partitioned by month on `occurred_at` [DB-Proposal]. Covers both RED's `change_event` (source hash change, written by trigger on `staging.source_snapshots`) and the row-level audit trail of content/editorial tables. Learner tables are **not** audited here (they contain personal data and are erased on request; their own rows are append-only records). Error reports are logged by their own trigger, `editorial.record_error_report_change()`, without the text, page, note or reporter (2026-12-31).

#### `editorial.corrections` [IIA new; DL38]
`id` PK · `target_kind`, `target_id` NN · `corrected_version_id NN` → profile_versions · `superseding_version_id N` · `summary_public text NN` · `error_report_id uuid N` · `logged_at NN` · + audit. Public via `public.corrections_log` [Brief §11.2 #7].

#### `editorial.error_reports` [GAP → §20 D13; IA "Report an error" (user-to-provider)]
`id` PK · `reporter_user_id uuid N` (SET NULL on erasure) · `target_kind`, `target_id` NN · `body text NN CHECK length ≤ 4000` · `status text CHECK in ('new','triaged','actioned','declined')` · `handled_by N` · + audit. Learners may INSERT only (RLS) and SELECT their own; never visible to other users.

#### `editorial.policy_parameters` [DB-Proposal]
`key text` PK · `value_json NN` · `rationale NN` · `source_ref NN` (e.g. "DL26 B4") · + audit. Tunable numbers: B4 balance ratios, re-verification half-lives (6/12/36 months), age-screen token lifetime, attempt limits default. Admin-only writes.

### 7.13 Schema `staging` (10 tables)

`research_service` may INSERT/UPDATE these (except where stated) and SELECT them; editors may SELECT all and UPDATE review fields. Nothing in `staging` is public except via the projections in `public.claim_sources` (§9.3).

| Table | Key columns | Constraints and notes |
|---|---|---|
| `agents` [IIA; RED PROV] | `id` PK · `kind agent_kind NN` · `name NN` · `model_version N` · `user_id N` (human editors) · + created | UNIQUE `(kind, name, coalesce(model_version,''))` |
| `activities` [IIA; RED] | `id` PK · `kind activity_kind NN` · `agent_id NN` · `prompt_version N` · `input_snapshot_id N` · `started_at NN` · `ended_at N` · `budget_spent numeric N` · `token_usage int N` · + created | CHECK `ended_at is null or ended_at >= started_at`; LLM activities require `model_version` and `prompt_version` [RED guardrail 8] |
| `discovery_leads` [IIA #31] | `id` PK · `url N` · `query N` · `topic NN` · `origin text CHECK in ('scheduled','manual_request')` · `priority smallint NN` · `budget_class text NN` · `budget_spent numeric NN default 0` · `status text CHECK in ('queued','fetching','done','failed','budget_exhausted')` · `requested_by N` · `discovered_at NN` · + audit | Queue table; index `(status, priority desc, discovered_at)`; `FOR UPDATE SKIP LOCKED` worker pattern; pg_cron enqueue-only [TF] |
| `gap_records` [IIA new] | `id` PK · `topic NN` · `reason text CHECK in ('budget_exhausted','blocked_source','not_found','snippet_only')` · `lead_id N` · `resume_after N` · `resolved_at N` · + created | Feed the Observatory "coverage and gaps" [IA] |
| `sources` [IIA #9] | `id` PK · `url text NN` · `url_normalised text NN UNIQUE` · `publisher text N` · `title N` · `origin_group_id uuid N` (syndication grouping) · `tier source_tier NN` · `published_at N` · `is_state_linked_media bool NN default false` · + audit | [Brief §11.2 #9] state-linked label |
| `source_snapshots` [IIA new] — **immutable** | `id` PK · `source_id NN` · `retrieved_at NN` · `fetch_mode fetch_mode NN` · `http_etag N` · `http_last_modified N` · `content_sha256 text NN` · `normalised_text text N` · `archived_url N` · `prov_was_generated_by NN` → activities · + created | UPDATE/DELETE revoked; UNIQUE `(source_id, content_sha256)`; AFTER INSERT trigger compares with the previous snapshot of the same source and, when the hash differs, appends an `editorial.change_events` row (`event_source = 'research_engine'`, `operation = 'source_changed'`) and flags dependent claims for review [RED stage 7] |
| `entity_mentions` [IIA new] | `id` PK · `snapshot_id NN` · `mention_text NN` · `resolution_key N` · `resolved_entity_id N` · `method merge_method N` · `score numeric N` · + created | |
| `merge_candidates` [IIA new] | `id` PK · `a_entity_id NN` · `b_entity_id NN` · `method merge_method NN` · `score numeric N` · `status text CHECK in ('pending','merged','rejected','deferred')` · `reviewer_id N` · `decided_at N` · + audit | CHECK `a_entity_id < b_entity_id` (canonical pair); "fuzzy matches never merge automatically": CHECK `status <> 'merged' or reviewer_id is not null` [RED] |
| `claim_proposals` [DB-Proposal; RED stage 4 `claim (status proposed)`] | Same value columns as `content.claims` (entity, property, value, unit, raw text, qualifiers, suggested evidence class, computed confidence) · `proposal_status text CHECK in ('proposed','rejected_validator','in_review','accepted','rejected','deferred')` · `rejection_reason N` · `conflict_hint_json N` · `promoted_claim_id N` · `prov_was_generated_by NN` · + audit | The LLM's suggested evidence class is advisory; the promoted claim's class is assigned by rule [RED guardrail 4]. Rejected-by-validator rows go to log status, never to review [RED stage 5] |
| `claim_proposal_references` | `id` PK · `proposal_id NN` CASCADE · `snapshot_id NN` · `quote_verbatim NN` · `quote_char_start`, `quote_char_end` NN · `quote_verified bool NN` · `locator N` | Proposals with no verified quote are auto-rejected (`rejected_validator`) [RED guardrail 1] |

Promotion is the only path into `content`: `editorial.accept_claim_proposal(proposal_id, edits jsonb, rank claim_rank)` (SECURITY DEFINER, editor) creates the `content.claims` + `claim_references` rows with `status = 'in_review'`, writes a `reviews` row, and links back. Merge decisions use `editorial.decide_merge(candidate_id, decision)`.

### 7.14 Schema `ops` (6 tables)

| Table | Key columns | Notes |
|---|---|---|
| `observatory_snapshots` [IIA new] | `id` PK · `snapshot_on date NN` · `metric_key text NN` · `dimension_json jsonb NN default '{}'` (e.g. category, observatory column) · `numerator bigint NN` · `denominator bigint NN` · `coverage_from date NN` · `coverage_to date NN` · `budget_note text N` · `definition_version text NN` · `job_run_id N` · + created | CHECK `denominator >= numerator and denominator > 0`; UNIQUE `(snapshot_on, metric_key, dimension_json)`; "counts with denominators and coverage date" [Brief §11.3]. Metric definitions read only `content.entities`/`claims`/`editorial` tables, never concepts [DNX §12] |
| `job_runs` [DB-Proposal] | `id` PK · `job_name NN` · `started_at NN` · `ended_at N` · `status text CHECK in ('running','succeeded','failed')` · `rows_affected int N` · `error_text N` | Complements `cron.job_run_details` |
| `child_use_signals` [U18 B6; DL08] | `id` PK · UNIQUE `(signal_on, signal_kind)` · `signal_on date NN` · `signal_kind text NN CHECK in ('failed_age_screens','underage_complaint','usage_pattern','support_contact','account_removed_underage')` · `count int NN` · `note text N` · `reviewed_by N` · `reviewed_at N` | **Aggregates only, no user IDs**; feeds the LTBA record |
| `analytics_events` [GAP → §20 D13; Stage 1 reconciliation — proposed; screen_map §1.2, SM-4] | `id bigint identity` PK · `occurred_on date NN` · `event_name text NN` (allow-listed in `packages/content-schema`) · `route_template text NN` (e.g. `/universe/[slug]`, never a raw URL with query) · `properties_json jsonb NN default '{}'` (allow-listed keys only) · `session_hash text N` (a hash of a **random** per-tab session ID that rotates at least daily; **never derived from user agent, HTTP headers or IP** (no device-property fingerprinting, revision 2.6, #DL163); **no user ID, no IP**) | First-party store relying on PECR Sch. A1 para. 5 (statistical purposes; disclosed in the privacy notice; objection honoured: no events are sent after an opt-out); "cookieless" alone is not treated as outside PECR [#DL163]; written only by a rate-limited server action; never joined to `account`/`learning`; raw rows purged after 30 days [GAP → §20 D9], daily aggregates kept with a minimum cell size of 10. Not readable by `anon`/`authenticated`; staff read aggregates via RPC |
| `rate_limits` [GAP → §20 D13; Stage 1 reconciliation — proposed; architecture_overview §9.1] | `bucket_key text` PK (e.g. `export:{user_id}`, `report_error:{hashed ip}`) · `tokens numeric NN` · `refilled_at timestamptz NN` | Token buckets for attempt submission, error reports, DP complaints, export, delete and age-screen retry; written only by definer functions; rows expire after 24 h idle (cron purge) |
| `underage_account_removals` [U18 B6] | `id` PK · `removed_on date NN` · `reason_code text NN` · `decided_by NN` · `signal_id N` | No user identifiers retained after removal [DB-Proposal; §20 D10] |

### 7.15 Schema `public` (views and RPC wrappers; no tables)

| View | Base | Projection rule |
|---|---|---|
| `public.robots` [IIA #3] | `entities` where `kind = 'robot'` and published | header fields, maturity label, deployment status, last verified; never a score |
| `public.evidence_profiles` | entities + latest `profile_versions.snapshot_json` | renders from the immutable version, not live rows [IA] |
| `public.published_claims` | `claims` where `status = 'published' and rank = 'preferred'` [RED] | evidence class, band, last verified, `show_unverified_label` |
| `public.claim_sources` | `claim_references` ⋈ `source_snapshots` ⋈ `sources` for published claims | publisher, title, URL, published/retrieved dates, fetch mode ("read in full" / "seen as search summary only"), archived URL, verbatim quote; **not** `normalised_text` |
| `public.open_conflicts` | `conflict_sets` (open) for published entities | both values with sources and dates |
| `public.autonomy_profiles`, `public.profile_sections`, `public.robot_capabilities`, `public.capability_graph` | respective tables, published | |
| `public.futures_articles` | futures tables, published | label bar, signals with inherited maturity/evidence class |
| `public.concepts`, `public.concept_elements`, `public.concept_perspectives`, `public.concept_media`, `public.human_safeguards`, `public.technology_foundations` | concept tables, published | every row carries the constant `fiction_label = 'SPECULATIVE CONCEPT — FICTIONAL'`; tier chip; "Projected from" |
| `public.case_studies`, `public.case_stages`, `public.case_options`, `public.case_items` | published case tables | **omits** `scoring_key_json`; options without any correctness field |
| `public.quiz_items` | published practice questions + options | **omits** `is_correct`; held-out items are never listed (served only by `start_quiz_attempt`) |
| `public.competency_framework`, `public.ranks`, `public.badges`, `public.special_achievements`, `public.lenses` | definitions | criteria narratives shown publicly ("learners see exactly what is being judged") [IA] |
| `public.observatory_latest` | `ops.observatory_snapshots` latest per metric | always with denominator and coverage dates |
| `public.corrections_log` | `editorial.corrections` | public summary only |
| `public.search_catalogue(q text)` (function) | §13 | results grouped: robots/entities; "Speculative concepts (fictional)" never mixed [DNX §5] |
| `public.my_*` (security_invoker views) | `learning`/`account` own rows | `my_progress`, `my_badges`, `my_achievements`, `my_rank`, `my_unlocks`, `my_attempts`, `my_settings` |

Lens gating: views never filter safety, limitation (A6), safety mechanisms (A7) or uncertainty (A8) by unlocks; lens-only content (extra annotation sets) is joined only for users with a matching `user_unlocks` row [Brief §10.5].

### 7.16 Table count by schema

| Schema | Tables | Of which named in IIA (authoritative list + Rev 2.2 sketch) | Added here (marked [DB-Proposal] / [GAP] in §7) |
|---|---|---|---|
| `account` | 5 | 2 (`users`, `user_profiles`; IIA puts the age-screen record on `users`) | `age_screen_records` (IIA's age-screen record, normalised into its own table), `data_subject_requests`, `consent_records` (Stage 1 reconciliation) |
| `content` | 62 | 47 | `conflict_set_members`, `autonomy_assessment_claims`, `editorial_section_claims`, `robot_capability_claims`, `signposting_resources`, `concept_element_extrapolations`, `concept_panels`, `case_study_items`, `case_study_stage_criteria`, `case_study_option_criteria`, `case_study_entities`, `lessons`, `question_claims`, `badge_competencies`, `scoring_rule_versions` (15) |
| `learning` | 16 | 11 | `user_ranks`, `saved_items`, `private_notes`, `contribute_artefacts`, `artefact_reviews` |
| `editorial` | 8 | 6 (`staff_roles`, `reviews`, `profile_versions`, `publication_events`, `change_events`, `corrections`) | `error_reports`, `policy_parameters` |
| `staging` | 10 | 8 (`agents`, `activities`, `discovery_leads`, `gap_records`, `sources`, `source_snapshots`, `entity_mentions`, `merge_candidates`) | `claim_proposals`, `claim_proposal_references` (IIA's "proposed `claims`") |
| `ops` | 6 | 1 (`observatory_snapshots`) | `job_runs`, `child_use_signals`, `underage_account_removals`, `analytics_events`, `rate_limits` (last two: Stage 1 reconciliation) |
| `public` | 0 (≈ 30 views + RPC wrappers) | — | — |
| **Total** | **107** | **75** | **32** |

IIA's "about sixty revised" tables become 107 here mainly because many-to-many links that IIA describes as array fields ("claim refs", "claim_ids[]") are normalised into junction tables for FK integrity and change propagation, and because D&N, Profile and Contribute features need tables IIA does not list. Deferred and not created: `badge_assertions` (OB 3.0, DL36) and `leaderboard_entries` (removed, DL12).

---

## 8. Cross-table integrity: triggers and constraint triggers

| Trigger / constraint | On | Behaviour | Invariant |
|---|---|---|---|
| `util.set_audit_columns()` | every mutable table, BEFORE INSERT/UPDATE | sets `created_*`/`updated_*`; blocks client-supplied values | §2.4 |
| `util.record_change_event()` | content, editorial (except append-only), staging review fields; AFTER INSERT/UPDATE/DELETE | appends to `editorial.change_events` with changed columns and old/new JSON (large text columns hashed, not copied) | I10 |
| `tg_*__status_guard` | all `+ workflow` tables | raises unless `current_setting('app.workflow_txn', true) = 'on'` (set only inside `transition_status`/`publish_entity`) | I1 |
| `tg_*__append_only` | `profile_versions`, `publication_events`, `change_events`, `reviews`, `source_snapshots`, `user_ranks`, `scoring_rule_versions` (once referenced) | raises on UPDATE/DELETE | I10 |
| `tg_assets_3d__no_3d_on_sensitive` | `content.assets_3d` BEFORE INSERT/UPDATE | rejects link to an entity with an active `sensitive_system_no_3d` flag | I4 |
| `tg_content_policy_flags__no_3d_on_sensitive` | `content.content_policy_flags` BEFORE INSERT | rejects setting the flag while a live 3D asset is linked | I4 |
| `tg_claims__publish_requires_verified_quote` (deferred) | `content.claims` | approved/published ⇒ ≥ 1 verified reference | I2 |
| `tg_claim_references__verify_quote` | `content.claim_references`, `staging.claim_proposal_references`, `content.concept_elements` | sets `quote_verified` by substring match against the snapshot | I2, I5 |
| `tg_claims__flag_dependents` | `content.claims` AFTER UPDATE OF status, rank | sets dependants (futures articles, concepts, questions, autonomy assessments) to `due_for_review`. Built for concepts only (`tg_claims__flag_concepts`, `tg_source_snapshots__flag_concepts`; DNM-13, 2026-12-30) | DNX §6.4; DNF |
| `tg_concept_elements__he_requires_basis` (deferred) | `content.concept_elements` | published HE ⇒ ≥ 1 RDC/ED basis | I5 |
| `tg_speculative_concepts__default_flags` | AFTER INSERT | adds `fictional_concept` + `second_approval_required` | DNX §3.1 |
| `tg_concept_assets__default_flags` | AFTER INSERT | adds `fictional_concept`; `ai_generated_media` when AI | IIA Rev 2.2 |
| `tg_case_study_stages__template_shape` (deferred) | `content.case_study_stages` | enforces the 7-stage type order for `dn_seven_stage` | DL81 |
| `tg_competencies__weights_sum_100` (deferred) | `content.competencies` | Σ weight = 100 | DL31 |
| `tg_user_progress__no_downgrade` | `learning.user_progress` | `confirmed_level_no` never decreases | CPF rule 7 |
| `tg_reviews__second_approver_independent` | `editorial.reviews` | second approver ≠ editorial approver ≠ author ≠ policy reviewer (#DL101); role/capability checks | I1 |
| `tg_auth_users__create_account` | `auth.users` AFTER INSERT | requires a passed, unclaimed, fresh age screen; creates `account.users` + `user_profiles` | I11 |
| `tg_source_snapshots__detect_change` | `staging.source_snapshots` AFTER INSERT | appends `change_events` (`source_changed`) when hash differs; flags dependent claims | RED stage 7 |
| `tg_staff_roles__keep_one_admin` | `editorial.staff_roles` | prevents removing the last active admin | ops safety |

---

## 9. Row Level Security policy matrix

### 9.1 Legend

| Code | Meaning |
|---|---|
| `S(P)` | Select **published rows only**, and only through `public` views (owned by `pub_view_owner`); no direct grant on the base table |
| `S(O)` / `U(O)` / `I(O)` / `D(O)` | Own rows only (`user_id = (select auth.uid())`) |
| `S` / `I` / `U` / `D` | All rows |
| `D(d)` | Delete only rows that have never been published (`published_version_id is null`) |
| `F:name` | Only through the named SECURITY DEFINER function (no table grant for that operation) |
| `T` | Written only by trigger |
| `—` | No access (no grant and no policy) |

Status changes (`status` column) are never a plain `U`: they always go through `F:transition_status` / `F:publish_entity`, whatever the matrix says for other columns. `editor` rights are inherited by `senior_editor`, and both by `admin`, unless a stricter cell is shown. Policies use `(select auth.uid())` and `(select util.has_staff_role(...))` so the planner evaluates them once per statement (Supabase RLS performance guidance).

### 9.2 Matrix (cells: anon · learner · editor · senior_editor · admin · research_service)

| Schema.table | anon | learner | editor | senior_editor | admin | research_service |
|---|---|---|---|---|---|---|
| **account** | | | | | | |
| `users` | — | S(O); U: F:delete_my_account | — | — | S; U(status) | — |
| `user_profiles` | — | S(O) U(O) | — | — | S | — |
| `age_screen_records` | F:record_age_screen | S(O); F:record_age_screen | — | — | S (aggregate review) | — |
| `data_subject_requests` | F:submit_dp_complaint | S(O); F:export_my_data / F:delete_my_account / F:submit_dp_complaint / F:request_erasure | — | — | S I U (via F:log_dp_request, F:update_dp_request) | — |
| **content — lookups** (`maturity_labels`, `deployment_statuses`, `classification_tiers`, `robot_categories`, `competencies`, `competency_levels`, `challenge_dimensions`, `achievement_types`, `progression_levels`, `learning_lenses`) | S(P) | S(P) | S | S | S I U | — (reads via `staging` resolution views only) |
| **content — catalogue & evidence** (`entities`, `entity_aliases`, `entity_relations`, `entity_categories`, `claims`, `claim_references`, `conflict_sets`, `conflict_set_members`) | S(P) | S(P) | S I U D(d); `claims` I also via F:accept_claim_proposal | + approve claim reviews | S I U D(d) | — (reads `staging.entity_resolution_index`, `staging.published_claim_index`) |
| **content — profile attributes** (`autonomy_assessments`, `autonomy_assessment_claims`, `profile_editorial_sections`, `editorial_section_claims`) | S(P) | S(P) | S I U D(d) | same | same | — |
| **content — connections** (`capability_nodes`, `capability_edges`, `robot_capabilities`, `robot_capability_claims`) | S(P) | S(P) | S I U D(d) | same | same | — |
| `content_policy_flags` | S(P) (only `content_note`, `fictional_concept`, `ai_generated_media`, `policy_level_only` projected) | same as anon | S I U (cannot clear any flag, STU-11) | S I U (may clear flags, not concept defaults) | S I U | — |
| `asset_licences` | S(P) (attribution, SPDX, fidelity only) | S(P) | S I U D(d) | same | same | — |
| `assets_3d`, `assets_2d` | S(P) | S(P) | S I U D(d) (asset_review capability to set checks) | same | same | — |
| `concept_assets` | S(P) | S(P) | S I U D(d) (asset_review capability to set checks) | same | same | — |
| `signposting_resources` | S(P) | S(P) | S I U D(d) | same | same | — |
| **content — D&N** (`futures_articles`, `futures_labels`, `futures_signals`, `futures_mitigations`, `speculative_concepts`, `concept_perspectives`, `concept_elements`, `concept_element_extrapolations`, `concept_panels`) | S(P) | S(P) | S I U D(d); concept creation via F:propose_concept | same; creation approval needs `creation_approval` capability | same | — |
| **content — cases** (`case_studies`, `case_study_stages`, `case_study_options`, `case_study_stage_criteria`, `case_study_option_criteria`, `case_study_entities`, `rubric_criteria`, `rubric_levels`) | S(P) | S(P) | S I U D(d) | same | same | — |
| `case_study_items` | S(P) **without `scoring_key_json`** | same as anon | S I U D(d) | same | same | — |
| **content — Academy** (`learning_paths`, `modules`, `lessons`, `quizzes`, `question_claims`, `competency_alignments`, `badges`, `badge_competencies`, `special_achievements`) | S(P) | S(P) | S I U D(d) (`learning_design` capability for items, badges) | same | same | — |
| `questions`, `question_options` | S(P) practice items **without `is_correct`**; held-out items never | same as anon; held-out served only via F:start_quiz_attempt | S I U D(d) | same | same | — |
| `scoring_rule_versions` | — | — | S | S | S I | — |
| **learning** (`quiz_attempts`, `quiz_answers`, `case_study_attempts`, `case_study_responses`) | — | S(O); I/U only via F:start_* / F:submit_* | — | — | F:admin_learner_lookup (logged) | — |
| `rubric_scores`, `competency_evidence`, `user_progress`, `retrieval_schedule`, `user_ranks`, `user_badges`, `user_special_achievements`, `user_unlocks` | — | S(O) only; **no I/U/D** (written by F:apply_score_result, F:award_badges, F:compute_progression) | — | — | F:admin_learner_lookup (logged) | — |
| `saved_items`, `private_notes` | — | S(O) I(O) U(O) D(O) | — | — | — (support only via DSR export) | — |
| `contribute_artefacts` | — | S(O); I via F:submit_artefact | S U(status) with `artefact_review` capability | same | S | — |
| `artefact_reviews` | — | S(O) (reviews of own artefacts, reviewer identity hidden) | S I with `artefact_review` capability (not own artefacts) | same | S | — |
| **editorial** | | | | | | |
| `staff_roles` | — | — | S(own row) | S(own row) | S I U | — |
| `reviews` | — | — | S; I via F:record_review | S; I via F:record_review (incl. `second_approval`) | S | — |
| `profile_versions`, `publication_events` | S(P) (via `public.evidence_profiles`, history pages) | S(P) | S; I only via F:publish_entity | S; F:publish_entity, F:rollback_publication | S | — |
| `change_events` | — | — | S | S | S | T only (via snapshot trigger) |
| `corrections` | S(P) | S(P) | S I U | same | same | — |
| `error_reports` | F:report_error (rate-limited) | I via F:report_error; S(O) | S U(status) | same | S U D | — |
| `policy_parameters` | — | — | S | S | S I U | — |
| **staging** | | | | | | |
| `agents`, `activities` | — | — | S | S | S | S I (U `ended_at`, `budget_spent` on own activities) |
| `discovery_leads` | — | — | S I (manual requests) U(priority) | same | S I U D | S I U |
| `gap_records` | — | — | S U(resolved) | same | S U D | S I U |
| `sources` | S(P) projected via `public.claim_sources` | same | S I U | same | S I U | S I U |
| `source_snapshots` | S(P) projected (no `normalised_text`) | same | S I (manual snapshot) | same | S I | S I (no U/D: immutable) |
| `entity_mentions` | — | — | S U(resolution) | same | S | S I U |
| `merge_candidates` | — | — | S; decisions via F:decide_merge | same | S | S I (status stays `pending`) |
| `claim_proposals`, `claim_proposal_references` | — | — | S U(review fields); F:accept_claim_proposal | same | S | S I U (not `proposal_status` beyond `rejected_validator`) |
| **ops** | | | | | | |
| `observatory_snapshots` | S(P) via `public.observatory_latest` | same | S | S | S | — |
| `job_runs` | — | — | S | S | S | — |
| `child_use_signals` | — | — | — | S | S I U | — |
| `underage_account_removals` | — | — | — | S | S I (via F:remove_underage_account) | — |

### 9.3 Notes on specific policies

1. **Published-content views.** Each `public` view filters `status = 'published'` (claims: `status = 'published' and rank = 'preferred'`) and is owned by `pub_view_owner`, whose base-table policies also restrict to published rows. Anonymous-session pages must never cache learner data: `my_*` views are `security_invoker = true`, used only in dynamic (uncached) routes [TF risk 4; Brief §14].
2. **`is_anonymous` learners.** Anonymous sign-in sessions are full `learner`s only after the age screen (the account trigger requires it). Policies that would grant anything beyond own-row reads check `(auth.jwt()->>'is_anonymous')::bool is not true` where a verified email is needed (none in the MVP; reserved for future OB 3.0 issuance) [TF].
3. **`research_service` read path.** The role has `USAGE` on `staging` only. Entity resolution and change comparison read two definer-owned views in `staging`: `entity_resolution_index` (entity id, resolution key, aliases, kind — no drafts' editorial text) and `published_claim_index` (claim id, entity id, property, value hash, snapshot id). This keeps "staging only" literal while letting stages 3 and 7 work [RED].
4. **Scoring writes.** `scoring_service` can execute only `learning.get_scoring_bundle`, `learning.apply_score_result`, `learning.award_badges`, `learning.compute_progression`. No role, including `admin`, has a direct INSERT/UPDATE policy on score tables.
5. **Staff never see learner rows by default.** `admin_learner_lookup()` exists for support and DSRs, requires a reason string and writes an audit row to `editorial.change_events` (`table_name = 'admin_access'`).

---

## 10. Server-side functions

All functions below are `SECURITY DEFINER`, `SET search_path = ''` (fully qualified names inside), owned by a dedicated NOLOGIN owner role per schema, with `REVOKE EXECUTE … FROM public` and explicit grants. Each validates `auth.uid()` and role first. Learner-facing ones have thin wrappers in `public` so they appear in the Data API.

### 10.1 Identity and privacy

| Function | Signature | Behaviour |
|---|---|---|
| `account.record_age_screen` | `(p_date_of_birth date, p_screen_version text, p_terms_version text, p_client_hint text) returns table (age_screen_id uuid, outcome age_screen_outcome)`; grant `anon`, `authenticated` | Computes age at `current_date` (Europe/London) from the entered date, **discards the date**, inserts an `age_screen_records` row with the outcome only. Returns the same neutral response shape whatever the outcome (no hint of the cut-off) [U18 B5]. Failed outcomes increment the day's `ops.child_use_signals` (`failed_age_screens`) aggregate. Retry policy (e.g. block retries from the same `client_hint_hash` for 24 h) is [GAP → §20 D10]. Rejects future dates and implausible ages (> 120) |
| `account.complete_sign_up` (trigger `tg_auth_users__create_account`) | trigger on `auth.users` | Requires `raw_user_meta_data.age_screen_id` → passed, unclaimed, ≤ 30 minutes old (parameter); sets `claimed_at`, `user_id`; creates `users` + `user_profiles` with defaults (reduced motion off, reminders **off**) |
| `account.export_my_data` | `() returns jsonb`; grant `authenticated` | Returns all rows the caller owns across `account` and `learning` (attempts, answers, responses, rubric scores, evidence, progress, ranks, badges, achievements, unlocks, saved items, notes, artefacts, artefact review outcomes without reviewer identity, error reports), plus the published definitions they reference (badge names, criteria narratives). Excludes answer keys and other users' data. Logs a `data_subject_requests` row (`export`). Rate-limited (1 per hour) [DB-Proposal] |
| `account.delete_my_account` | `(p_confirmation text) returns void`; grant `authenticated` | **Approved 2026-12-10 (#DL123): 14-day grace window, subject to counsel confirmation.** Requires `p_confirmation = 'DELETE'`. Refuses for active staff (staff offboarding goes through admins). Sets `status = 'pending_deletion'`, `deletion_requested_at = now()`, `deletion_scheduled_for = now() + account_deletion_grace_days`, revokes the user's sessions and logs a `data_subject_requests` row (`erasure`, `channel = 'self_service'`, `due_by = deletion_scheduled_for`, always within one month of the request, #DL165). Signing in during the window calls `account.cancel_pending_deletion()` (from `/auth/callback`), which restores `status = 'active'` and clears both columns. When the window ends, the daily `ops.purge_pending_deletions()` job performs the erasure: it deletes `account.users` (cascades every `learning` row), nulls `reporter_user_id` in `error_reports`, nulls `user_id` in `age_screen_records` and deletes the passed record, logs a `data_subject_requests` row with `user_id` null afterwards, and queues the Auth user in `ops.auth_user_deletions`, which `ops.purge_auth_users()` deletes (ADR-016). The erasure step is irreversible; the UI confirms first and states the grace window |
| `ops.remove_underage_account` | `(p_user_id uuid, p_reason_code text) returns void`; senior_editor+ | **Immediate, no grace window** (revision 2.6, #DL165; U18 B6: "generally no lawful basis" to keep the data). Sets `status = 'removed_underage'`, revokes sessions, and in the same transaction performs the erasure steps of `ops.purge_pending_deletions()` (never `pending_deletion`; signing in cannot cancel it), then deletes the Auth row at once (ADR-016); writes `underage_account_removals` (no identifiers) and a `child_use_signals` row [U18 B6] |
| `account.request_erasure` | `(p_details text default null) returns text`; grant `authenticated` | [Revision 2.6, #DL165] An explicit Art. 17 request (as opposed to self-service deletion): logs a `data_subject_requests` row (`erasure`, `channel = 'web_form'`, `due_by = requested_at + 1 month`) and returns the reference. Admins log email or post requests through `account.log_dp_request()`. Signing in does not cancel an explicit request; the admin completes it with `account.erase_on_request(p_request_id)` (the same erasure steps, immediately, including the Auth row) no later than `due_by` (or a recorded `extended_until`) |
| `account.submit_dp_complaint` | `(p_details text, p_contact_email text default null) returns text`; grant `anon`, `authenticated` | [Revision 2.6, #DL164; DUAA s.103 / DPA 2018 s.164A] Inserts a `data_subject_requests` row (`complaint`, `channel = 'web_form'`, `acknowledge_by = requested_at + 30 days`); links `user_id` when called by a signed-in learner. Returns the reference, which the page shows as the acknowledgement of receipt; if a contact email is given, an acknowledgement email is sent and `acknowledged_at` set. Rate-limited per hashed requester key (`ops.rate_limits`); free text never enters analytics or logs |
| `account.log_dp_request` / `account.update_dp_request` | admin only | [Revision 2.6] Log a request or complaint received by email or post (`channel` `email` or `post`, deadlines set as above); move status (`acknowledged` → `in_progress` → `responded` → `closed`) with `responded_at`, `outcome_note`, optional recorded extension. Every change trigger-logged to `editorial.change_events` |

### 10.2 Quizzes and cases (learner-callable)

| Function | Signature | Behaviour |
|---|---|---|
| `learning.start_quiz_attempt` | `(p_quiz_id uuid) returns jsonb` | Requires an active learner and a published quiz. Enforces `attempt_limit` per `attempt_period`. For held-out quizzes draws items at random from the bank per `draw_spec_json`, excluding items the learner has already seen for that level; randomises option order; stores `served_item_ids`, `served_option_order`, `scoring_rule_version_id`. Returns items **without** `is_correct` [CPF rule 3] |
| `learning.submit_quiz_attempt` | `(p_attempt_id uuid, p_answers jsonb) returns jsonb` | `p_answers` = `[{question_id, selected_option_ids[], confidence_rating}]`. Validates ownership, `status = 'in_progress'`, that every answered item was served, option IDs belong to the item; stores `quiz_answers` with the served `item_version`; sets `status = 'submitted'`. Returns `{attempt_id, status}`; the server action then calls `score_attempt`. No score is accepted from the client |
| `learning.start_case_attempt` | `(p_case_study_id uuid) returns jsonb` | Pins the latest published `profile_versions` row; returns stage 1 from the snapshot. Records `skipped_via_content_note` when the learner chooses the skip route [PDC §2] |
| `learning.submit_case_response` | `(p_attempt_id uuid, p_stage_id uuid, p_option_id uuid, p_selected_item_ids uuid[], p_tier_assignments jsonb, p_ranking jsonb, p_confidence smallint, p_free_text text) returns jsonb` | Validates ownership and that the stage is the current one on the deterministic path; option and items belong to the stage (from the pinned version); stores the response; appends the stage to `path_stage_ids`; returns `{consequence_text, trade_off_revealed, next_stage}` from the pinned snapshot. Free text stored, never scored (formative) [DL29]. Completing the last stage sets `status = 'completed'` and the server action calls `score_attempt` |
| `learning.submit_artefact` | `(p_competency_id uuid, p_kind text, p_body text) returns uuid` | Contribute-level artefacts to staff only [CPF rule 6] |
| `public.report_error` | `(p_target_kind content_kind, p_target_id uuid, p_body text) returns uuid` | Inserts `editorial.error_reports`; rate-limited per user/session; user-to-provider only [IA] |

### 10.3 Scoring, awards, progression

**[DB-Proposal; §20 D7]** Scoring rules live in one place: `packages/scoring` (pure, deterministic, versioned TypeScript) [Conventions]. The database guarantees *who* can write scores and *which* rule version produced them; it does not duplicate the rules in PL/pgSQL.

| Function | Signature | Behaviour |
|---|---|---|
| `score_attempt` (Edge Function, runs as DB role `scoring_service`) | `POST /score-attempt {kind: 'quiz'\|'case', attempt_id}` | 1) `learning.get_scoring_bundle(kind, attempt_id)` → attempt, responses, pinned item/option keys or `scoring_key_json`, element tiers, the pinned `scoring_rule_versions.rules_json`. 2) Runs `packages/scoring` for that rule family and version: keyed-choice correctness; acceptable-set scoring per rubric criterion; tier-classification accuracy and calibration; D&N R7 and R6 **caps** (zero benefits or zero risks selected, or an HE/FIC element treated as certain → cap at Developing) [DNX §8.4]; six challenge dimensions and their roll-up [DL80]. 3) `learning.apply_score_result(kind, attempt_id, rule_version_id, result jsonb)`. 4) `learning.award_badges(user_id)` and `learning.compute_progression(user_id)`. Idempotent per attempt (re-running with the same rule version is a no-op; a new rule version creates superseding rows) |
| `learning.get_scoring_bundle` | `(p_kind text, p_attempt_id uuid) returns jsonb`; `scoring_service` only | Read-only bundle including answer keys (never exposed elsewhere) |
| `learning.apply_score_result` | `(p_kind text, p_attempt_id uuid, p_rule_version_id uuid, p_result jsonb) returns void`; `scoring_service` only | Validates result against the expected JSON schema; writes `quiz_answers.is_correct`, `rubric_scores` (CHECK enforces cap ⇒ level ≤ 2), `competency_evidence` rows (`provisional`, `recheck_due_at = first_pass + 7 days` for held-out evidence) tagged with competency **and** challenge dimension, and `retrieval_schedule` rows; marks the attempt `scored`. Practice attempts produce feedback only, never evidence [CPF rule 3]. Nothing is written for viewing or reading (no consumption triggers exist) [Brief §9 rule 7] |
| `learning.award_badges` | `(p_user_id uuid) returns setof jsonb`; `scoring_service` only | Evaluates each published `badges.criteria_json` against **confirmed** evidence (re-check passed) and each `special_achievements.criteria_json` against rubric scores and held-out evidence across distinct concepts. Inserts `user_badges` (with `evidence_ids`, `rule_version`) and the linked `user_unlocks` for `badges.unlocks_lens_id`; inserts `user_special_achievements` (no unlock, no rank effect, I12). Never revokes [CPF rule 7] |
| `learning.compute_progression` | `(p_user_id uuid) returns jsonb`; `scoring_service` only | For each competency: highest level with confirmed held-out/rubric evidence (Contribute requires an accepted, human-reviewed artefact; rank-5 needs two reviewers) [CPF]; **Safety awareness** from D&N evidence counts at a level only when both the Risk-awareness and Human-safety rows meet it (`rollup_group = 'safety_pair'`) [DL80]; partial points 0–24 = share of next-level criteria met. Upserts `user_progress` (never downgrades). Evaluates `progression_levels.criteria_json` non-compensatorily and appends `user_ranks` for newly met ranks. Returns the dimension profile; the overall score (Σ weight × dimension score, 25/20/20/20/15) is computed on read for the owner only |
| `learning.process_recheck` | `(p_retrieval_id uuid, p_attempt_id uuid) returns void`; `scoring_service` | Pass ⇒ evidence `confirmed`, schedule `passed`; fail ⇒ `refresh_suggested`, no downgrade, no loss messaging [CPF rule 7] |

### 10.4 Editorial workflow

| Function | Signature | Behaviour |
|---|---|---|
| `editorial.transition_status` | `(p_kind content_kind, p_id uuid, p_to workflow_status, p_note text) returns void`; editor+ | Enforces the IA/DNX state machine (allowed edges table in the function). Runs automated checks on `draft → automated_checks`; failures return to `draft` with a `reviews` row (`automated_checks`, `fail`, checklist of failures) |
| `editorial.record_review` | `(p_kind content_kind, p_id uuid, p_stage review_stage, p_decision review_decision, p_checklist jsonb, p_notes text, p_external_name text default null, p_external_role text default null) returns uuid`; editor+ with capability per stage | Computes `target_version_hash`; inserts `reviews`; `uplift_test` with `fail`/`unsure` or `policy` with `fail` transitions the target back to `draft` [DNX §10] |
| `editorial.propose_concept` | `(p_code_name text, p_premise text, p_hazard hazard_sensitivity, p_rationale text) returns uuid`; editor+ | Creates a concept with `status = 'proposal'`; only a `creation_approval` review by a holder of that capability moves it to `draft` [DL72] |
| `editorial.accept_claim_proposal` | `(p_proposal_id uuid, p_edits jsonb, p_rank claim_rank) returns uuid`; editor+ | Requires ≥ 1 verified proposal reference. Creates `content.claims` (`in_review`) and `claim_references`; assigns `evidence_class` from source tier by rule (never the LLM suggestion); computes `confidence`; runs conflict detection on the entity/property scope (creates/updates `conflict_sets`, applies the Medium cap); records a `claim` review |
| `editorial.decide_merge` | `(p_candidate_id uuid, p_decision text) returns void`; editor+ | Human merge only; merging re-points aliases, claims, relations; logs change events |
| `editorial.publish_entity` | `(p_kind content_kind, p_id uuid, p_change_summary text) returns uuid` (publication event id); senior_editor+ (editor allowed only for kinds without a second-approval requirement — none of the D&N, case, misuse, defence, security or medical kinds) | See §10.5 |
| `editorial.rollback_publication` | `(p_publication_event_id uuid, p_reason text) returns uuid`; senior_editor+ | Re-publishes an earlier immutable version as a new `publication_events` row (`rollback`, `rollback_of`); live rows are restored from `snapshot_json` |
| `editorial.log_correction` | `(p_kind content_kind, p_id uuid, p_summary text, p_error_report_id uuid) returns uuid`; editor+ | Writes `corrections`; correction becomes public on the next publish |

### 10.5 `editorial.publish_entity`: checks before anything goes live

Runs in one transaction, `SET LOCAL app.workflow_txn = 'on'`, `SELECT … FOR UPDATE` on the target. Any failed check raises with a machine-readable list (`P0001`, `detail` = JSON array of failed check codes) and nothing is written.

**Common checks (every kind)**
1. Target `status = 'approved'`.
2. A `reviews` row with `review_stage = 'editorial'`, `decision in ('accept','pass')` whose `target_version_hash` equals the current hash (no edits after approval).
3. **Second approval** required when any of: the target (or its parent entity/concept/case) has an active `second_approval_required` flag; kind ∈ {`speculative_concept`, `concept_perspective`, `concept_asset`, `case_study`, `case_study_stage`}; a futures article with valence `nightmare` or a security/military topic; an entity flagged `defence_variant`, `policy_level_only` or `sensitive_system_no_3d`, or in the security, medical or defence categories; a `misuse` editorial section; a real-incident case [Brief §9 rule 8, §11.2 #6, §13 rule 7; DL27; DNX §10]. Then a `second_approval` review must exist on the current hash by a `senior_editor`+ who is neither the author (`created_by`), nor the editorial approver, nor the `policy` reviewer on the same hash [#DL101].
4. **Policy review and written uplift test** when the target is sensitive (same triggers as 3, plus any `content_note`): `policy` review `pass` and `uplift_test` review `pass` on the current hash [DNX §10; PDC §8]. Sets the `info_hazard_reviewed` flag.
5. **External review** when kind = `speculative_concept` and (`hazard_sensitivity = 'high'` or the concept is among the first concepts published) or the target is the flagship Dragonfly case [DNX §10; DL27]: an `external` review `pass` (for Dragonfly: content-policy adviser + protective-security practitioner + safeguarding adviser roles all present) [PDC §11]. "First concepts" count is a policy parameter [GAP → §20 D16].
6. **Licences present**: every asset reachable from the target (`assets_3d`, `assets_2d`, `concept_assets`, stage media) has `asset_licences.status = 'complete'`, all asset checks `pass`, and its own publication approval [Brief §12; DL40].
7. **No 3D on sensitive systems**: no `assets_3d` linked to an entity with `sensitive_system_no_3d` (re-checked here even though triggers prevent it) (I4).
8. **Red-team**: before the **first** case-study release (any case), a `red_team` review exists [DL27; Brief §15 Case studies].

**Kind-specific checks**

| Kind | Additional blocking checks | Source |
|---|---|---|
| `claim` | ≥ 1 verified reference; `last_verified_at` set; band Low ⇒ `show_unverified_label`; `inference` ⇒ reviewer named | Brief §11.2; RED |
| `entity` (profile) | Every one of the 11 attributes present or explicitly "not established"/"n.p.d." (A1 autonomy rows or `not_established`; A2 via claims; A3 status + maturity; A4 supervision; A5 capability claims or explicit empty; A6–A8 claims/conflicts/gaps; A9–A11 editorial sections, A10 and A11 required); maturity label on the robot and on each capability claim; `non_affiliation_name` set; all included claims published and preferred. Writes `profile_versions.claim_ids` + `claim_ranks` | Brief §7, §15; IA |
| `futures_article` | Labels; ≥ 1 signal to a published claim; Nightmare/Mixed ⇒ mitigations with actors; Dream ⇒ constraints; AREA prompt; B4 balance warning | Brief §9; IA |
| `speculative_concept` | Creation approval logged; ≥ 6 elements, every element tiered; every non-fictional element sourced and quote-verified (no `snippet_only` sources); HE elements have RDC/ED basis; three perspectives with companion sections; NIGHTMARE mitigations box with actors and "What you can do"; ≥ 3 typed safeguards with actors; hero 2D asset with complete provenance and label; panels ≥ 1 (`brief`) or ≥ 3 (`fully_developed_interactive`); for `fully_developed_interactive`: published `model_3d` asset with `fallback_2d_asset_id`, device budget pass, every component element with a 3D anchor has a hotspot, ≥ 1 `configuration_change` animation with reduced-motion alternative, linked published `dn_seven_stage` challenge; `concept_3d_restricted` ⇒ resemblance check pass | DNX §4, §6, §10–11; DL89–DL90 |
| `concept_asset` | Provenance complete (`human_contribution_log` non-empty, generator fields when AI, IPTC type, `c2pa_status` not `pending`), label text, weapon/military-resemblance/person-venue/likeness/policy checks all `pass`, `uplift_test` pass; `model_3d` ⇒ 2D fallback + budget pass; clip ⇒ caption + reduced-motion alternative | DNX §7; DL78–DL79 |
| `case_study` | Every option has a consequence; every decision stage has 3–5 options incl. one gather/escalate; every stage mapped to ≥ 1 rubric criterion; every criterion used has exemplars at each level; template shape (7 typed stages for `dn_seven_stage`); `content_note` ⇒ skip route (flagship) and ≥ 1 current signposting resource; real incident ⇒ AIID ID + legal review recorded; no 3D anywhere (structural) | IA; DNX §8, §11; PDC §2, §11 |
| `question` / `quiz` | ≥ 1 correct option; feedback rationale on every option; linked claims published | IIA #15–16 |
| `badge` / `special_achievement` | `criteria_json` validated against the rule schema; no activity-count or consumption criterion types (the schema has none) | DL35; DL82 |

**On success:** writes `profile_versions` (snapshot JSON + SHA-256, claim IDs/ranks, approval review IDs), a `publication_events` row (`publish`, `second_approver_id`), sets `status = 'published'`, `published_version_id`, marks child rows (`concept_elements.is_published`), supersedes the previous version, and returns the event ID; the app then revalidates the static cache tags.

### 10.6 Operations and maintenance

| Function | Behaviour |
|---|---|
| `ops.materialise_observatory(p_snapshot_on date)` | §14 |
| `ops.flag_due_for_reverification()` | Daily: claims past `reverify_due_at` show "Due for re-verification"; enqueue `discovery_leads` re-fetch [IA; DL20] |
| `ops.purge_expired()` | Daily: applies §12 retention |
| `ops.purge_pending_deletions()` | Daily pg_cron job: erases every `account.users` row with `status = 'pending_deletion'` and `deletion_scheduled_for <= now()` using the `delete_my_account` erasure steps and queues the Auth user in `ops.auth_user_deletions` [#DL123]. Underage removals never wait for this job (#DL165) |
| `ops.purge_auth_users()` | Daily pg_cron job, after the purge: deletes each queued `auth.users` row (`ops.delete_auth_user()`), retrying five times and logging to `ops.job_runs` (ADR-016). The immediate paths (erasure on request, underage removal) delete the Auth row in the same transaction instead of queueing it |
| `ops.schedule_maintenance()` | Creates the schedules idempotently (`purge-pending-deletions` 03:17 UTC, `purge-auth-users` 03:47 UTC, `purge-expired-invites` 04:17 UTC); no-op with a notice where pg_cron is absent. Re-run after a restore |
| `ops.flag_overdue_dp_requests()` | [Revision 2.6, #DL164, #DL165] Daily: raises admin alerts for complaints not acknowledged within 25 days of `requested_at` (deadline 30), and for erasure or other rights requests within 7 days of `due_by` / `extended_until` or past it; counts shown on ST-16 |
| `ops.enqueue_discovery()` | pg_cron **enqueue-only** (≤ 8 concurrent jobs, each < 10 min) [TF] |
| `ops.schedule_retention_checks()` | Creates optional `retention_30d` rows only for learners who opted in to reminders |

---

## 11. Versioning and audit

| Layer | Mechanism | What it answers |
|---|---|---|
| Content versions | `editorial.profile_versions` (immutable `snapshot_json` + SHA-256 + exact claim IDs and ranks) | "What did this page say on date X?" [IA; RED] |
| Publication history | `editorial.publication_events` (`publish`, `rollback`, `withdraw`, `supersede`) | Who published, who second-approved, rollback lineage |
| Approval evidence | `editorial.reviews` bound to `target_version_hash` | That the approved text is the published text |
| Row-level audit | `editorial.change_events` (trigger-written, append-only, monthly partitions) | Every insert/update/delete/status change on content, editorial and staging review fields, with actor and role |
| Source change | `change_events` with `operation = 'source_changed'` from `staging.source_snapshots` | Hash-based change detection → review tasks only when the page changed [RED] |
| Claim history | `valid_from`/`valid_to`, `rank`, `deprecation_reason`, `status = 'superseded'` | Historical values are kept, never deleted; "deprecated" only for known errors [RED, Wikidata] |
| Item versions | `questions.item_version`, `case_study_items.item_version`; answers store the served version | Re-scoring and audit [CPF rule 2] |
| Rule versions | `scoring_rule_versions`; every score, evidence row and award stores its rule version | Deterministic re-scoring; awards traceable to the rule that granted them |
| Learner records | Append-style rows (attempts, responses, evidence, ranks) — not in `change_events` | Learner data stays erasable; scores remain auditable by rule version while the account exists |

Rollback re-publishes an earlier snapshot as a **new** event; nothing is overwritten. Corrections are public (`public.corrections_log`) [Brief §11.2 #7].

**Where the audit trail lives (Stage 1 reconciliation).** An earlier draft of [architecture_overview.md](architecture_overview.md) proposed a separate `audit` schema (`audit.events`). This design has no such schema; audit data maps as follows: row-level changes, role changes (`editorial.staff_roles` is an editorial table, so its changes are trigger-written) and admin learner look-ups → `editorial.change_events`; review decisions and second approvals → `editorial.reviews`; publish/rollback → `editorial.publication_events` + `profile_versions`; exports and erasures (non-personal tombstones) → `account.data_subject_requests`; underage removals → `ops.underage_account_removals`; re-scoring and other batch runs → `ops.job_runs`; staff sign-in and MFA events → the Supabase Auth audit log (`auth.audit_log_entries`) [Verify retention on Pro]. All are append-only for every role except scheduled retention purges (§12).

---

## 12. Data retention

**[GAP]** None of the inputs sets retention periods; U18 C1 and BB2 only require that a retention schedule exists. The periods below are placeholders for the DPIA and counsel (DL61), listed as §20 D9. The database implements whatever is approved through `editorial.policy_parameters` and `ops.purge_expired()`. Since migration `20270128000002` that job exists for refused age screens, expired invitations, the sign-in log, `ops.job_runs`, error reports and rights requests, and since `20270202000001` for marketplace reports, copies of listings and suspensions. It is switched off until the periods are approved, and its settings use 12 months where this table says 24 ([account deletion](../docs/compliance/account-deletion.md)). The other `purge_expired` rows below are not built.

| Data | Proposed retention [DB-Proposal, to approve] | Mechanism |
|---|---|---|
| Learner data (`learning.*`, `account.users`, `user_profiles`) | Until account deletion (erased when the 14-day `pending_deletion` grace window ends, #DL123; explicit erasure requests within one month; underage accounts immediately, #DL165); inactive accounts (no `last_active_on` for 24 months) notified, then erased 30 days later | `delete_my_account` + `purge_pending_deletions`; `purge_expired` |
| Passed age-screen record | Life of the account (LTBA evidence); deleted with the account | FK + erasure |
| Failed age-screen records | Individual rows 30 days (retry policy), then only the daily aggregate in `ops.child_use_signals` | `purge_expired` |
| `account.data_subject_requests` | 6 years without user link after erasure (complaint-handling evidence); complaint `details` and `contact_email` redacted 24 months after closure [placeholder aligned with #DL118; counsel sets in the DPIA] | `user_id` nulled on erasure; `purge_expired` redacts |
| `marketplace.content_reports` | 12 months after our answer [proposed, ADR-024] | `purge_expired` |
| `marketplace.solution_versions` that are not waiting or published, with the objection | 24 months after the decision or the end [proposed, ADR-024] | `purge_expired` |
| `marketplace.company_suspensions`, with the objection | 24 months after the end [proposed, ADR-024] | `purge_expired` |
| `editorial.error_reports` | 24 months after closure (single placeholder set adopted, #DL118; counsel sets the final value in the DPIA); reporter link nulled on erasure | `purge_expired` |
| Free text in `case_study_responses`, `private_notes` | With the account (learner-owned) | erasure |
| Content, versions, publication events, reviews, corrections | Indefinite (public record, accountability) | append-only |
| `editorial.change_events` | Indefinite for content tables; partitions older than 7 years archived to cold storage [DB-Proposal] | partition detach |
| `staging.source_snapshots` (+ `normalised_text`) | Indefinite while referenced by any claim; unreferenced snapshots 24 months | `purge_expired` |
| `staging.discovery_leads` (done/failed), rejected `claim_proposals` | 12 months | `purge_expired` |
| `ops.job_runs`, `cron.job_run_details` | 90 days | `purge_expired` + cron cleanup |
| `ops.observatory_snapshots` | Indefinite (public trend history) | — |
| `ops.child_use_signals`, `underage_account_removals` | Indefinite (aggregate, no identifiers; LTBA record) | — |

Backups: Supabase Pro daily backups (point-in-time recovery not assumed). Erased learner data persists in backups until they rotate; the privacy notice must say so [GAP → counsel].

---

## 13. Search strategy

1. **Postgres full-text search first (no extension needed).** `content.entities.search_tsv` (generated, `english` config) plus a `content.search_document` materialised view that unions published entities (name, aliases, manufacturer, categories), futures articles (title, scenario), concepts (code name, summary, topics) and case studies (title, setting) with a `result_group` column (`robots_and_systems`, `dreams_nightmares`, `speculative_concepts_fictional`, `case_studies`, `academy`). Refreshed `CONCURRENTLY` after each `publish_entity` (debounced via a queued job).
2. **Fuzzy matching with `pg_trgm` — availability unconfirmed.** TF could not confirm the Supabase extension list ("pg_trgm, AGE, pgmq, pg_net not confirmed"; check `select * from pg_available_extensions`). If present: GIN trigram indexes on `entities.canonical_name`, `entity_aliases.alias` for typo-tolerant search and for the Research Engine's fuzzy resolution stage (fuzzy matches feed `merge_candidates`, never auto-merge) [RED]. If absent: FTS prefix matching (`to_tsquery('…:*')`) and deterministic keys only. `unaccent` is likewise unconfirmed.
3. **Grouping rule.** `public.search_catalogue(q, groups)` always returns concepts under "Speculative concepts (fictional)", never interleaved with robots, and Robotics Universe filters exclude concepts unless the labelled facet is on (default off) [DL75; DNX §5, §11].
4. **Filters and sorts** only on factual fields: category, maturity, autonomy mode, deployment status, evidence class, last verified. No "most dangerous"/"most autonomous" sort exists because no such column exists [Brief §7].
5. No external search engine or vector search in the MVP (no requirement in the inputs; `pgvector` not needed).

---

## 14. Observatory snapshot materialisation

`ops.materialise_observatory(p_snapshot_on)` runs from pg_cron (daily, enqueue-only pattern if it exceeds a few seconds [TF]) as `ops_job` and writes `ops.observatory_snapshots`:

| Metric key | Numerator | Denominator | Dimension |
|---|---|---|---|
| `claims_new` / `claims_reverified` / `claims_deprecated` | claims with that event in the period | published claims at period start | category |
| `status_transitions` | entities whose deployment status changed (both directions, incl. discontinued) | published entities | from/to status |
| `status_board` | published entities per observatory column | published robot entities | `observatory_column` (Research / Experimental / Commercial / Operational, from `deployment_statuses`) |
| `claims_due_reverification` | published claims past `reverify_due_at` | published claims | property class |
| `coverage_profiles` | published profiles per category | candidate entities per category (staging + content) | category |
| `open_gaps` | open `gap_records` | gap records created to date | topic |
| `open_conflicts` | open `conflict_sets` | published entities | category |
| `corrections_logged` | corrections in period | publication events in period | — |

Rules [Brief §11.3; IA Observatory]: every row has a denominator, coverage dates and the budget note; concepts are never counted (metric SQL reads only `content.entities`/`claims`/`editorial`); military entries appear only as text rows, filtered off by default; no threat or alert metric keys exist (the metric key list is a CHECK-constrained set, extendable only by migration).

---

## 15. Seed data plan

All seeds are idempotent `insert … on conflict do nothing` scripts in `supabase/seed/`, version-stamped; lookup changes after launch go through migrations.

| Seed | Rows | Values (source) |
|---|---|---|
| `maturity_labels` | 3 | `existing` (TRL 8–9), `emerging`, `speculative` [Brief §8; DL19] — TRL bands per §19 X8 resolution (DNF bands, provisional default, #DL116) |
| `deployment_statuses` | 11 | `announced`→speculative; `concept`→speculative; `research`→emerging (col Research); `research_concluded`→emerging (Research) [DL19]; `prototype`, `testing`, `pilot`→emerging (Experimental) [DL19 pilot = Emerging]; `commercially_available`→existing (Commercial); `operational`→existing (Operational); `discontinued`→existing, suffix "discontinued" [DL19]; `status_unclear`→null [IA] |
| `classification_tiers` | 5 | RTF (existing, `{trl_8_9}`, source required); RDC (emerging, `{trl_3_4, trl_5_7}`, source); ED (emerging, `{trl_5_7}`, source, targets labelled); HE (speculative, `{trl_1_2_or_nd}`, requires `extrapolated_from`); FIC (no label, no source, display "Fictional") [DNX §4; DL77] |
| Evidence classes | enum | IV, MD, RD, PR, UC with RED definitions (display text in `packages/content-schema`) |
| `robot_categories` | 15 | Humanoid · Quadruped · Autonomous aerial · Collaborative drones and swarms · UGV · AUV/UUV · USV · Industrial autonomous · Cobots · Autonomous logistics · Autonomous vehicles · Agricultural · Medical · Security and surveillance · Experimental and emerging [IA] |
| `competencies` | 5 | Scientific understanding **25** · Evidence assessment **20** · Critical thinking **20** · Safety awareness **20** · Responsible decision-making **15** [DL31] |
| `competency_levels` | 20 | Recognise / Apply / Decide / Contribute descriptors per dimension (CPF table verbatim); Contribute `requires_human_review = true` |
| `competency_alignments` | ≈ 20 | CPF alignment table, all `verified_against_official_text = false` until official texts are read [CPF caveat] |
| `challenge_dimensions` | 6 | scientific_understanding→SU; evidence_assessment→EA; critical_thinking→CT; risk_awareness→SA (`safety_pair`); human_safety→SA (`safety_pair`); ethical_judgement→RDM [DL80] |
| `progression_levels` | 5 | 1 Robotics Explorer (entry: account created + orientation path started); 2 Robotics Analyst (Recognise in all five, re-checked); 3 Safety Specialist (Apply in all five; first rubric-scored case with Safety awareness at Apply); 4 Systems Strategist (Decide in ≥ 3 incl. Responsible decision-making, Apply in the rest; rubric thresholds on ≥ 3 cases across different themes); 5 Responsible AI Leader (Decide in all five, Contribute in ≥ 1 via human-reviewed artefact) [Brief §10.3; CPF; DL32–DL33]. Display "Level n · Name" + "levels reflect learning on RobotID, not a professional qualification" |
| `achievement_types` | 2 | `core_badge`, `special_achievement` [DL82] |
| `learning_lenses` | 7 (+1 child) | Evidence · Sensor · Autonomy · Governance (child: Oversight annotations) · Dual-use · Futures · Safety [Brief §10.5; CPF] |
| `badges` | 8 | Evidence & Claims (EA → Evidence lens) · Sensing & Perception (SU → Sensor lens) · Autonomy & Human Control (EA, SU → Autonomy lens) · Human Oversight (SA, RDM → Governance/Oversight annotations) · Responsible Innovation (RDM → Governance lens) · Dual-Use Awareness (CT, RDM → Dual-use lens) · Futures Thinking (CT → Futures lens) · Safety & Resilience (SA → Safety lens) [DL34; Brief §10.4; CPF lens column]. `client_original_name` filled. Criteria from CPF; numeric thresholds ("a set accuracy threshold") are placeholders [GAP → §20 D12] |
| `special_achievements` | 6 | Daybreak · Lantern · Twin Paths · Signal Reader · Tomorrow's Steward · Foresight Architect, subtitle "Dreams & Nightmares achievement", `formerly_name` per DL88; criteria seeded from the **single authoritative criteria table** in competency_and_progression_framework.md (internal) "Special achievements" [Stage 1 reconciliation — proposed]; counts and thresholds (e.g. `min_challenges: 2`, accuracy threshold) are parameters in `criteria_json`/`scoring_rule_versions`, so they rise as more concepts are fully developed without a code change; `calibration_status` stays `pending` until the learning-design lead calibrates thresholds [§19 X3] |
| `rubric_criteria` / `rubric_levels` | 7 / 28 | R1–R6 (CPF, both templates) + R7 Balanced reasoning (`dn_seven_stage`) with Beginning/Developing/Proficient/Advanced descriptors [CPF; DNX §8.4]; exemplars added per case |
| `scoring_rule_versions` | 6 | `v1` for each rule family; `rules_json` holds the 7-day re-check, optional 30-day retention, R7/R6 cap rules, dimension score formula (25 per level + 0–24) |
| `policy_parameters` | ≈ 10 | B4 ratios (Nightmares ≤ 0.5, Dreams ≥ 0.25, rolling quarter) [DL26]; re-verification half-lives 6/12/36 months [DL20]; age-screen token lifetime 30 min; external-review "first N concepts" [GAP] |
| `staging.agents` | 3+ | `crawler`, `rule_extractor`, one `llm` row per model version at first use |
| Staff | 1 | First admin by migration-time script using an invite (no password in seed files) |
| Content fixtures | — | Test-only fixtures (separate `supabase/seed/test/`) for pgTAP: one robot profile, one concept per tier, one standard case, one `dn_seven_stage` case; never loaded in production |

---

## 16. Migration plan for Stage 2

Ordered so each migration only references objects created earlier; each step ships with its RLS policies and pgTAP tests in the same PR (Supabase Branching runs them on preview branches [TF]).

| # | Migration | Contents |
|---|---|---|
| 0001 | Extensions check | `pgcrypto` (gen_random_uuid is core in PG13+), `pg_cron` (Supabase Cron), **conditional** `pg_trgm`, `unaccent`, `pgtap` (test only) — each wrapped in a check against `pg_available_extensions` that fails loudly if a required one is missing |
| 0002 | Roles and schemas | `pub_view_owner`, `scoring_service`, `ops_job`, `research_service` (LOGIN, NOBYPASSRLS); schemas `account`, `content`, `learning`, `editorial`, `staging`, `ops`, `util`; default privileges revoked |
| 0003 | Enums | §5.1 |
| 0004 | `util` helpers | audit trigger, `actor_id`, `has_staff_role` (stub until 0007), `is_active_learner`, `record_change_event` |
| 0005 | `account` | `users`, `user_profiles`, `age_screen_records`, `data_subject_requests` (with complaint and due-date columns, revision 2.6); `record_age_screen`, `submit_dp_complaint`, `request_erasure`; auth trigger |
| 0006 | Lookups | 10 lookup tables + seed |
| 0007 | `editorial` core | `staff_roles`, `policy_parameters`, `reviews`, `change_events` (partitioned), `profile_versions`, `publication_events`; real `has_staff_role` |
| 0008 | `staging` | agents, activities, sources, source_snapshots, leads, gaps, mentions, merge candidates, proposals; `research_service` grants; resolution views |
| 0009 | Catalogue + evidence | entities, aliases, relations, categories, claims, claim_references, conflict sets; quote verifier; publish-quote constraint |
| 0010 | Profile attributes + connections | autonomy, editorial sections, junctions, capability graph |
| 0011 | Policy + assets | flags, licences, assets_2d/3d (I4 triggers), signposting |
| 0012 | D&N | futures tables, concepts, perspectives, elements (I5), extrapolations, panels, concept_assets |
| 0013 | Cases + rubrics | case tables, items, mappings, rubric criteria/levels + seed |
| 0014 | Academy content | paths, modules, lessons, quizzes, questions, options, alignments, badges, special achievements, scoring rule versions + seed |
| 0015 | `learning` | 16 learner tables, RLS, no-downgrade trigger |
| 0016 | Workflow functions | `transition_status`, `record_review`, `propose_concept`, `accept_claim_proposal`, `decide_merge`, `publish_entity`, `rollback_publication`, `log_correction` + status guards on all workflow tables |
| 0017 | Learner functions | start/submit quiz and case, artefacts, `report_error`, `export_my_data`, `delete_my_account`, scoring bundle/apply, `award_badges`, `compute_progression`, `process_recheck` |
| 0018 | `ops` | observatory snapshots, job runs, child-use signals, removals; cron schedules |
| 0019 | `public` views + RPC wrappers | all published views; `search_document` MV; `search_catalogue` |
| 0020 | Hardening | FORCE RLS everywhere, revoke-all audit, linter exceptions documented |

`packages/content-schema` types are generated from the database after 0019 (`supabase gen types`).

---

## 17. Testing (pgTAP and companions)

| Suite | Examples |
|---|---|
| **Structural** | Every table in RobotID schemas has RLS enabled and forced; no table in `public`; no column named like `%threat%`, `%danger%`, `%risk_score%`, `%rank_score%`, `%leaderboard%` (I3); every FK column has an index; every `+ workflow` table has a status guard trigger |
| **RLS per role** (using `set local role` + `request.jwt.claims`) | anon sees only published rows through views and cannot select any base table; learner A cannot read learner B's attempts, evidence, notes or badges; learner cannot INSERT into `rubric_scores`, `competency_evidence`, `user_badges`, `user_unlocks`, `user_progress`, `user_ranks`; learner cannot read `question_options.is_correct` or `case_study_items.scoring_key_json` by any path; editor cannot publish a second-approval item; senior editor cannot second-approve own work; `research_service` cannot select/insert any `content`, `editorial`, `learning` or `account` table and can insert into `staging`; anonymous-sign-in learner without age screen cannot exist |
| **Invariants** | Linking a 3D asset to a `sensitive_system_no_3d` entity fails, in either order (I4); publishing a non-fictional concept element without a verified source fails (I5); HE without basis fails; concept asset with AI provenance but no IPTC type/label fails; `dn_seven_stage` with stage types out of order fails; claims cannot be published without a verified quote (I2); special achievements cannot create unlocks (I12); `user_progress` cannot decrease; weights must sum to 100 |
| **Functions** | `record_age_screen` never stores the DOB and returns an identical shape for both outcomes; `delete_my_account` leaves no row with the user's ID in `account`/`learning`; `remove_underage_account` leaves none in the same transaction (no `pending_deletion` state) and `account_deletion_grace_days` cannot exceed the one-month bound; `submit_dp_complaint` always sets `acknowledge_by` (revision 2.6); `export_my_data` contains every owned table; `publish_entity` writes exactly one version and one event, and nothing on any failed check; rollback creates a new event |
| **Scoring** | Golden-vector tests in `packages/scoring` (TypeScript) plus a DB test that `apply_score_result` rejects malformed results and cap/level contradictions (CHECK) |
| **Performance smoke** | RLS policies use `(select auth.uid())`; `EXPLAIN` of the profile view under anon is index-only on the published partial index |

CI runs `supabase test db` (pgTAP) on every PR against a fresh branch database. **Note:** pgTAP availability on the hosted project is not confirmed in TF; it is required only in CI/local (Supabase CLI ships it) [§20 D8].

---

## 18. Traceability: original brief tables → revised tables

The original specification's 32 tables (IIA "Original tables: disposition"). "Now" gives the schema-qualified tables in this design.

| # | Original table | IIA change | Now (this design) |
|---|---|---|---|
| 1 | `users` | Modify | `account.users` + `account.age_screen_records` (outcome, timestamp, terms version; no DOB) |
| 2 | `user_profiles` | Modify | `account.user_profiles` (accessibility + privacy settings; public fields removed) |
| 3 | `robots` | Generalise | `content.entities` (kind robot/model/organisation/programme/software) + view `public.robots` |
| 4 | `robot_categories` | Modify | `content.robot_categories` + `content.entity_categories` |
| 5 | `robot_models` | Merge | `content.entities` (generation, variant) + `content.entity_relations` (`variant_of`, `successor_of`) |
| 6 | `robot_capabilities` | Modify | `content.robot_capabilities` + `content.robot_capability_claims` + `content.capability_nodes` |
| 7 | `robot_sensors` | Merge | `content.claims` (`property = 'sensor'`) + view |
| 8 | `robot_specifications` | Merge | `content.claims` (value, unit, raw text, qualifiers) |
| 9 | `robot_sources` | Split | `staging.sources`, `staging.source_snapshots`, `content.claim_references` |
| 10 | `robot_claims` | Modify | `content.claims` (evidence class, confidence + generated band, rank, qualifiers, validity, inference, capability status, term type, maturity, last verified, status); `staging.claim_proposals` |
| 11 | `robot_change_history` | Split | `editorial.change_events`, `editorial.profile_versions`, `editorial.publication_events` |
| 12 | `robot_3d_assets` | Modify | `content.assets_3d` + `content.asset_licences` (+ `content.assets_2d`) |
| 13 | `robot_relationships` | Rename | `content.entity_relations` (each relation references a claim) |
| 14 | `quizzes` | Modify | `content.quizzes` (purpose, module, competency via items) |
| 15 | `questions` | Modify | `content.questions` (+ `content.question_claims`) |
| 16 | `question_options` | Keep | `content.question_options` (+ feedback rationale) |
| 17 | `quiz_attempts` | Modify | `learning.quiz_attempts` (purpose, rule version) |
| 18 | `quiz_answers` | Modify | `learning.quiz_answers` (+ confidence rating) |
| 19 | `defender_levels` | Rename | `content.progression_levels` (+ `learning.user_ranks`) |
| 20 | `badges` | Modify | `content.badges` (+ `content.badge_competencies`, `content.achievement_types`) |
| 21 | `user_badges` | Modify | `learning.user_badges` (evidence IDs, rule version) |
| 22 | `capabilities` | Rename | `content.learning_lenses` (robot taxonomy separately in `content.capability_nodes`) |
| 23 | `user_capabilities` | Rename | `learning.user_unlocks` |
| 24 | `simulations` | Replace | `content.case_studies` (+ template, concept link, content note, skip route) |
| 25 | `simulation_stages` | Replace | `content.case_study_stages` (+ `stage_type`) |
| 26 | `simulation_decisions` | Replace | `content.case_study_options` (no correct flag) + `content.case_study_option_criteria` + `content.case_study_items` |
| 27 | `simulation_attempts` | Replace | `learning.case_study_attempts` + `learning.case_study_responses` + `learning.rubric_scores` |
| 28 | `user_progress` | Modify | `learning.user_progress` (per competency) + `learning.retrieval_schedule` + `learning.competency_evidence` |
| 29 | `leaderboard_entries` | **Removed from MVP** | — (not created; DL12) |
| 30 | `content_reviews` | Generalise | `editorial.reviews` (all content types, stages incl. second approval, uplift, external) |
| 31 | `research_jobs` | Modify | `staging.discovery_leads`, `staging.activities`, `staging.agents`, `staging.gap_records` |
| 32 | `research_candidates` | Modify | `staging.entity_mentions`, `staging.merge_candidates`, `staging.claim_proposals` |

New domains without an original counterpart: evidence-profile attributes, connections, content policy, D&N (futures + concepts), rubrics, competency model, special achievements, editorial publication, staging provenance, Observatory, LTBA operations.

---

## 19. Inconsistencies and gaps found in the inputs

**Stage 1 reconciliation (2026-12-10).** After all Stage 1 documents were drafted, the coordinator reconciled them against this document, which is authoritative for schema, table and DB-role names. Resolutions that set a product rule are tagged **[Stage 1 reconciliation — proposed]** for client review; the index and the consolidated decision list are in [README.md](README.md).

### 19.1 Inconsistencies (resolution used here; approval sought in §20)

| ID | Inputs disagree | Resolution in this design |
|---|---|---|
| X1 | `case_studies.template` value: IIA Rev 2.2 said `dnn_challenge` (now corrected in the IIA changelog); DNX §8.1 and §11 say `dn_seven_stage` | `dn_seven_stage` everywhere (DNX is the detailed spec and its DoD names the value; DL17 governs table names, not enum values) — §20 D4 |
| X2 | Standard case length: IA "Stages (2–5)" vs Brief §10.1 "3–6 decision points"; DNX reconciles only the D&N template | [Stage 1 reconciliation — proposed] Brief §10.1 governs: `standard` cases have 3–6 decision points (`is_decision_point = true`); the `dn_seven_stage` template has 7 stages of which 4 (stages 3–6) are decision points. IA "2–5 stages" is superseded (IA patched) — §20 D4 |
| X3 | Special-achievement criteria differ between DNX §9 and CPF "Special achievements": e.g. Daybreak dimensions (SU + Ethical judgement vs SU + Critical thinking); Lantern dimensions; Tomorrow's Steward (two concepts, R6 + R7 vs three concepts, R2/R4/R6); Foresight Architect (two concepts + Dragonfly, Proficient on R5–R7 vs Dragonfly + one concept, all six dimensions Proficient, R7 Advanced); Signal Reader (stage 1–2 items vs stage-2 items). Both say "criteria unchanged" from the client list | [Stage 1 reconciliation — proposed] One authoritative table now lives in CPF "Special achievements"; DNX §9 points to it. Criteria are scaled to first-release content (CHRYSALIS challenge + Project Dragonfly) and stored as data (`criteria_json`), with thresholds that rise as concepts are developed — §20 D6 |
| X4 | DNX §3.2 proposes child tables (`concept_safeguards`, `concept_foundation_links`, `concept_panels`, `concept_hotspots`, `concept_animations`, `asset_provenance_log`) that IIA does not list; DNX says IIA "should adopt or rename these" | Folded into IIA tables (`futures_mitigations`, `futures_signals`, `concept_elements.hotspot_*`, `concept_assets` incl. clips and provenance); only `concept_panels` added as a new table — §20 D13 |
| X5 | D&N stage → rubric-criterion and stage → dimension mappings differ: DNX §8.2 (e.g. stage 3: R1, R2, R7; stage 4: R1–R3, R7) vs CPF ("stages 2–3 evidence R3; stage 4 R1 and R5; …") vs IA (stage 3 main dimension Critical thinking only) | Mappings are data (`case_study_stage_criteria`); seed uses DNX §8.2 as the most detailed source, pending confirmation — §20 D6 |
| X6 | Staff roles: conventions (editor, senior_editor, admin) vs IA Studio (researcher, editor, reviewer, second approver, learning designer, admin) vs DNX §10 gate owners (editorial lead, policy reviewer, asset reviewer) | Three roles + `capabilities[]` (§4) — §20 D1 |
| X7 | Deployment-status vocabulary: Brief A3 (announced/research/prototype/testing/pilot/commercial/operational/discontinued) vs IA (concept, research, research concluded, …, status unclear) vs Brief §8 (includes "announced", "none") | Union of 11 values in `deployment_statuses` (§15) — §20 D14 |
| X8 | TRL ↔ maturity: Brief §8 maps Emerging to TRL 4–7 and Speculative to TRL 1–3; DNF/IA/DNX bands put TRL 3–4 under Emerging (RDC "TRL 3–4 band") | `trl_band` enum uses the DNF bands (8–9, 5–7, 3–4, 1–2/not demonstrated) and maps `trl_3_4` to Emerging, following DNX's statement that DNF bands "remain authoritative"; Brief §8 table would need a one-line correction. **Resolved 2026-12-10 (#DL116): option (b) DNF bands adopted as the provisional default; brief §8 corrected (v2.5); provisional — client may revise; seed data, cheap to change.** Earlier note: three readings exist (Brief §8: Existing 8–9, Emerging 4–7, Speculative 1–3; DNF/DNX: 8–9, 5–7 and 3–4 Emerging, 1–2 Speculative; a coordinator summary of 7–9 / 3–6 / 1–2 that matches neither). Because `trl_band` → maturity is seeded data in `classification_tiers`/`maturity_labels`, the choice is a seed change, not a schema change — §20 D14 |
| X9 | Brief §14 lists indicative names (`case_study_nodes`, `badge_award`, `futures_piece`, `competency_dimension`, `extraction_activity`, `asset_3d`) that differ from IIA | IIA names used (DL17); Brief §14 itself defers to IIA |
| X10 | RED `entity.kind` includes `capability`, and `entity_relation` includes `category` | IIA's split used: `capability_nodes` and `entity_categories` |
| X11 | Capability context: Brief A5 (claimed / demonstrated / piloted / deployed / independently verified) vs IA (`capability_status` demonstrated/claimed/target + context lab/demo/pilot/deployment) | IA model stored; Brief A5 wording produced in the view (independently verified = evidence class IV) |
| X12 | Rank 5 gate: Brief §10.3 "Contribute" stage + "Decide in all dimensions" vs CPF "Decide in all five; Contribute in at least one" | CPF wording (more precise, consistent with Brief's gate text) |
| X13 | CPF badge table still uses the client's badge names with an Option C column; DL34 adopted Option B | Option B names seeded; client names in `client_original_name` |
| X14 | Badges vs achievements: DNX §3.2 reuses `badges` with a new `badge_category`; IIA/IA/Brief §14 specify separate `special_achievements` + `user_special_achievements` + `achievement_types` | IIA (separate tables; both reference `achievement_types`) |
| X15 | Second-approver scope: RED stage 10 (defence, medical, security) vs Brief §11.2 #6 (adds D&N Nightmares and real-incident cases) vs DNX (every concept, challenge, Dragonfly stage) | Union applied in `publish_entity` |
| X16 | Anonymous sign-in "allowed" (Brief §14; U18 B11) vs 18+ age screen at sign-up (Conventions route `/auth/sign-up`) — not contradictory, but no input says anonymous sessions must also pass the screen | Database requires a passed screen for *every* `auth.users` insert, anonymous or not — §20 D11 |

### 19.2 Gaps (placeholders proposed)

| ID | Missing input | Placeholder |
|---|---|---|
| G1 | Retention periods | §12 table — §20 D9 |
| G2 | Claim property vocabulary (which properties exist, half-life per property) | Controlled list in `packages/content-schema`; half-lives as RED classes — §20 D14 |
| G3 | Numeric thresholds ("a set accuracy threshold", "calibration within tolerance"), attempt limits per period, confidence-rating scale | `scoring_rule_versions.rules_json` placeholders; 1–5 confidence scale — §20 D12 |
| G4 | Age-screen retry policy; storage of failed screens; staff accounts and the age screen | §10.1; §20 D10–D11 (staff pass the screen: Stage 1 reconciliation) |
| G5 | Tables needed by adopted features but absent from IIA: `lessons`, `saved_items`, `private_notes`, `error_reports`, `contribute_artefacts`, `artefact_reviews`, `signposting_resources`, `concept_panels`, `user_ranks`, `scoring_rule_versions`, `policy_parameters`, junctions | Added and marked — §20 D13 |
| G6 | Observatory "governance and regulation tracker" (IA) has no table in IIA | Not modelled as a table; MVP option: published `futures_mitigations`/claims about instruments, or add `governance_instruments` later — §20 D15 |
| G7 | "First concepts published" count for mandatory external review | `policy_parameters.external_review_first_n_concepts` — §20 D16 |
| G8 | Extension availability (`pg_trgm`, `unaccent`, `pgmq`, `pg_net`, hosted `pgtap`) unconfirmed [TF] | Design works without them; conditional migration 0001 — §20 D8 |
| G9 | Text-size and privacy-setting options | Minimal columns in `user_profiles` |
| G10 | Signposting list "not yet compiled or verified" [PDC] | `signposting_resources` with verification dates; publish blocks without a current entry. This **is** the "vetted support-resources list for content notes" that screen_map §8.3 and user_journeys §6 called `support_resources` (Stage 1 reconciliation: no separate table) |
| G12 | Consent records, first-party analytics store and rate-limit buckets had no owner (screen_map §8.3; user_journeys §6 item 7; architecture_overview §9.1) | `account.consent_records`, `ops.analytics_events`, `ops.rate_limits` — brief specs added in §7.1 and §7.14, flagged [GAP] for approval under §20 D13 |
| G11 | Backups and erasure | Privacy-notice wording for counsel (§12) |

---

## Appendix A. Draft DDL for core tables (illustrative, not final, not runnable as a migration)

The SQL below shows intent and constraint shape. It is incomplete (most audit triggers, many indexes and most tables are omitted) and must be rewritten as ordered migrations in Stage 2 (§16).

```sql
-- ===================================================================
-- A.1 Schemas, roles, selected enums
-- ===================================================================
create schema if not exists account;
create schema if not exists content;
create schema if not exists learning;
create schema if not exists editorial;
create schema if not exists staging;
create schema if not exists ops;
create schema if not exists util;

create role pub_view_owner nologin;
create role scoring_service nologin;
create role ops_job nologin;
create role research_service login noinherit nobypassrls connection limit 10;  -- password set out of band

create type content.evidence_class   as enum ('IV','MD','RD','PR','UC');
create type content.confidence_band  as enum ('high','medium','low');
create type content.claim_rank       as enum ('preferred','normal','deprecated');
create type content.claim_status     as enum ('proposed','in_review','approved','rejected','published','superseded');
create type content.workflow_status  as enum ('proposal','creation_approval','draft','automated_checks',
  'editorial_review','policy_review','second_approval','external_review','approved','published',
  'due_for_review','superseded','rejected','withdrawn');
create type content.content_kind     as enum ('entity','claim','autonomy_assessment','profile_editorial_section',
  'asset_2d','asset_3d','asset_licence','futures_article','speculative_concept','concept_perspective',
  'concept_element','concept_panel','concept_asset','case_study','case_study_stage','learning_path','module',
  'lesson','quiz','question','badge','special_achievement','rubric_criterion','signposting_resource');
create type content.policy_flag      as enum ('sensitive_system_no_3d','policy_level_only','defence_variant',
  'second_approval_required','content_note','info_hazard_reviewed','fictional_concept','ai_generated_media',
  'concept_3d_restricted','external_review_required');
create type content.trl_band         as enum ('trl_8_9','trl_5_7','trl_3_4','trl_1_2_or_nd');
create type content.perspective      as enum ('dream','nightmare','dual_use');
create type content.valence          as enum ('dream','nightmare','mixed');
create type content.imagery_provenance as enum ('commissioned','human_made','ai_generated','composite');
create type content.ai_involvement   as enum ('none','ai_reference_only','ai_assisted','ai_generated');
create type content.iptc_digital_source_type as enum ('trainedAlgorithmicMedia',
  'compositeWithTrainedAlgorithmicMedia','digitalCapture','digitalArt','not_applicable');
create type content.c2pa_status      as enum ('attached_verified','attached_unverified','not_feasible',
  'not_supported_or_not_verified','pending');
create type content.check_result     as enum ('pending','pass','fail');
create type content.concept_asset_kind as enum ('image_2d','model_3d','animation_clip');
create type content.animation_type   as enum ('configuration_change','illustrative_locomotion','sensor_field');
create type content.case_template    as enum ('standard','dn_seven_stage');           -- §19 X1
create type content.stage_type       as enum ('standard_decision','discover','foundations','dream',
  'nightmare','safeguards','governance','assessment');
create type content.rubric_cap       as enum ('none','r7_one_sided','r7_speculative_as_certain',
  'r6_fear_only','r6_benefit_only');
create type account.age_screen_outcome as enum ('passed','not_passed');
create type account.user_status      as enum ('active','suspended','pending_deletion','removed_underage');
create type editorial.staff_role     as enum ('editor','senior_editor','admin');
create type editorial.staff_capability as enum ('policy_review','asset_review','creation_approval',
  'learning_design','artefact_review');
create type learning.evidence_status as enum ('provisional','confirmed','superseded');

-- ===================================================================
-- A.2 Helpers
-- ===================================================================
create or replace function util.set_audit_columns() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := coalesce(auth.uid(), nullif(current_setting('app.actor_id', true), '')::uuid);
  end if;
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), nullif(current_setting('app.actor_id', true), '')::uuid);
  return new;
end $$;

create or replace function util.has_staff_role(p_min editorial.staff_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from editorial.staff_roles s
    where s.user_id = auth.uid() and s.revoked_at is null
      and case p_min
            when 'editor'        then s.role in ('editor','senior_editor','admin')
            when 'senior_editor' then s.role in ('senior_editor','admin')
            when 'admin'         then s.role = 'admin'
          end)
$$;

create or replace function util.workflow_guard() returns trigger
language plpgsql as $$
begin
  if new.status is distinct from old.status
     and coalesce(current_setting('app.workflow_txn', true), 'off') <> 'on' then
    raise exception 'status changes must go through editorial.transition_status / publish_entity'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ===================================================================
-- A.3 account
-- ===================================================================
create table account.age_screen_records (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid null,                                   -- FK added after account.users
  outcome          account.age_screen_outcome not null,
  screen_version   text not null,
  terms_version    text not null,
  screened_at      timestamptz not null default now(),
  claimed_at       timestamptz null,
  client_hint_hash text null,
  constraint ck_age_screen_records__failed_never_claimed
    check (outcome = 'passed' or user_id is null)
);  -- no date-of-birth column, by design (IIA #1; U18 B5)

create table account.users (
  id                       uuid primary key references auth.users(id) on delete cascade,
  status                   account.user_status not null default 'active',
  is_anonymous_session     boolean not null default false,
  age_screen_id            uuid not null unique references account.age_screen_records(id),  -- staff too (Stage 1 reconciliation)
  terms_version_accepted   text not null,
  terms_accepted_at        timestamptz not null,
  last_active_on           date null,
  deletion_requested_at    timestamptz null,   -- #DL123 grace window
  deletion_scheduled_for   timestamptz null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint users_pending_deletion_ck check (
    (status = 'pending_deletion') = (deletion_requested_at is not null and deletion_scheduled_for is not null))
);
alter table account.age_screen_records
  add constraint fk_age_screen_records__user_id
  foreign key (user_id) references account.users(id) on delete set null;

create or replace function account.record_age_screen(
  p_date_of_birth date, p_screen_version text, p_terms_version text, p_client_hint text)
returns table (age_screen_id uuid, outcome account.age_screen_outcome)
language plpgsql security definer set search_path = '' as $$
declare
  v_today   date := (now() at time zone 'Europe/London')::date;
  v_outcome account.age_screen_outcome;
  v_id      uuid;
begin
  if p_date_of_birth is null or p_date_of_birth > v_today
     or p_date_of_birth < v_today - interval '120 years' then
    v_outcome := 'not_passed';
  elsif p_date_of_birth <= (v_today - interval '18 years')::date then
    v_outcome := 'passed';
  else
    v_outcome := 'not_passed';
  end if;
  -- the date of birth is not stored anywhere beyond this point
  insert into account.age_screen_records (outcome, screen_version, terms_version, client_hint_hash)
  values (v_outcome, p_screen_version, p_terms_version,
          case when p_client_hint is null then null
               else encode(extensions.digest(p_client_hint || current_setting('app.hint_salt', true), 'sha256'), 'hex') end)
  returning id into v_id;
  if v_outcome = 'not_passed' then
    insert into ops.child_use_signals (signal_on, signal_kind, count)
    values (v_today, 'failed_age_screens', 1)
    on conflict (signal_on, signal_kind) do update set count = ops.child_use_signals.count + 1;
  end if;
  return query select v_id, v_outcome;   -- UI shows the same neutral next step either way
end $$;
revoke all on function account.record_age_screen(date, text, text, text) from public;
grant execute on function account.record_age_screen(date, text, text, text) to anon, authenticated;

-- ===================================================================
-- A.4 content: lookups (two shown)
-- ===================================================================
create table content.maturity_labels (
  code text primary key check (code in ('existing','emerging','speculative')),
  name text not null, description text not null, icon_key text not null,
  typical_trl_bands content.trl_band[] not null, display_order smallint not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null
);

create table content.classification_tiers (
  code text primary key check (code in ('real_technology_foundation','research_demonstrated',
    'emerging_development','hypothetical_extrapolation','fictional')),
  short_code text not null unique check (short_code in ('RTF','RDC','ED','HE','FIC')),
  name text not null, display_label text not null,
  maps_to_maturity_code text null references content.maturity_labels(code),
  allowed_trl_bands content.trl_band[] not null,
  requires_source boolean not null,
  requires_extrapolated_from boolean not null,
  display_order smallint not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint ck_classification_tiers__fiction_rules check (
    code <> 'fictional' or (maps_to_maturity_code is null and requires_source = false))
);

create table content.competencies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  definition text not null,
  weight_percent numeric(5,2) not null check (weight_percent > 0 and weight_percent <= 100),
  display_order smallint not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null
);
-- deferred constraint trigger tg_competencies__weights_sum_100 checks sum(weight_percent) = 100 at commit

-- ===================================================================
-- A.5 content: entities, claims, references
-- ===================================================================
create table content.entities (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('robot','model','organisation','programme','software')),
  canonical_name text not null check (char_length(canonical_name) between 1 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  manufacturer_id uuid null references content.entities(id),
  manufacturer_slug text null,                                      -- denormalised by trigger
  model text null, generation text null, variant text null,
  resolution_key text generated always as (
    lower(coalesce(manufacturer_slug,'') || '|' || coalesce(model,'') || '|' ||
          coalesce(generation,'') || '|' || coalesce(variant,''))) stored,
  wikidata_qid text null unique check (wikidata_qid ~ '^Q[0-9]+$'),
  external_ids_json jsonb not null default '{}'::jsonb,
  deployment_status_code text null,                                 -- FK to content.deployment_statuses
  deployment_status_evidenced_on date null,
  maturity_label_derived_code text null references content.maturity_labels(code),
  maturity_label_code text null references content.maturity_labels(code),
  maturity_override_rationale text null,
  trl_band content.trl_band null,
  trl_is_editorial_inference boolean not null default true,
  summary text null,
  non_affiliation_name text null,
  last_verified_at timestamptz null,
  search_tsv tsvector generated always as (
    to_tsvector('english', coalesce(canonical_name,'') || ' ' || coalesce(model,'') || ' ' ||
                           coalesce(variant,''))) stored,
  status content.workflow_status not null default 'draft',
  published_version_id uuid null,
  last_reviewed_at timestamptz null,
  archived_at timestamptz null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null references account.users(id), updated_by uuid null references account.users(id),
  constraint ck_entities__maturity_override_has_rationale check (
    maturity_label_code is not distinct from maturity_label_derived_code
    or maturity_override_rationale is not null),
  constraint ck_entities__published_robot_has_maturity check (
    kind not in ('robot','model') or status <> 'published' or maturity_label_code is not null)
  -- deliberately no threat / danger / score / ranking column (invariant I3)
);
create unique index uq_entities__resolution_key on content.entities (resolution_key)
  where kind in ('robot','model') and archived_at is null;
create index ix_entities__search_tsv on content.entities using gin (search_tsv);
-- if pg_trgm is confirmed available (§13):
-- create index ix_entities__name_trgm on content.entities using gin (canonical_name gin_trgm_ops);
create trigger tg_entities__audit before insert or update on content.entities
  for each row execute function util.set_audit_columns();
create trigger tg_entities__status_guard before update on content.entities
  for each row execute function util.workflow_guard();

create table content.claims (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references content.entities(id) on delete restrict,
  property text not null,
  value_json jsonb not null,
  unit text null,
  value_raw_text text not null,
  qualifiers_json jsonb not null default '{}'::jsonb check (jsonb_typeof(qualifiers_json) = 'object'),
  rank content.claim_rank not null default 'normal',
  deprecation_reason text null,
  valid_from date null,
  valid_to date null,
  evidence_class content.evidence_class not null,
  confidence numeric(4,3) not null check (confidence between 0 and 1),
  confidence_capped boolean not null default false,      -- conflict cap (RED): at most Medium
  confidence_band content.confidence_band generated always as (
    case
      when confidence >= 0.75 and not confidence_capped then 'high'::content.confidence_band
      when confidence >= 0.50 then 'medium'::content.confidence_band
      else 'low'::content.confidence_band
    end) stored,
  show_unverified_label boolean not null default false,
  capability_status text null check (capability_status in ('demonstrated','claimed','target')),
  term_type text not null default 'technical' check (term_type in ('technical','marketing','official')),
  maturity_label_code text null references content.maturity_labels(code),
  inference boolean not null default false,
  inference_rationale text null,
  inference_reviewer_id uuid null references account.users(id),
  is_allegation_disputed boolean not null default false,
  status content.claim_status not null default 'proposed',
  last_verified_at timestamptz null,
  reverify_due_at timestamptz null,
  promoted_from_proposal_id uuid null,
  prov_was_generated_by uuid null,
  prov_was_attributed_to uuid null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null references account.users(id), updated_by uuid null references account.users(id),
  constraint ck_claims__deprecated_has_reason check (rank <> 'deprecated' or deprecation_reason is not null),
  constraint ck_claims__validity_order check (valid_to is null or valid_from is null or valid_to >= valid_from),
  constraint ck_claims__inference_rationale check (not inference or inference_rationale is not null),
  constraint ck_claims__capability_has_status check (property <> 'capability' or capability_status is not null),
  constraint ck_claims__published_verified_date check (status <> 'published' or last_verified_at is not null),
  constraint ck_claims__low_needs_label check (
    status <> 'published' or confidence_band <> 'low' or show_unverified_label)
);
create index ix_claims__public on content.claims (entity_id, property)
  where status = 'published' and rank = 'preferred';
create index ix_claims__reverify on content.claims (reverify_due_at) where status = 'published';

create table content.claim_references (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references content.claims(id) on delete cascade,
  snapshot_id uuid not null,                       -- references staging.source_snapshots(id) on delete restrict
  quote_verbatim text not null check (char_length(quote_verbatim) between 1 and 2000),
  quote_char_start int not null,
  quote_char_end int not null,
  quote_verified boolean not null default false,   -- set by tg_claim_references__verify_quote only
  verified_at timestamptz null,
  locator text null,
  created_at timestamptz not null default now(),
  created_by uuid null,
  constraint ck_claim_references__span check (quote_char_end > quote_char_start)
);

create or replace function content.claims_require_verified_quote() returns trigger
language plpgsql as $$
begin
  if new.status in ('approved','published') and not exists (
       select 1 from content.claim_references r where r.claim_id = new.id and r.quote_verified) then
    raise exception 'claim % cannot be % without a verified verbatim quote', new.id, new.status
      using errcode = 'P0001';
  end if;
  return null;
end $$;
create constraint trigger tg_claims__publish_requires_verified_quote
  after insert or update of status on content.claims
  deferrable initially deferred
  for each row execute function content.claims_require_verified_quote();

-- ===================================================================
-- A.6 content: policy flags and the 2D-only rule (invariant I4)
-- ===================================================================
create table content.content_policy_flags (
  id uuid primary key default gen_random_uuid(),
  target_kind content.content_kind not null,
  target_id uuid not null,
  flag content.policy_flag not null,
  rationale text not null,
  set_at timestamptz not null default now(),
  cleared_at timestamptz null,
  cleared_rationale text null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint ck_cpf__clear_rationale check (cleared_at is null or cleared_rationale is not null),
  constraint ck_cpf__no3d_only_on_entities check (flag <> 'sensitive_system_no_3d' or target_kind = 'entity'),
  constraint ck_cpf__ai_media_only_on_concept_assets check (flag <> 'ai_generated_media' or target_kind = 'concept_asset')
);
create unique index uq_cpf__active on content.content_policy_flags (target_kind, target_id, flag)
  where cleared_at is null;

create table content.asset_licences (
  id uuid primary key default gen_random_uuid(),
  licence_kind text not null check (licence_kind in
    ('open_licence','commission_contract','generator_terms','press_terms','government_terms')),
  source_repo text null, pinned_version text null, spdx_id text null,
  licence_file_sha256 text null check (licence_file_sha256 ~ '^[0-9a-f]{64}$'),
  attribution text null, notice_text text null, statement_of_changes text null,
  modifications_log jsonb not null default '[]'::jsonb,
  trademark_notes text null, logo_removed boolean null,
  rights_holder text null, permitted_use text null, required_disclaimer text null, insignia_handling text null,
  commission_contract_ref text null, rights_assignment text null,
  generator_terms_ref text null, generator_terms_checked_on date null,
  reviewer_id uuid null references account.users(id), reviewed_on date null,
  status text not null default 'incomplete'
    check (status in ('incomplete','complete','under_counsel_review','rejected')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint ck_asset_licences__complete_reviewed check (
    status <> 'complete' or (reviewer_id is not null and reviewed_on is not null)),
  constraint ck_asset_licences__open_complete check (
    licence_kind <> 'open_licence' or status <> 'complete' or
    (spdx_id is not null and licence_file_sha256 is not null and source_repo is not null and pinned_version is not null)),
  constraint ck_asset_licences__commission_complete check (
    licence_kind <> 'commission_contract' or status <> 'complete' or
    (commission_contract_ref is not null and rights_assignment is not null)),
  constraint ck_asset_licences__generator_complete check (
    licence_kind <> 'generator_terms' or status <> 'complete' or
    (generator_terms_ref is not null and generator_terms_checked_on is not null))
);

create table content.assets_3d (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references content.entities(id) on delete restrict,
  asset_licence_id uuid not null references content.asset_licences(id),
  storage_path text not null,
  fidelity_label text not null check (fidelity_label in ('genuine_model','derived_from_open_model','illustrative_asset')),
  fidelity_note text null,
  triangle_count int null check (triangle_count > 0),
  draw_calls int null, file_size_bytes bigint null,
  lods_json jsonb not null default '[]'::jsonb,
  named_nodes text[] not null default '{}',
  hotspots_json jsonb not null default '[]'::jsonb,
  device_budget_result content.check_result not null default 'pending',
  content_policy_check content.check_result not null default 'pending',
  fallback_2d_asset_ids uuid[] not null default '{}',
  status content.workflow_status not null default 'draft',
  published_version_id uuid null, last_reviewed_at timestamptz null, archived_at timestamptz null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint ck_assets_3d__published_has_fallback check (status <> 'published' or cardinality(fallback_2d_asset_ids) >= 1)
);

create or replace function content.assert_no_3d_on_sensitive() returns trigger
language plpgsql as $$
begin
  if tg_table_name = 'assets_3d' then
    if exists (select 1 from content.content_policy_flags f
               where f.target_kind = 'entity' and f.target_id = new.entity_id
                 and f.flag = 'sensitive_system_no_3d' and f.cleared_at is null) then
      raise exception 'entity % is sensitive_system_no_3d: 3D assets cannot be linked', new.entity_id
        using errcode = 'P0001';
    end if;
  elsif tg_table_name = 'content_policy_flags' and new.flag = 'sensitive_system_no_3d' then
    if exists (select 1 from content.assets_3d a
               where a.entity_id = new.target_id and a.archived_at is null) then
      raise exception 'archive linked 3D assets before flagging entity % sensitive_system_no_3d', new.target_id
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger tg_assets_3d__no_3d_on_sensitive
  before insert or update of entity_id, archived_at on content.assets_3d
  for each row execute function content.assert_no_3d_on_sensitive();
create trigger tg_content_policy_flags__no_3d_on_sensitive
  before insert on content.content_policy_flags
  for each row execute function content.assert_no_3d_on_sensitive();

-- ===================================================================
-- A.7 content: speculative concepts, elements, assets (I5, I6)
-- ===================================================================
create table content.speculative_concepts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  code_name text not null unique,
  tagline text null,
  summary text null,
  premise text not null check (premise ~ '^FICTIONAL'
    and array_length(regexp_split_to_array(btrim(premise), '\s+'), 1) <= 150),
  exploration_topics text[] not null default '{}',
  related_category_codes text[] not null default '{}',   -- grouping only, never catalogue membership
  development_level text not null default 'brief'
    check (development_level in ('brief','profile','fully_developed_interactive')),
  hazard_sensitivity text not null check (hazard_sensitivity in ('standard','elevated','high')),
  creation_approval_review_id uuid null,                 -- references editorial.reviews(id)
  primary_concept_asset_3d_id uuid null,                 -- FK added after concept_assets
  hero_concept_asset_2d_id uuid null,
  external_review_ref text null,
  version int not null default 1,
  status content.workflow_status not null default 'proposal',
  published_version_id uuid null, last_reviewed_at timestamptz null, archived_at timestamptz null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint ck_concepts__creation_approved check (
    status in ('proposal','creation_approval','rejected') or creation_approval_review_id is not null)
  -- no fiction_label column: the label is a system constant emitted by public.concepts (DNX §3.1)
  -- no autonomy / deployment / maturity columns: concepts never carry an evidence profile (DL75)
);

create table content.concept_elements (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references content.speculative_concepts(id) on delete cascade,
  element_type text not null check (element_type in
    ('component','capability_claim','panel_statement','scenario_element','safeguard_feature')),
  body text not null,
  tier_code text not null references content.classification_tiers(code),
  derived_maturity_label_code text generated always as (
    case tier_code
      when 'real_technology_foundation' then 'existing'
      when 'research_demonstrated'      then 'emerging'
      when 'emerging_development'       then 'emerging'
      when 'hypothetical_extrapolation' then 'speculative'
      else null
    end) stored,
  trl_band content.trl_band null,
  perspective content.perspective null,
  claim_id uuid null references content.claims(id) on delete restrict,
  source_snapshot_id uuid null,                          -- references staging.source_snapshots(id)
  quote_verbatim text null,
  quote_verified boolean not null default false,
  is_forward_looking_target boolean not null default false,
  hotspot_node text null,
  hotspot_view_mode text null check (hotspot_view_mode in ('both','dream','nightmare')),
  uplift_review_id uuid null,
  is_published boolean not null default false,           -- set only by editorial.publish_entity
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint ck_concept_elements__trl_matches_tier check (
       (tier_code = 'real_technology_foundation' and trl_band = 'trl_8_9')
    or (tier_code = 'research_demonstrated'      and trl_band in ('trl_3_4','trl_5_7'))
    or (tier_code = 'emerging_development'       and trl_band = 'trl_5_7')
    or (tier_code = 'hypothetical_extrapolation' and trl_band = 'trl_1_2_or_nd')
    or (tier_code = 'fictional'                  and trl_band is null)
    or (not is_published and trl_band is null)),        -- drafts may leave the band unset
  -- invariant I5: no publication without a source for non-fictional elements
  constraint ck_concept_elements__source_unless_fictional check (
    not is_published
    or tier_code = 'fictional'
    or claim_id is not null
    or (source_snapshot_id is not null and quote_verbatim is not null and quote_verified)),
  constraint ck_concept_elements__hotspot_pair check ((hotspot_node is null) = (hotspot_view_mode is null))
);

create table content.concept_element_extrapolations (
  he_element_id uuid not null references content.concept_elements(id) on delete cascade,
  basis_element_id uuid not null references content.concept_elements(id) on delete restrict,
  primary key (he_element_id, basis_element_id),
  constraint ck_cee__not_self check (he_element_id <> basis_element_id)
);
-- deferred constraint trigger: published HE element needs >= 1 basis element of tier RDC or ED in the same concept

create table content.concept_assets (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references content.speculative_concepts(id) on delete cascade,  -- no entity FK (I6)
  asset_kind content.concept_asset_kind not null,
  version_no int not null default 1,
  storage_path text not null,
  asset_licence_id uuid not null references content.asset_licences(id),
  imagery_provenance content.imagery_provenance not null,
  ai_involvement content.ai_involvement not null,
  ai_generated boolean generated always as (imagery_provenance in ('ai_generated','composite')) stored,
  generator_tool text null, generator_tool_version text null, generated_on date null,
  iptc_digital_source_type content.iptc_digital_source_type not null,
  c2pa_status content.c2pa_status not null default 'pending',
  c2pa_manifest_sha256 text null,
  visible_label_text text not null,
  caption text not null,
  alt_text text not null,
  human_contribution_log jsonb not null default '[]'::jsonb check (jsonb_typeof(human_contribution_log) = 'array'),
  prompts_and_iterations jsonb null,
  weapon_component_check content.check_result not null default 'pending',
  real_military_resemblance_check content.check_result not null default 'pending',
  real_person_venue_check content.check_result not null default 'pending',
  likeness_check content.check_result not null default 'pending',
  content_policy_check content.check_result not null default 'pending',
  animation_type content.animation_type null,
  animation_caption text null,
  reduced_motion_alternative_id uuid null references content.concept_assets(id),
  fallback_2d_asset_id uuid null references content.concept_assets(id),
  triangle_count int null, draw_calls int null, instance_count int null,
  device_budget_result content.check_result not null default 'pending',
  uplift_review_id uuid null,
  status content.workflow_status not null default 'draft',
  published_version_id uuid null, last_reviewed_at timestamptz null, archived_at timestamptz null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  unique (concept_id, storage_path, version_no),
  constraint ck_concept_assets__involvement_matches_provenance check (
       (imagery_provenance = 'ai_generated' and ai_involvement = 'ai_generated')
    or (imagery_provenance = 'composite'    and ai_involvement = 'ai_assisted')
    or (imagery_provenance in ('commissioned','human_made') and ai_involvement in ('none','ai_reference_only'))),
  constraint ck_concept_assets__ai_has_generator check (
    not (imagery_provenance in ('ai_generated','composite')) or (generator_tool is not null and generated_on is not null)),
  constraint ck_concept_assets__iptc check (
        (imagery_provenance <> 'ai_generated' or iptc_digital_source_type = 'trainedAlgorithmicMedia')
    and (imagery_provenance <> 'composite'    or iptc_digital_source_type = 'compositeWithTrainedAlgorithmicMedia')),
  constraint ck_concept_assets__fiction_label check (visible_label_text like 'SPECULATIVE CONCEPT — FICTIONAL%'),
  constraint ck_concept_assets__ai_label check (
    not (imagery_provenance in ('ai_generated','composite')) or visible_label_text ilike '%AI-generated illustration%'),
  constraint ck_concept_assets__c2pa_hash check (
    c2pa_status not in ('attached_verified','attached_unverified') or c2pa_manifest_sha256 is not null),
  constraint ck_concept_assets__clip_fields check (
    (asset_kind = 'animation_clip') = (animation_type is not null)
    and (asset_kind <> 'animation_clip' or (animation_caption is not null and reduced_motion_alternative_id is not null))),
  constraint ck_concept_assets__published_checks check (
    status <> 'published' or (
      weapon_component_check = 'pass' and real_military_resemblance_check = 'pass'
      and real_person_venue_check = 'pass' and likeness_check = 'pass' and content_policy_check = 'pass'
      and c2pa_status <> 'pending' and jsonb_array_length(human_contribution_log) > 0
      and (asset_kind <> 'model_3d' or (fallback_2d_asset_id is not null and device_budget_result = 'pass'))))
);

-- ===================================================================
-- A.8 content: case studies (template + stage_type), rubric
-- ===================================================================
create table content.case_studies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  template content.case_template not null default 'standard',
  concept_id uuid null references content.speculative_concepts(id),
  is_flagship_case boolean not null default false,
  civil_setting text not null,
  learner_role text not null,
  decision_type text not null check (decision_type in
    ('oversight','safety','governance','procurement','incident_response','communication')),
  source_basis text not null check (source_basis in ('fictionalised','real_incident')),
  aiid_id text null, cset_harm_type text null, gmf_failure_cause text null,
  content_note text null,
  skip_route_case_id uuid null references content.case_studies(id),
  fictional_header_text text null,
  debrief text null,
  policy_review_status content.check_result not null default 'pending',
  has_timer boolean not null default false,
  status content.workflow_status not null default 'draft',
  published_version_id uuid null, last_reviewed_at timestamptz null, archived_at timestamptz null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  constraint ck_case_studies__dn_has_concept check (
    template <> 'dn_seven_stage' or concept_id is not null or is_flagship_case),
  constraint ck_case_studies__real_incident_aiid check (source_basis <> 'real_incident' or aiid_id is not null),
  constraint ck_case_studies__skip_not_self check (skip_route_case_id is null or skip_route_case_id <> id),
  constraint ck_case_studies__fiction_header check (
    source_basis <> 'fictionalised' or status <> 'published' or fictional_header_text is not null)
  -- no 3D column anywhere in the case-study tables: cases are text and 2D only (IA; DL90)
);

create table content.case_study_stages (
  id uuid primary key default gen_random_uuid(),
  case_study_id uuid not null references content.case_studies(id) on delete cascade,
  stage_no smallint not null check (stage_no between 1 and 10),
  stage_type content.stage_type not null,
  title text not null,
  situation text not null,
  info_available text not null,
  info_unknown text not null,
  is_decision_point boolean not null,
  media_asset_2d_id uuid null,                -- content.assets_2d only
  media_concept_asset_id uuid null references content.concept_assets(id),  -- trigger: asset_kind = 'image_2d'
  uplift_review_id uuid null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null,
  unique (case_study_id, stage_no)
);
-- deferred trigger tg_case_study_stages__template_shape:
--   dn_seven_stage => stage n has type (discover, foundations, dream, nightmare, safeguards, governance, assessment)[n]
--                     and is_decision_point = (n between 3 and 6)
--   standard       => stage_type = 'standard_decision'

create table content.case_study_options (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references content.case_study_stages(id) on delete cascade,
  option_text text not null,
  consequence_text text null,                 -- required at publish
  trade_off_revealed text null,
  next_stage_id uuid null references content.case_study_stages(id),
  is_gather_or_escalate boolean not null default false,
  display_order smallint not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null
  -- no is_correct column (IIA #26)
);

create table content.rubric_criteria (
  code text primary key check (code ~ '^R[1-9]$'),
  name text not null,
  primary_competency_id uuid not null references content.competencies(id),
  secondary_competency_id uuid null references content.competencies(id),
  challenge_dimension_codes text[] not null default '{}',
  applies_to_templates content.case_template[] not null,
  scoring_note text null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  created_by uuid null, updated_by uuid null
);

-- ===================================================================
-- A.9 learning: evidence, rubric scores, awards (server-written only, I7)
-- ===================================================================
create table learning.rubric_scores (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null,                   -- references learning.case_study_attempts(id) on delete cascade
  user_id uuid not null references account.users(id) on delete cascade,
  criterion_code text not null references content.rubric_criteria(code),
  level_no smallint not null check (level_no between 1 and 4),
  cap_applied content.rubric_cap not null default 'none',
  challenge_dimension_code text null,
  stage_id uuid null,
  scoring_rule_version_id uuid not null,
  evidence_json jsonb not null,
  scored_at timestamptz not null default now(),
  constraint ck_rubric_scores__cap_means_developing check (cap_applied = 'none' or level_no <= 2)
);

create table learning.competency_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references account.users(id) on delete cascade,
  competency_id uuid not null references content.competencies(id),
  competency_level_id uuid not null,          -- references content.competency_levels(id)
  challenge_dimension_code text null,
  source_kind text not null check (source_kind in
    ('quiz_answer','rubric_score','case_item_score','contribute_artefact','recheck')),
  source_id uuid not null,
  is_held_out boolean not null,
  scoring_rule_version_id uuid not null,
  item_version int null,
  status learning.evidence_status not null default 'provisional',
  recheck_due_at timestamptz null,
  confirmed_at timestamptz null,
  created_at timestamptz not null default now(),
  constraint ck_competency_evidence__confirmed_at check (status <> 'confirmed' or confirmed_at is not null),
  constraint ck_competency_evidence__no_practice_evidence check (
    is_held_out or source_kind in ('rubric_score','contribute_artefact'))
);
create index ix_competency_evidence__user on learning.competency_evidence (user_id, competency_id, status);

create table learning.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references account.users(id) on delete cascade,
  badge_id uuid not null,                     -- references content.badges(id)
  competency_level_no smallint null,
  evidence_ids uuid[] not null check (cardinality(evidence_ids) >= 1),
  rule_version int not null,
  awarded_at timestamptz not null default now()
);

create table learning.user_unlocks (
  user_id uuid not null references account.users(id) on delete cascade,
  learning_lens_id uuid not null,             -- references content.learning_lenses(id)
  unlocked_by_badge_award_id uuid not null references learning.user_badges(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, learning_lens_id)
  -- the FK to user_badges makes "unlock from a special achievement" unrepresentable (I12)
);

-- ===================================================================
-- A.10 RLS examples
-- ===================================================================
alter table learning.competency_evidence enable row level security;
alter table learning.competency_evidence force row level security;
create policy competency_evidence_select_own on learning.competency_evidence
  for select to authenticated
  using (user_id = (select auth.uid()));
-- no insert/update/delete policies for any role: writes only via SECURITY DEFINER functions
grant select on learning.competency_evidence to authenticated;

alter table content.claims enable row level security;
alter table content.claims force row level security;
create policy claims_published_for_views on content.claims
  for select to pub_view_owner
  using (status = 'published' and rank = 'preferred');
create policy claims_staff_read on content.claims
  for select to authenticated
  using ((select util.has_staff_role('editor')));
create policy claims_staff_write on content.claims
  for insert to authenticated
  with check ((select util.has_staff_role('editor')));
create policy claims_staff_update on content.claims
  for update to authenticated
  using ((select util.has_staff_role('editor')))
  with check ((select util.has_staff_role('editor')));
-- status column changes additionally blocked by claim status guard unless inside workflow functions

alter table staging.claim_proposals enable row level security;   -- (table DDL omitted)
create policy claim_proposals_research_insert on staging.claim_proposals
  for insert to research_service with check (true);
create policy claim_proposals_research_select on staging.claim_proposals
  for select to research_service using (true);
create policy claim_proposals_staff on staging.claim_proposals
  for select to authenticated using ((select util.has_staff_role('editor')));
-- research_service has no USAGE on content, editorial, learning or account (I9)

-- ===================================================================
-- A.11 A published view (owner-rights, double-filtered)
-- ===================================================================
create view public.concepts with (security_invoker = false) as
  select c.id, c.slug, c.code_name,
         'SPECULATIVE CONCEPT — FICTIONAL'::text as fiction_label,   -- system constant (DL76)
         c.tagline, c.summary, c.premise, c.exploration_topics, c.development_level,
         c.hazard_sensitivity, c.last_reviewed_at
  from content.speculative_concepts c
  where c.status = 'published' and c.archived_at is null;
alter view public.concepts owner to pub_view_owner;
grant select on public.concepts to anon, authenticated;

-- ===================================================================
-- A.12 publish_entity skeleton
-- ===================================================================
create or replace function editorial.publish_entity(
  p_kind content.content_kind, p_id uuid, p_change_summary text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_failures text[] := '{}';
  v_hash     text;
  v_version  uuid;
  v_event    uuid;
begin
  if not util.has_staff_role('editor') then
    raise exception 'not authorised' using errcode = '42501';
  end if;
  perform set_config('app.workflow_txn', 'on', true);
  perform set_config('app.actor_id', auth.uid()::text, true);

  v_hash := editorial.canonical_hash(p_kind, p_id);              -- locks the row FOR UPDATE

  v_failures := v_failures || editorial.check_status_approved(p_kind, p_id);
  v_failures := v_failures || editorial.check_editorial_approval(p_kind, p_id, v_hash);
  if editorial.requires_second_approval(p_kind, p_id) then
    if not util.has_staff_role('senior_editor') then
      v_failures := v_failures || 'publisher_must_be_senior_editor';
    end if;
    v_failures := v_failures || editorial.check_second_approval(p_kind, p_id, v_hash);  -- independent of author, editorial approver and policy reviewer (#DL101)
    v_failures := v_failures || editorial.check_policy_and_uplift(p_kind, p_id, v_hash);
  end if;
  v_failures := v_failures || editorial.check_external_review(p_kind, p_id, v_hash);
  v_failures := v_failures || editorial.check_licences_present(p_kind, p_id);           -- every reachable asset complete
  v_failures := v_failures || editorial.check_no_3d_on_sensitive(p_kind, p_id);
  v_failures := v_failures || editorial.check_kind_specific(p_kind, p_id);              -- §10.5 table

  if cardinality(v_failures) > 0 then
    raise exception 'publish blocked' using errcode = 'P0001', detail = to_jsonb(v_failures)::text;
  end if;

  v_version := editorial.write_profile_version(p_kind, p_id, v_hash);                   -- immutable snapshot
  insert into editorial.publication_events (profile_version_id, event_kind, published_by,
                                            second_approver_id, change_summary, cache_tags)
  values (v_version, 'publish', auth.uid(),
          editorial.second_approver_of(p_kind, p_id, v_hash), p_change_summary,
          editorial.cache_tags_for(p_kind, p_id))
  returning id into v_event;
  perform editorial.mark_published(p_kind, p_id, v_version);                            -- status, children, supersede
  return v_event;
end $$;
revoke all on function editorial.publish_entity(content.content_kind, uuid, text) from public;
grant execute on function editorial.publish_entity(content.content_kind, uuid, text) to authenticated;
```

---

## 20. Decisions requiring approval

> **Approved 2026-12-10 (revision 2.5).** The client accepted every recommendation in this section ("Accept recommendations"). Each item is consolidated in [README.md](README.md) §3 and recorded in decision_log.md (internal) as #DL(90 + n) for README decision n.

| # | Decision | Proposed option | Why it needs approval |
|---|---|---|---|
| D1 | Staff role model | Three conventions roles + `capabilities[]` (policy_review, asset_review, creation_approval, learning_design, artefact_review) | Reconciles X6; affects Studio permissions |
| D2 | Seventh schema `account` | Separate `account` schema for identity, settings, age screen, DSRs | The brief listed six example schemas; this one isolates identity from learning data |
| D3 | Data API exposure | `anon`: `public` only; `authenticated`: also `content`, `learning`, `account`, `editorial`, `staging` behind RLS; `service_role` never used by app or engine; published views as owner-rights views (linter exception) | Security posture; Supabase linter warnings accepted deliberately |
| D4 | Case template enum and standard stage count | `dn_seven_stage` (IIA patched to match); standard cases 3–6 decision points; D&N template 7 stages / 4 decision points [Stage 1 reconciliation — proposed] | X1, X2 |
| D5 | Generalised `profile_versions` | One immutable version table for every publishable kind, not only robot profiles | Extends RED/IIA scope |
| D6 | D&N mappings and special-achievement criteria | Store as data; seed DNX §8.2 mappings; seed special-achievement criteria from the CPF authoritative table (Stage 1 reconciliation proposal); no award until thresholds are calibrated | X3, X5 — product owner and learning-design lead to approve the reconciled table |
| D7 | Where scoring runs | `packages/scoring` in an Edge Function under a dedicated `scoring_service` DB role; DB functions guard writes. Alternative: port rules to PL/pgSQL (single runtime, duplicated logic) | Architecture (also an ADR candidate) |
| D8 | Extensions | Proceed without `pg_trgm`/`unaccent` unless confirmed on the project; pgTAP in CI only | TF risk 9 |
| D9 | Retention schedule | §12 placeholders (24-month inactivity erasure, 30-day failed-screen rows, 12-month staging purge, etc.) | Legal/DPIA decision (DL61 counsel) |
| D10 | Age-screen retry and failed-screen handling | Neutral identical responses; 24 h retry block by hashed browser token; individual failed rows kept 30 days, aggregate thereafter | U18 B5–B6 design detail not specified |
| D11 | Age screen for anonymous sessions and staff | [Stage 1 reconciliation — proposed] Required before **any** session or account, including anonymous sessions and staff (no exemption); DOB never stored; outcome only (`age_screen_records`) | X16; aligned with architecture_overview §8.2 and ADR-015 |
| D12 | Thresholds and scales | 1–5 confidence scale; accuracy thresholds and attempt limits as rule-version placeholders to be set by the learning designer | G3 |
| D13 | Added tables | Approve the 32 tables not in IIA (§7.16; includes the Stage 1 reconciliation additions `consent_records`, `analytics_events`, `rate_limits`), notably `lessons`, `saved_items`, `private_notes`, `error_reports`, `contribute_artefacts`, `artefact_reviews`, `concept_panels`, `signposting_resources`, `user_ranks` | DL17 makes IIA authoritative; IIA should be updated to list them |
| D14 | Vocabularies | 11-value deployment status list; TRL ↔ maturity mapping: DNF bands, TRL 3–4 = Emerging, brief §8 corrected (provisional default, #DL116; client may revise); claim property list to be drafted | X7, X8, G2 |
| D15 | Governance tracker and signposting | No governance-instrument table in MVP; signposting resources as a reviewed content table | G6, G10 |
| D16 | External review trigger | "First concepts" = all six first-release concepts unless the editorial lead sets a lower number | G7; reviewer funding (DNX §13 item 7) |
| D17 | Complaints storage (revision 2.6, #DL164) | Extend `account.data_subject_requests` (kind `complaint`) with reference, channel, status, acknowledgement and due-date columns, instead of a separate `account.dp_complaints` table | Flagged [DB-Proposal]: consistent with the existing `dsr_kind` enum and a single rights-deadline queue; adopted under the client instruction "Apply all five" |

---

*End of document. Cross-references: data flows and service boundaries in [architecture_overview.md](architecture_overview.md); the scoring-runtime and schema-exposure choices (D3, D7) are ADR candidates in [adr/](adr/); Studio and learner screens that call these functions in [screen_map.md](screen_map.md) and [user_journeys.md](user_journeys.md); database risks (extension availability, RLS regressions, egress) in risk_register.md (internal); migration items in [product_backlog.md](product_backlog.md).*
