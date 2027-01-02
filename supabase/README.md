# RobotID database (Supabase Postgres 17)

[architecture/database_design.md](../architecture/database_design.md) is the authoritative design (schemas §3, roles §4, enums §5, tables §7, triggers §8, RLS §9, functions §10, migration plan §16, tests §17). This folder holds 78 tables, 60 of the design's 107 and eighteen additions: the identity and privacy foundation and the publish gate for entity profiles (slice 1), sign-in, consent and Studio access (slice 2), and the workflow, learning, rights, badge, 3D-model, connections, case-study, version-history, autonomy and concept-proposal slices added since — each described in its own section below. Table, column, enum, trigger and function names match the design document exactly.

## Layout

| Path | Contents |
|---|---|
| `config.toml` | Supabase CLI config: `project_id = "robotid"`, `[db] major_version = 17`, Data API exposes `public` only, extra search path `public, extensions`, seed `./seed.sql`, auth with anonymous sign-ins and email OTP |
| `migrations/20261210000001_schemas_roles.sql` | Schemas `account content learning editorial staging ops util`; NOLOGIN roles `pub_view_owner scoring_service ops_job research_service`; schema-privilege lockdown; Supabase default grants on `public` revoked |
| `…0002_enums.sql` | The §5.1 enums this slice uses |
| `…0003_util_account.sql` | `util` audit, append-only and status-guard trigger functions; `account.users`, `user_profiles`, `age_screen_records` (no date-of-birth column), `consent_records`, `data_subject_requests` |
| `…0004_editorial_core.sql` | `editorial.staff_roles`, `policy_parameters` (grace days CHECK-capped at 27), `reviews`, `profile_versions`, `publication_events`, `change_events`; `util.has_staff_role`, `util.record_change_event` |
| `…0005_staging_sources.sql` | `staging.agents`, `activities`, `sources`, `source_snapshots` (immutable) |
| `…0006_content_lookups.sql` | `content.maturity_labels` (3 rows) and `deployment_statuses` (11 rows) with their reference data |
| `…0007_content_catalogue_evidence.sql` | `content.entities`, `claims` (generated confidence band; deferred verified-quote constraint), `claim_references` (quote verifier trigger) |
| `…0008_content_policy_assets.sql` | `content.content_policy_flags`, `asset_licences`, `assets_3d`; the `sensitive_system_no_3d` invariant (I4) enforced from both tables |
| `…0009_ops.sql` | `ops.child_use_signals`, `job_runs`, `underage_account_removals` |
| `…0010_account_functions.sql` | Age screen, sign-up trigger on `auth.users`, deletion, purge, underage removal and complaint functions |
| `…0011_editorial_publish.sql` | `editorial.entity_version_hash`, `build_entity_snapshot`, `publish_entity` |
| `…0012_rls_policies.sql` | Explicit `enable row level security` for every table, FORCE, every policy and table grant |
| `…0013_public_views_rpc.sql` | Published views and `public` RPC wrappers |
| `…0014_hardening.sql` | Revokes EXECUTE on all RobotID functions, grants back narrowly, and fails the migration if any table lacks RLS or `public` holds a table |
| `…20261211000001_staff_mfa_guard.sql` | Slice 2. `util.has_staff_role` also requires an `aal2` (MFA-verified) session; `editorial.assert_admin_mfa`; last-admin trigger `tg_staff_roles__keep_one_admin`; `staff_roles` writes only through functions |
| `…20261211000002_sign_up_consents.sql` | Slice 2. `account.complete_sign_up` records consents from sign-up metadata and supports anonymous sessions; `tg_auth_users__sync_anonymous`; `account.record_consent`, `account.set_analytics_opt_out` |
| `…20261211000003_staff_admin_functions.sql` | Slice 2. `editorial.my_staff_roles`, `grant_staff_role`, `revoke_staff_role`, `staff_directory`, `find_account_by_email` |
| `…20261211000004_public_rpc_auth.sql` | Slice 2. `public` wrappers for the functions above |
| later migrations | Editorial workflow and Studio RPCs, readiness task groups, profile updates, error reports, member documents, practice quizzes, data rights, assessed checks, the rights queue, deletion jobs, badges, re-verification, profile import, connections, 3D models, scored case studies, the Observatory, version history, kinds of source and autonomy assessments; most are described in its own section below |
| `seed.sql` | Sample content and test accounts, for local development and CI only |
| `tests/*.sql` | pgTAP suites (61 files, 2,297 assertions) |

## What is implemented

**Tables (65).**
- `account`: users, user_profiles, age_screen_records, consent_records, data_subject_requests
- `editorial`: staff_roles, policy_parameters, reviews, profile_versions, publication_events, change_events, corrections, error_reports, member_documents, source_read_confirmations
- `staging`: agents, activities, sources, source_snapshots
- `content`: maturity_labels, deployment_statuses, entities, claims, claim_references, content_policy_flags, asset_licences, assets_3d, quizzes, questions, question_options, scoring_rule_versions, competencies, progression_levels, achievement_types, learning_lenses, badges, badge_competencies, capability_nodes, claim_capabilities, assets_2d, case_studies, case_study_versions, autonomy_assessments, autonomy_assessment_claims, speculative_concepts, classification_tiers, concept_elements, concept_element_extrapolations, concept_perspectives, futures_mitigations, concept_panels
- `learning`: quiz_attempts, quiz_answers, competency_evidence, user_progress, user_ranks, user_badges, user_unlocks, case_study_attempts, rubric_scores, case_reflections
- `ops`: child_use_signals, job_runs, underage_account_removals, auth_user_deletions

Seven are additions beyond the Stage 1 table count (§7.16): `editorial.member_documents`, `editorial.source_read_confirmations`, `ops.auth_user_deletions`, `content.claim_capabilities`, `content.case_study_versions`, `content.concept_evidence_flags` and `learning.case_reflections`. The other 60 are design tables. The tables still to build are listed under "Deferred to later slices".

**RLS.** RLS is enabled on every table, and forced when the table owner has BYPASSRLS, which Supabase's `postgres` role has. Access is deny-by-default and follows the §9 matrix:
- Learners see only their own `account` rows.
- Staff access is gated by `util.has_staff_role()`.
- `research_service` reaches `staging` only.
- `ops` is not reachable by `anon` or `authenticated`.
- Each published view is owned by `pub_view_owner`. That role's base-table policies admit published rows only.

**Functions.** All are `SECURITY DEFINER` with `set search_path = ''` and fully qualified names. EXECUTE is granted narrowly.

| Function | Who can call it | Behaviour |
|---|---|---|
| `account.record_age_screen` | anon, authenticated | Computes the outcome from the date of birth and discards the date. Failed screens are counted in `ops.child_use_signals` |
| `account.complete_sign_up` | Trigger `tg_auth_users__create_account` | Every auth user needs a passed, unclaimed age screen under 30 minutes old. Email sign-ups also need `consents.terms_and_privacy = true` (slice 2) |
| `account.delete_my_account` | authenticated | Sets `pending_deletion` with a 14-day grace window. The window comes from a policy parameter and is capped below 28 days. Logs an erasure request with `due_by` |
| `account.cancel_pending_deletion` | authenticated | Restores `active` and clears both deletion columns |
| `ops.purge_pending_deletions` | `ops_job` | Erases only accounts whose window has ended, each on its own, and logs the run and any failures in `ops.job_runs` |
| `ops.remove_underage_account` | senior_editor+ | Erases immediately, with no grace window. Logs `ops.underage_account_removals` with no user identifier, plus a child-use signal |
| `account.submit_dp_complaint` | anon, authenticated | `acknowledge_by` = receipt + 30 days; `due_by` = receipt + 1 month |
| `editorial.publish_entity` | editor+ (internal checks) | See the publish checks below |
| `account.record_consent` | authenticated (own row) | Appends a `consent_records` row (`source = 'settings'`) and keeps `user_profiles` in step. See "Sign-up, consent and anonymous sessions" |
| `account.set_analytics_opt_out` | authenticated (own row) | The #DL163 objection control: records an `analytics` row (`granted = not opt_out`) and sets `analytics_opt_out` |
| `editorial.my_staff_roles` | authenticated | The caller's active role and capabilities, plus `mfa_verified` (session is `aal2`). Empty for learners. Works at `aal1` so the app can ask for MFA |
| `editorial.grant_staff_role` / `revoke_staff_role` | admin at `aal2` | See "Studio access and MFA" |
| `editorial.staff_directory`, `editorial.find_account_by_email` | admin at `aal2` | Active staff with email (from `auth.users`) and whether a verified MFA factor exists; email → account id lookup |

Later slices add the workflow, Studio, learning, rights and badge functions (`transition_status`, `record_review`, `studio_*`, `start_practice_attempt` / `submit_quiz_attempt` / `my_practice_record`, `assessed_checks` / `my_progress`, `admin_*` / `request_erasure`, `export_my_data`, `academy_catalogue` / `my_achievements`, the deletion jobs and `award_badges`); each is described in its section below.

`publish_entity` checks:
- The entity is `approved`.
- An editorial approval exists on the current version hash. Any later edit invalidates it.
- When a second approval is required (flags `second_approval_required`, `defence_variant`, `policy_level_only`, `sensitive_system_no_3d`):
  - the publisher must be senior_editor+;
  - a second approver must hold the exact role `senior_editor` (admin alone does not count) and be neither the author, nor the editorial approver, nor the policy reviewer on the same hash (#DL101);
  - a policy review and an uplift test must pass, by holders of the `policy_review` capability.
- Linked 3D assets: complete licences, checks passed, and no 3D asset on a sensitive system.
- Maturity label and non-affiliation name are set.
- At least one approved claim exists, every claim has a verified verbatim quote and a `last_verified_at`, low-band claims are labelled, and inferences have a reviewer.
- On success it writes the `profile_versions` snapshot and a `publication_events` row, publishes the approved claims, and sets `info_hazard_reviewed`.
- On failure it raises `P0001 publish_blocked: <codes>`, with the JSON array of codes in `detail`, and writes nothing.

**Views and RPC.**
- Published views: `public.robots`, `public.evidence_profiles`, `public.published_claims` and `public.claim_sources` (`claim_sources` never shows snapshot text). All are owned by `pub_view_owner` with `security_invoker = false`, the choice documented in §3. They therefore trip Supabase's "security definer view" linter.
- `public.my_settings` uses `security_invoker = true`.
- Later slices add `public.corrections_log` and the `public` wrappers for the Studio, learning and rights functions (`studio_*`, `start_practice_attempt`, `submit_quiz_attempt`, `assessed_checks`, `my_progress`, `my_practice_record`, `academy_catalogue`, `my_achievements`, `export_my_data`, `request_erasure`, `admin_*`, `report_error`, `member_documents`, `transition_status`, `record_review`); each is listed in its section below.
- RPC wrappers in `public`: `record_age_screen`, `submit_dp_complaint`, `delete_my_account`, `cancel_pending_deletion`, `publish_entity`, `remove_underage_account`, and from slice 2 `record_consent`, `set_analytics_opt_out`, `my_staff_roles`, `grant_staff_role`, `revoke_staff_role`, `staff_directory`, `find_account_by_email`.

## Sign-up, consent and anonymous sessions (slice 2)

The web app calls `public.record_age_screen(...)`, then `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: { age_screen_id, consents } } })`, or `supabase.auth.signInAnonymously({ options: { data: { age_screen_id } } })`. GoTrue inserts `auth.users`, and the trigger `tg_auth_users__create_account` (`account.complete_sign_up`) either creates every row or refuses the sign-up by raising (GoTrue then reports a database error and no user exists).

`consents` is an object of consent key → boolean:

| Key | Rule | Recorded as |
|---|---|---|
| `terms_and_privacy` | Required `true` for an email sign-up (`consent_required` otherwise) | `terms_18_plus` and `privacy_notice` rows, version = the age screen's `terms_version` |
| `retrieval_reminders` | Optional opt-in, default off | a `retrieval_reminders` row; `user_profiles.retrieval_reminders_opt_in` |
| `learning_gain_study` | Optional opt-in | a `learning_gain_study` row |
| `analytics` | Optional. Not a consent: #DL163 relies on the PECR statistical-purposes exception with an opt-out. `true` = notice acknowledged, no objection; `false` = objection | an `analytics` row; `user_profiles.analytics_opt_out = not value`. Omitted = no row, `analytics_opt_out = false` |

Any other key or a non-boolean value refuses the sign-up (`consents_invalid`).

- **Anonymous sessions** (`is_anonymous = true`) need the passed age screen but may omit `consents`. They get the `terms_18_plus` row from the age screen, as in slice 1. If they do send `consents`, the same rules apply.
- **Linking an email** to an anonymous user flips `auth.users.is_anonymous`. Trigger `tg_auth_users__sync_anonymous` copies that to `account.users.is_anonymous_session`. The app then calls `public.record_consent('terms_and_privacy', true)`.
- **Later changes** go through `public.record_consent(p_consent_key, p_granted)`, with the same keys. Withdrawing `terms_and_privacy` is refused: that is account deletion. The version recorded is the account's `terms_version_accepted`.
- Consent rows are append-only. The current state is the latest row per kind; `user_profiles` holds the fast-read values.

## Studio access and MFA (slice 2; AUTH-04, AUTH-07, SEC-09)

- **Every staff privilege needs `aal2`.** `util.has_staff_role()` returns true only when the JWT's `aal` claim is `aal2`. Every staff RLS policy and staff function goes through it, so a staff member signed in with an email code only (`aal1`) has learner access and nothing else.
- **Role administration** goes through `public.grant_staff_role(p_user_id, p_role, p_capabilities)` and `public.revoke_staff_role(p_user_id)`, admin at `aal2` only. An admin at `aal1` gets `42501 mfa_required`; anyone else gets `42501 not_authorised`.
  - No self-grant and no self-revoke.
  - The target must be an active, non-anonymous account.
  - Changing a role or its capabilities revokes the active row and inserts a new one, so `staff_roles` keeps the history.
  - Changes are serialised with an advisory lock.
  - The trigger `tg_staff_roles__keep_one_admin` refuses any update or delete that would leave no active admin.
  - `authenticated` has no INSERT/UPDATE/DELETE grant on `editorial.staff_roles`.
  - The existing `tg_staff_roles__change_event` trigger writes every grant and revocation to `editorial.change_events`, with the calling admin as `actor_id`.
- **First admin on a hosted project.** No admin exists yet, so nobody can call `grant_staff_role`. The project owner inserts the first row in the SQL editor, after that person has signed up through the app (invite their address first, see [Who can open an account](#who-can-open-an-account)): `insert into editorial.staff_roles (user_id, role, granted_by) values ('<user id>', 'admin', '<user id>');`. Then they enrol TOTP in the app.

## Review workflow and Studio content (slice 3; STU-01, STU-02, STU-04, STU-05)

- **`editorial.transition_status`** (entity profiles): `draft → automated_checks` runs the checks and lands in `editorial_review` (pass) or stays in `draft` (fail, with an `automated_checks` review listing the failures). `editorial_review → policy_review | approved`, `policy_review → second_approval | approved`, `second_approval → approved`, and back to `draft` with a note. Each step re-checks the reviews on the current version hash. It returns `{status, failures}` (the design said `void`).
- **`editorial.record_review`** is now the only way to write `editorial.reviews` (the direct-insert policy is dropped). Claims: `accept` / `reject`, never by the claim's author or last editor; accept needs a verified quote and sets `last_verified_at`. Entities: editorial review not by the author or submitter; policy and uplift test need the `policy_review` capability; second approval needs a senior editor who has not reviewed this version. A rejection, requested changes, or a failed or unsure policy or uplift review returns the profile to `draft`.
- **Claims**: new claims start `proposed`; status changes only through `record_review` / `publish_entity`; editing a reviewed claim, or adding or removing a quote, returns it to `proposed`; published claims are immutable.
- **Published profiles are locked**: the entity row and its claims cannot be edited, and no claims can be added. Updating a published profile (a new version), withdrawal and corrections are covered in "Updating, correcting and withdrawing published profiles" below.
- **Studio RPCs** in `public` (`studio_entities`, `studio_entity`, `studio_sources`, `studio_save_entity`, `studio_add_source_snapshot`, `studio_add_claim`, `studio_delete_claim`, `studio_add_reference`, `transition_status`, `record_review`): SECURITY DEFINER, each checks for an editor at aal2. Sources are entered by editors (the editor is the provenance agent of a `fetch` activity); `studio_add_reference` finds the quote in the snapshot text and the verify trigger confirms it.
- Not in the Studio yet: setting content-policy flags (so the policy and second-approval steps only appear for flags set in SQL), external review records, corrections.

## Readiness kinds of work (Revision 2.8; RDY-02, RDY-08)

- `util.work_task_groups()` lists the twelve kinds of work. `studio_add_claim` accepts an optional `task_group` from that list and stores it in `content.claims.qualifiers_json` as `{"task_group": code}`; anything else is refused (`invalid_task_group`). `studio_entity` returns each claim's `qualifiers_json` so reviewers see the tag.
- `qualifiers_json` was already in `editorial.entity_version_hash` and in the published snapshot, so the tag is reviewed and published with its claim and needs no new column.

## Updating, correcting and withdrawing published profiles

- `editorial.reopen_entity` (Studio: "Update this profile") moves a published profile back to draft for its next version. `public.evidence_profiles` now shows the live published version whenever `published_version_id` is set and the profile is not withdrawn, so readers keep seeing the published version while the next one is drafted and reviewed. The live-row views (`robots`, `published_claims`, `claim_sources`) still require `status = 'published'`.
- Published claims stay locked. `editorial.set_claim_retired` retires one from the next version (`rank = 'deprecated'` with a reason, which changes the version hash); on the next publish, `tg_entities__new_published_version` marks retired claims `superseded`.
- `editorial.corrections` (new table, 27 in total) records public corrections against the live version (`log_correction`, or the optional correction when reopening). They become public in `public.corrections_log` when the next version is published. Rows cannot be deleted or changed, except that the superseding version is filled in once.
- `editorial.withdraw_entity` (senior editor or admin) takes a profile off the public site at once and logs a `withdraw` publication event; `public.corrections_log` lists it with its reason. Withdrawn profiles cannot be edited or reopened.

## Error reports

- `public.report_error(p_body, p_slug, p_page_path)` is open to anyone (anon or signed in) and is the only way to write `editorial.error_reports` (28 tables in total). It asks for nothing about the reporter: a signed-in report keeps the account link (nulled on erasure by `on delete set null`), an anonymous one keeps none. A slug must name a live published profile; a report about the site has no target (a deliberate deviation from the design's NOT NULL target) and an optional page path.
- Limits: 10 reports per account per day and 60 anonymous reports per hour across the site; the web server also allows 5 per visitor per 10 minutes (memory only, nothing stored).
- Only editors can read reports (`studio_error_reports`), and they change only through `studio_set_error_report_status` (Done or No change needed need a note). The clean-up removes closed ones after their period, once it is switched on (Data retention, below).
- `editorial.change_events` gets the status, target and staff member only (`editorial.record_error_report_change`, migration `20270127000001`). Rows written before it are redacted by `20270128000001` (`editorial.redact_error_report_log`, granted to nobody): the only change ever made to this log, and it is logged there. `util.record_change_event` copies whole rows, so never attach it to a table with readers' data.

## Practice quizzes and server-side scoring (Phase 4, increment 1; ADR-010)

Migration `20261217000001_practice_quizzes.sql` adds six tables (35 in total) and the first scoring path.

- **Content.** `content.quizzes`, `questions` and `question_options` hold the lesson checks, `content.scoring_rule_versions` the rule that scores them (`quiz_keyed` / `quiz-keyed-v1`, seeded). No client role can read these tables. A senior editor publishes the checks from the Studio (`/studio/lessons` → `studio_import_practice_quizzes`); the questions come from the lesson code, with a sha256 `source_hash` so a reader can only save answers to the version that is published. A changed question gets a new `item_version`; a question left out is retired, never deleted. Only `purpose = 'practice'` is allowed for now (`ck_quizzes__practice_only`).
- **Learner data.** `learning.quiz_attempts` and `quiz_answers`: own rows only (S(O)), no client writes. `start_practice_attempt` (30 per account per hour; voids earlier unfinished attempts on the same quiz) returns the questions without keys; `submit_quiz_attempt` checks every answer belongs to a served question; `my_practice_record` returns the reader's latest scored result per quiz. Rows are erased with the account (`on delete cascade`).
- **Scoring.** The `score-attempt` Edge Function (`supabase/functions/score-attempt`) verifies the reader's token, then, in one transaction as `scoring_service` (`set local role`), calls `learning.get_scoring_bundle` (the only way to read keys), scores with `@platform/scoring` (`scoreQuizAttempt`), and writes with `learning.apply_score_result` (idempotent per rule version). Only `scoring_service` may execute those two functions; the migration grants `scoring_service` to `postgres`, the role of the function's `SUPABASE_DB_URL`.
- **Practice is feedback only** (CPF rule 3): no competency evidence, progress, ranks or badges are written. Assessed checks, evidence, levels, ranks and badges arrive in the increments below.
- `deploy-db.yml` deploys the function after the migrations (`supabase functions deploy score-attempt`, bundled with Docker so the import map can reach `packages/scoring`). CI type-checks it with Deno and runs it in the integration job.
- Tests: `tests/016_practice_quizzes.sql` (28 assertions); integration test (p) in `apps/web/e2e-integration/practice.spec.ts`.

## Assessed checks, evidence, levels and ranks (Phase 4 increment 3; ACA-02 to ACA-05, PRF-01)

Migration `20261219000001_assessed_checks.sql` (five new tables, 40 in total):
- **Lookups** `content.competencies` (5, weights 25/20/20/20/15) and `content.progression_levels` (5 ranks). Rule versions `quiz-held-out-v1` (pass ratio 0.8, re-check after 7 days) and `progression` / `placeholder-v0`, both marked pending calibration.
- **Checks** are quizzes with `purpose = 'retrieval_check'`, a competency, a level (1–3; Contribute only through reviewed artefacts), `draw_count`, and an attempt limit per period. Their banks are held-out questions imported by a senior editor (`studio_import_assessed_checks`) from the private content repository, at least twice `draw_count` so a re-check can use unseen questions. The Studio checks the file first (`apps/web/lib/learning/check-import.ts`): a recorded review by someone other than the author, exactly one right answer per question, and answers that cannot be guessed by length. `seed.sql` adds a placeholder `sample-check` for development and CI only.
- **Taking a check:** `start_assessed_attempt` draws unseen questions first, without keys, and refuses a confirmed level, an early re-check or a reader over the attempt limit (every start counts). `submit_quiz_attempt` is shared with practice.
- **Scoring:** `apply_score_result` creates provisional `learning.competency_evidence` with `recheck_due_at`, or confirms it when a due re-check is passed; it refuses a pass the stored answers do not reach. The Edge Function then calls `get_progression_bundle`, computes levels and ranks with `@platform/scoring` (`computeProgression`), and `apply_progression` writes `learning.user_progress` and `learning.user_ranks`, refusing levels without confirmed held-out evidence, skipped ranks, or any downgrade (also a trigger on `user_progress`).
- **Reading:** `assessed_checks()` (anyone; state for a signed-in reader), `my_progress()` (own levels, pending re-checks, ranks). The export now includes levels, evidence and ranks.
- Deviations: no `retrieval_schedule` table (the re-check date is on the evidence row); partial points are always 0; special achievements come later (badges are in increment 5); the entry rank needs one scored check or saved lesson check.
- Tests: `tests/018_assessed_checks.sql` (30 assertions); integration test (c).

## Version history (EVD-03)

- `profile_history(slug)` (migration `20270103000001_profile_history.sql`, anon) compares each published version of a live profile with the one before: claims added, claims retired with the day they were first published, and the deployment status before and after. A retired disputed allegation is listed without its value, the editors' reason for retiring a claim is not returned, and a withdrawn profile has no history. Three assertions in `tests/013_profile_updates.sql`.

## Kinds of source (EVD-08)

- `profile_source_types(slug)` (migration `20270104000001_source_types.sql`, anon) gives the tier and state-linked mark of each source the live version quotes. The kind belongs to the source, so it is not copied into published versions: older profiles show it without republishing, and a correction applies everywhere.
- `studio_set_source_kind(id, tier, state_linked)` is for senior editors, because the change is public at once. `staging.sources` keeps who changed it last, not a history. Six assertions in `tests/013_profile_updates.sql`.

## Autonomy assessments (EVD-05)

- `content.autonomy_assessments` and `autonomy_assessment_claims` (migration `20270105000001_autonomy_assessments.sql`) record, per mode and use, how much a robot does by itself, its supervision, whether teleoperation is reported, the editor's reasoning and the supporting claims. `studio_autonomy`, `studio_save_autonomy` and `studio_delete_autonomy` are for editors, on unpublished drafts only.
- An assessment is part of the version hash and the published snapshot, so it needs the usual review. Any mode except `not_established` needs an approved, non-marketing claim of at least medium confidence, checked at submission. High autonomy must state its limits; a defence context takes no mode.
- `entity_version_hash`, `build_entity_snapshot` and `entity_automated_checks` now wrap their earlier bodies, renamed `…_base`. Change the `_base` function for anything else.
- A missing assessment does not block publishing yet. 18 assertions in `tests/031_autonomy_assessments.sql`.

## Importing a concept draft (DNX-01)

Migration `20270117000001_concept_import.sql` (no new table) adds `studio_import_concept_draft(document, concept)` for editors.
- **When:** the concept is approved for drafting, has the same code name as the file, and has no element, text, safeguard or panel yet. An import never overwrites work.
- **What:** it records a snapshot of each source, then calls the same functions as the Studio's forms, so every rule applies and every quote is checked word for word. The importing editor is the author.
- **All or nothing:** one transaction. An error names the part of the file (`import_failed: element “…” — cause`).
- `sort_order` on `concept_elements`, `futures_mitigations` and `concept_panels` keeps the order of the file, because the rows of one import share a `created_at`.
- 20 assertions in `tests/041_concept_import.sql`.

## When the evidence behind a concept changes (DNM-13)

Migration `20270118000001_concept_evidence.sql` adds `content.concept_evidence_flags`. Triggers write a row, never a person:
- **A newer copy of a source** (`staging.source_snapshots`) that does not contain a quote the concept takes from that source.
- **A retired claim:** a claim about a robot becomes `superseded`, and it rests on a source the concept quotes. Concept elements have no `claim_id`, so the source is the link.
- **Which concepts:** those on the site or in review. A draft that was never published is left out.
- **Effect:** a published concept becomes `due_for_review`. Readers keep the published copy. No concept becomes `published` while a change is open.
- **Answer:** `studio_settle_concept_evidence(flag, note)`, any editor who did not write the concept. The last answer puts it back to `published`. Otherwise it goes back to draft or is withdrawn.
- **Limits:** a new copy exists only when someone records one; pages are not fetched again automatically (RE-06). Someone who pastes another passage of the same page also raises a flag.
- **Readers** see “Source under review” beside each statement that quotes such a source: `published_concept` lists the addresses in `under_review` (`20270120000001_source_under_review.sql`).
- 20 assertions in `tests/042_concept_evidence.sql`.

## Publishing concepts (STU-09, last slice)

Migration `20270116000001_concept_publishing.sql` (no new table) adds `speculative_concepts.published_version_id`.
- **Publishing:** `studio_publish_concept(concept, summary, version)`, a senior editor, from approved. It checks that every review is about exactly this version, then stores an immutable copy in `editorial.profile_versions` and an event in `editorial.publication_events`.
- **Readers** get that copy from `published_concept(slug)` and `published_concepts()`. It holds no name of an editor or reviewer, no prompt and no contract.
- **Changing it:** `studio_reopen_concept` also works from published. Readers keep the published copy until the next one.
- **Withdrawing:** `studio_withdraw_concept(concept, reason)`, a senior editor, at any time while a copy is public.
- **After a withdrawal** `withdrawn_concept(slug)` gives readers the name and the day, never the reason (`20270119000001_concept_notices.sql`).
- **Images:** a Storage policy lets visitors read a file while `concept_image_is_public(path)` is true.
- "The first concepts", which need an external review, are now counted from what was ever published.
- A concept never appears among the robots or their changes, although both keep their versions in `editorial.profile_versions` (DNM-12).
- 33 assertions in `tests/040_concept_publishing.sql`.

## Concept images (STU-10)

Migration `20270115000001_concept_images.sql` (one new table, 66 in total): `content.concept_assets`, and `speculative_concepts.hero_concept_asset_2d_id`.
- **Adding:** `studio_add_concept_image(concept, fields)`, any editor, while the concept is a draft. The record says how the image was made, by whom, with which tool and prompts (AI), and under which terms or contract. The function writes the fiction label and the caption; nobody types them.
- **Reviewing:** `studio_review_concept_image(fields, image)`, for an editor with the `asset_review` capability who did not add it. One "no" in the seven checks rejects the image. The rights record is reviewed in the same step.
- **Main image:** the first approved image, or the one chosen with `studio_set_concept_main_image(image)`. A concept cannot be submitted without one. Approved images are part of the version its reviewers read.
- **Removing:** `studio_remove_concept_image(image)` keeps the row, the file and the review.
- **Files** are in the private bucket `concept-images`, named by their hash and stored unchanged. The Studio shows them through links that expire. Visitors can read an image only while a published concept shows it.
- Not built: writing AI marks (IPTC, C2PA) into the file, 3D models and clips.
- **Reminder:** `studio_concepts` counts the images that wait for a review, for the Studio dashboard (`20270119000001_concept_notices.sql`).
- 29 assertions in `tests/039_concept_images.sql`.

## Concept review (STU-09, fourth slice)

Migration `20270114000001_concept_review.sql` (no new table) takes a finished concept from draft to approved: editorial review, policy review with the uplift test, second approval and, where needed, external review.
- **Submitting:** `studio_submit_concept(concept)` refuses a concept with anything missing. Its texts and images are then locked.
- **Reviewing:** `studio_review_concept(fields, concept, version)` records one step and moves on. The version is a hash of everything the reviewer read, so a decision is about exactly that. Any reviewer can send the concept back with a reason.
- **Uplift test:** five written answers. One "yes" or "unsure" sends the concept back, whatever the reviewer chose. One question is about its images.
- **Who:** nobody who proposed, submitted, wrote or last changed a part reviews it. The policy review needs the `policy_review` capability. The second approver is a senior editor who did no earlier review of the same version, so a concept needs at least three people.
- **External review:** `studio_record_concept_external_review(fields, concept, version)`, for a concept of high sensitivity, one flagged for it, and the first ones published. How many count as first is the policy parameter `external_review_first_n_concepts` (6).
- **Taking back:** `studio_reopen_concept(concept, reason)`, any editor, from review or approved.
- 29 assertions in `tests/038_concept_review.sql`.

## Science panels (STU-09, third slice)

Migration `20270113000001_concept_panels.sql` (one new table, 65 in total): `content.concept_panels`.
- **A panel** has a topic, an explanation of at most 200 words, one line on what would have to be true, and the elements it rests on (at least one, all of the same concept).
- **Citations** are an array, so triggers do the work of a foreign key: a panel cannot cite another concept's element, and a cited element cannot be deleted.
- **What is missing:** `editorial.concept_panels_missing(concept)`: a concept needs one panel, a fully developed one three. Publishing will have to find it zero.
- **Functions:** `studio_save_concept_panel(concept, fields, panel)` and `studio_delete_concept_panel(panel)`, for editors, only while the concept is a draft. `studio_concept` now returns the panels too.
- 15 assertions in `tests/037_concept_panels.sql`.

## Concept perspectives and safeguards (STU-09, second slice)

Migration `20270112000001_concept_perspectives.sql` (two new tables, 64 in total): `content.concept_perspectives` and `content.futures_mitigations`.
- **Perspectives:** one Dream, one Nightmare and one Dual use text for each concept. `content.perspective_section_keys` lists the sections each has, and a CHECK refuses any other. Texts can be saved unfinished.
- **Safeguards:** each has a kind, what it does and who acts. One that exists today must cite a real document; any other is a fictional design proposal. They belong to the Nightmare.
- **What is missing:** `editorial.concept_text_gaps(concept)` lists empty sections, the companion text ("What could go wrong, and who is left out?" or "What you can do"), who benefits and who bears the risk, a content note when the sensitivity is not standard, and fewer than three safeguards. Publishing will have to find it empty.
- **Functions:** `studio_save_concept_perspective(concept, fields, perspective)`, `studio_save_concept_safeguard(concept, fields, safeguard)` and `studio_delete_concept_safeguard(safeguard)`, for editors, only while the concept is a draft. `studio_concept` now returns the texts too.
- The database cannot tell whether a Nightmare text says too much. That stays with the policy review and the written uplift test.
- 24 assertions in `tests/036_concept_perspectives.sql`.

## Concept elements (STU-09, first slice)

Migration `20270111000001_concept_elements.sql` (three new tables, 62 in total): the lookup `content.classification_tiers`, `content.concept_elements` and `content.concept_element_extrapolations`.
- **Tiers:** every element has one of the five tiers, and its readiness band must fit the tier. Fictional elements have no band, no maturity and no source.
- **Sources:** the quote must be word for word in a recorded source. A trigger sets `quote_verified`; a caller's own value is ignored.
- **Projections:** a hypothetical element names the research-demonstrated or emerging elements of the same concept that it is projected from. Those cannot be deleted, or change to another kind of tier, while it does.
- **What is missing:** an element may be saved before its source is found. `editorial.concept_element_gaps(concept)` lists fewer than six elements, a missing quote, a source that was not read in full and a missing projection. Publishing will have to find it empty.
- **Functions:** `studio_concept(id)`, `studio_save_concept_element(concept, fields, element)` and `studio_delete_concept_element(element)`, for editors, only while the concept is a draft.
- Not built yet: `claim_id`, the hotspot columns, `uplift_review_id` and `is_published` (§7.8), and publishing. Nothing is public.
- 28 assertions in `tests/035_concept_elements.sql`.

## Concept proposals (STU-08)

Migration `20270110000001_concept_proposals.sql` (one new table, 59 in total): `content.speculative_concepts` holds the proposal and its status only. The other columns of `database_design.md` §7.8 come with the concept editor.
- **Proposing:** `studio_propose_concept(fields, id)`, any editor. The premise starts with "FICTIONAL" and has at most 150 words. A proposal that waits or was rejected can be revised, which makes it wait again.
- **Deciding:** `studio_decide_concept(decision, hazard, id, notes, version)`, only with the `creation_approval` capability (the editorial lead), and not by the person who proposed or last changed it. The version is a hash of the text, so the decision is about what the lead read. Every decision is a `creation_approval` row in `editorial.reviews`.
- **The gate:** a CHECK refuses any status past the proposal without an approval, a trigger refuses an approval that is not a real one for that concept, and an approval cannot be taken back. Staff can read the table but not write it.
- **Flags:** every concept gets `fictional_concept` and `second_approval_required`, which nobody can clear.
- Nothing about a concept is public. The Studio does not send the editorial lead an email; the dashboard shows what waits.
- 26 assertions in `tests/034_concept_proposals.sql`.

## Content-policy flags (STU-11)

Migration `20270109000001_policy_flags.sql`:
- **Setting one:** `studio_set_policy_flag(flag, id, reason, set)`. Any editor can set `sensitive_system_no_3d`, `policy_level_only`, `defence_variant`, `second_approval_required` or `content_note` on a profile that is not withdrawn, because a flag only adds checks. On a published profile it applies to the next version. `external_review_required` has its own function (below), and publishing sets `info_hazard_reviewed`.
- **Clearing one:** a senior editor or admin who did not write the profile, with a reason, and only while it is a draft. `policy_flag_clear_guard` now asks for a senior editor for every flag, also on a direct table update; a cleared flag stays cleared.
- **Audit:** the flag row keeps both reasons and dates, `editorial.change_events` logs each change, and the Studio reads the whole list from `gate.policy_flags`.
- **Display:** `two_d_only_profiles()` (anon) lists the published profiles flagged `sensitive_system_no_3d`. It is read live, so the flag takes a robot's 3D view away without a new version.
- **The note for readers** (`20270121000001_profile_content_note.sql`): `content_note` needs a `p_reader_note` of 20 to 500 characters. It can be set or changed on a draft or a published profile, not during the reviews, because it is part of the version: `entity_version_hash` and `build_entity_snapshot` include it when there is one, and are unchanged when there is none. Readers see it as `content_note` in the published snapshot. The reason stays private.
- 27 assertions in `tests/033_policy_flags.sql`.

## External reviews (STU-14)

Migrations `20270108000001_external_review_flag.sql` (the policy flag) and `20270108000002_external_review.sql`:
- **Requiring one:** `studio_require_external_review(id, reason, required)`. Any editor can require it; only a senior editor or admin who did not write the profile can drop it. Both reasons are kept on the flag.
- **Recording one:** `studio_record_external_review(id, fields)`, for a senior editor or admin who neither wrote nor submitted the profile. It adds an `external` row to `editorial.reviews` with the reviewer's name and role, scope, date, where the signed document is kept, and the result. The document is not uploaded. The row is bound to the version hash, so any change needs a new review.
- **The gate:** `tg_entities__external_review_guard` refuses `approved` and `published` while the review is required and missing, whichever function makes the change. A failed review returns the profile to draft and stands for that version, even if another reviewer passes it.
- It covers profiles. Case studies and concepts have no approval step in the database yet; Dragonfly's rule of several named reviewers (DNC-06) comes with them.
- 24 assertions in `tests/032_external_review.sql`.

## Observatory (EP-26; OBV-01, OBV-02)

- `published_changes()` (migration `20270101000001_published_changes.sql`, anon) lists every published version of each live profile with counts of claims added, checked again and retired since the version before it, and the deployment status before and after. It is computed on read from the immutable `editorial.profile_versions`; there is no `ops.observatory_snapshots` table yet (OBV-05). A withdrawn profile leaves this list, so a past month can lose an entry; the withdrawal itself stays in `corrections_log`.
- Tests: two of the assertions in `tests/013_profile_updates.sql`; `e2e-integration/observatory.spec.ts`.

## Scored case studies (EP-23; CSE-01, CSE-03, CSE-05, CSE-06)

Migration `20261231000001_scored_case_studies.sql` (four new tables, 55 in total):
- **Cases** are `content.case_studies` (title, role, debrief) and immutable `content.case_study_versions`: the public definition and, in a separate column, the scoring key. Neither table has grants or policies. `case_study(slug)` returns the latest version without the key; only `scoring_service` reads the key.
- **Importing:** `studio_import_case_studies` (senior editor) publishes cases from the private content repository. An unchanged case keeps its version; a changed one gets the next. The Studio checks the file first (`apps/web/lib/cases/case-import.ts`): a recorded review by someone other than the author, the engine's rules on every path, one key per scored criterion, and no key that rewards choosing everything. `studio_withdraw_case_study` takes a case off the site and keeps readers' results.
- **Submitting:** `submit_case_attempt` pins the current version and stores only stage, option and selected reasons (never free text), at most 10 in 24 hours. Working through a case without asking for a score stores nothing.
- **Scoring:** the Edge Function (`kind: "case"`) replays the path with `@platform/case-engine`, scores with `scoreCaseAttempt`, and writes `learning.rubric_scores` through `apply_case_score`, which needs exactly one score for each criterion on the reader's path. The chosen option is never an input.
- **Progress:** `get_progression_bundle` now lists scored cases, so ranks that ask for one can be reached. No competency evidence is written: how rubric levels map to competency levels is not calibrated. Any scored case counts for the third rank, whatever its levels.
- Deviations from `database_design.md` §7.9 and §7.11: definition and key are documents on the version row instead of nine tables; responses are on the attempt; the R6 balance cap, R7, and `dn_seven_stage` come later; free text is one note per case, not one per stage.
- **Evidence and content notes** (CSE-06, CSE-08; migration `20261231000002_case_evidence_and_notes.sql`): a case may link a stage to a published claim (`{stageId, profile, property, note}`). Import refuses a link unless exactly one preferred claim of a published profile has that property; `case_study` resolves it again on every read, so evidence we stop publishing drops out of the debrief. A content note has a topic, what the case does not contain and a summary; a note on one stage is `contentNote` in the definition. Skipping happens in the browser and stores nothing.
- **Reflections** (CSE-04; migration `20270102000001_case_reflections.sql`): `learning.case_reflections` holds one private note per reader and case. The table has no grants or policies; `my_case_reflection` and `save_case_reflection` (an empty note deletes it) act on the caller's own note only. Scoring has no access, no staff function reads it, and it is in the data export and goes with the account.
- **Featured case** (HOME-04; migration `20270107000001_featured_case.sql`): a senior editor picks at most one published case for the home page with `studio_feature_case_study(slug, featured)`; `featured_case_study()` returns its public text to anyone, or null. Withdrawing a case ends its feature.
- Tests: `tests/028_scored_case_studies.sql` (40 assertions), `tests/029_case_evidence_and_notes.sql` (10), `tests/030_case_reflections.sql` (14); `e2e-integration/cases.spec.ts`.

## Data-rights queue and explicit erasure (AUTH-08, AUTH-05 UI, PRF-05)

Migration `20261220000001_rights_queue.sql`:
- `account.request_erasure()` (Profile): an explicit erasure request (`web_form`), acknowledged at once, due within one month; asking again returns the open request; signing in does not cancel it.
- Admin at aal2 only (`editorial.assert_admin_mfa`): `admin_dp_requests(queue, include_closed)` lists complaints or erasure/rectification requests with deadlines and overdue flags computed on read (`ack_overdue`, `overdue`, `due_soon`); `admin_log_dp_request` records requests received by email or post (deadlines from the day received); `admin_update_dp_request` moves status forward only, requires an outcome to respond or close, and records an extension (not for complaints; at most three months from receipt) with its reason; `admin_erase_on_request` erases a linked, non-staff account immediately and closes the request.
- Every admin change is written to `editorial.change_events` with status and date fields only (`account.log_dsr_change`): complaint text and contact addresses never enter the audit log, which editors can read.
- Not yet: a scheduled overdue alert (flags are computed when the queue is opened) and email acknowledgements. Deleting the `auth.users` row after erasure is done by the deletion jobs (`20261221000001_deletion_jobs.sql`).
- Migrations `20270128000003` and `20270128000004` add access, portability, restriction and objection requests (`submit_rights_request`, open to anyone), the identity check and owner (`admin_handle_dp_request`), how the answer was sent, and a history read from the change log. How to work them: [requests](../docs/compliance/rights-requests.md).
- Tests: `tests/019_rights_queue.sql` (23 assertions) and `tests/048_rights_requests.sql` (36); integration test (r).

## Scheduled deletion jobs (PRF-05, AUTH-05, #DL123, #DL165)

Migration `20261221000001_deletion_jobs.sql`:
- `ops.auth_user_deletions`: the Auth user ids still to remove. `account.erase_account()` enqueues every erasure, so the self-service purge, underage removal and erasure on request all pass through it. No grants, RLS forced, no policy: only the definer functions touch it.
- `ops.delete_auth_user(uuid)`: deletes the `auth.users` row (GoTrue's identities, sessions, refresh tokens and MFA factors cascade) and the queue row. On failure it records only the SQLSTATE and leaves the row queued.
- `ops.purge_auth_users()`: the daily drain. Gives up on a row after five attempts, logs to `ops.job_runs` (`rows_affected`, and a note when anything is stuck), and keeps no identifier once a row succeeds.
- `ops.schedule_maintenance()`: idempotent. Creates `purge-pending-deletions` (03:17 UTC), `purge-auth-users` (03:47 UTC), `purge-expired` (04:17 UTC) and `purge-expired-invites` (04:47 UTC). Each migration that changes it has to keep the other jobs; `tests/020` checks them by name. Re-run it after a restore or on a new project: `select ops.schedule_maintenance();`
- The migration fails if the deploy role cannot delete from `auth.users`, rather than deploying a purge that would keep every deleted reader's email address.
- **pg_cron.** The migration enables `pg_cron` where the deploy role may, and creates the schedules only when it is installed **and** preloaded (`shared_preload_libraries`). Otherwise it logs a notice and schedules nothing: enable pg_cron, then run `select ops.schedule_maintenance();`. Re-run that after a restore or on a new project.
- Immediate paths skip the queue: `account.erase_on_request` and `ops.remove_underage_account` delete the Auth row in the same transaction.
- Why not the `delete-auth-user` Edge Function: [ADR-016](../architecture/adr/ADR-016-auth-user-deletion-in-the-database.md). It needs no `service_role` key in any runtime, and pgTAP covers it.
- Tests: `tests/020_deletion_jobs.sql` (26 assertions).

## Core badges and the Academy framework (Phase 4 increment 5; ACA-06, ACA-12)

Migration `20261222000001_badges.sql` (six new tables, 47 in total):
- **Lookups.** `content.achievement_types` (2 rows; neither category counts towards a rank, I12), `content.learning_lenses` (7) and the badge rule version `badge-confirmed-evidence-v1`, marked pending calibration.
- **Catalogue.** `content.badges` (the eight core badges from database_design.md §15) and `content.badge_competencies`. Every badge needs Apply (level 2) in the competencies it names; Human Oversight unlocks no lens. No client role can read these tables: the catalogue comes from `academy_catalogue()`.
- **Awarding.** `learning.user_badges` and `learning.user_unlocks`. The score-attempt Edge Function calls `learning.award_badges` in the same transaction as `apply_progression`, as `scoring_service`. A badge is written only when every competency it names has a confirmed level at or above its minimum, and the row records the confirmed evidence ids it rests on (a trigger checks them). One award per badge; never edited or revoked (trigger; DELETE remains for the erasure cascade).
- **Reading.** `academy_catalogue()` (anyone: five competencies, four levels, five ranks, seven lenses, eight badges) and `my_achievements()` (own badges, unlocked lenses and progress towards each badge). The export now includes badges and unlocked lenses.
- **`/academy`** (ACA-12) explains the framework, ranks and badges, with the separate "Dreams & Nightmares achievement" category, and overlays the reader's own state. `/journey` lists earned badges; an assessed-check result names a badge earned by the confirmation.
- **Not in this increment.** Special achievements are catalogue-only: the Dreams & Nightmares challenge engine does not exist yet, so none is awarded and there is no `user_special_achievements` table. No Open Badges 3.0 columns (nothing is issued, DL36) and no Studio badge editing. Criteria and thresholds are placeholders pending calibration.
- **Evidence behind each badge** (PRF-02, `20270106000001_badge_evidence.sql`): `my_achievements()` lists the confirmed results an award rests on: competency, level, check and dates, never questions or answers.
- Tests: `tests/021_badges.sql` (31 assertions); `/academy` is in the accessibility sweep and an integration test checks the catalogue.

## Data rights (PRF-04, PRF-05, PRF-07)

Migration `20261218000001_data_rights.sql`:
- `account.export_my_data()` (`public` wrapper, authenticated): the caller's account (with email), age-screen outcome, settings, consents, data-subject requests, error reports and practice attempts with the wording of each question and the options they chose. No answer keys, no other person's data, no staff identities. Logged as a closed `export` request; one per account per hour (`53400 rate_limited`). Not yet included: `editorial.change_events` audit rows that mention the account (handled on request by an admin).
- `account.submit_dp_complaint` gains limits: 5 per account per day, 60 per hour from visitors without an account across the site.
- Deletion uses the existing `account.delete_my_account` (14-day grace window); the Profile now has the form.
- Tests: `tests/017_data_rights.sql` (14 assertions); integration test (d).

## Display preferences (PRF-03)

Migration `20261223000001_display_preferences.sql` (no new tables: the columns already existed on `account.user_profiles` with privacy-protective defaults):
- `account.set_my_preferences(p_reduced_motion, p_prefer_2d, p_text_size, p_show_content_notes default null)` (`public` wrapper, authenticated, own row only): `text_size` is `default`, `large` or `x_large`; nulls are refused. Returns the stored values. `public.my_settings` already exposes them.
- The web app mirrors the values in the browser's `localStorage` and applies them before first paint; signing out clears that copy.
- `p_show_content_notes` (migration `20270125000001_content_note_preference.sql`): on by default; left out, it keeps the stored choice. Off folds the note on robot pages and case studies to one line that opens; nothing is removed, and Dreams & Nightmares concepts and cases always show theirs in full.
- Tests: `tests/022_display_preferences.sql` (13 assertions); integration tests in `e2e-integration/sign-in.spec.ts` and `cases.spec.ts`.

## Re-verification schedule (EVD-04, POL-14, STU-13 first cut)

Migration `20261224000001_reverification_schedule.sql` (no new tables):
- The intervals live in `editorial.policy_parameters` key `reverify_months`: 6 months for deployment, autonomy, capability and limitation claims, 12 for specifications, 36 for developer and first-shown dates, 12 for anything else. **Draft** until the claim property vocabulary is decided (database_design.md §20 D14, gap G2). `content.reverify_months()` falls back to 12 if the parameter is missing or invalid.
- Trigger `tg_claims__reverify_due` sets `reverify_due_at` whenever `last_verified_at` or the property changes; existing claims were backfilled without change events. Changing the parameter moves no existing date until a claim is next verified.
- `build_entity_snapshot` adds `reverify_due_at` to each claim, so profiles show "Next check due by" and "Due for re-verification" from the published version.
- `editorial.reverify_claim` (`public.studio_reverify_claim`, editor at `aal2`): records a re-check of a published claim with a note, as an accepted claim review flagged `reverification`, and sets `last_verified_at` to now. Only while the profile is reopened (the new date reaches readers through the next version's four-eyes review), never by the claim's writer, never for a retired claim, and only with a verified quote.
- `public.studio_reverification_queue(p_within_days default 60)`: overdue and soon-due published claims of live profiles, earliest first, at most 200, with totals.
- Not yet: the daily `ops.flag_due_for_reverification` job and source re-fetching (design §13); the queue is computed when it is opened. Concepts are not in the queue (no D&N concepts exist yet).
- Tests: `tests/023_reverification_schedule.sql` (22 assertions); the Studio integration test checks the dashboard loads the queue.

## Disputed claims (EVD-07)

Migration `20270123000001_disputed_claims.sql` (no new tables: `content.claims.is_allegation_disputed` existed, and nothing in the Studio could set it):
- `public.studio_set_claim_disputed(p_claim_id, p_disputed, p_note)`: any editor marks a claim of a draft profile, with who disputes it and what they say (20 to 500 characters, published). The note is `qualifiers_json ->> 'dispute_note'`. An unpublished claim goes back for review.
- Marking also sets the `external_review_required` flag. `editorial.external_review_state` requires the review for as long as a claim of the next version is marked, even if the flag is dropped, and returns `disputed_claims`.
- Removing the mark needs a senior editor who did not write the claim. The flag stays until it is dropped with a reason.
- Readers see "Allegation, disputed" on the profile and in Compare. Lessons, the readiness pages, the daily question and Connections leave the claim out, because they show claims without the other side's answer.
- The rules are a first version: the allegations procedure (POL-13) and its legal sign-off (EXT-11) are open.
- Tests: `tests/043_disputed_claims.sql` (21 assertions); the import integration test marks, reviews and publishes one.

## Who can open an account

Migration `20270126000001_registration_mode.sql`. A trigger on `auth.users` checks every new account, including ones requested directly from Supabase Auth, against `registration_mode` in `editorial.policy_parameters`:

| Mode | Who |
|---|---|
| `disabled` | Nobody |
| `restricted` (default, and used if the setting is missing) | An address in `account.registration_invites` that has not expired (14 days) |
| `public` | Any adult who passes the age screen |

- Signing in to an existing account is never affected.
- Admins at `aal2` use `admin_registration`, `admin_set_registration_mode` (needs a reason), `admin_invite_reader` and `admin_withdraw_invite`, at `/studio/admin/registration`. Every change to a policy parameter is now in `editorial.change_events`. Invitations are logged without the address.
- An invitation is deleted when it is used or withdrawn. The clean-up below removes expired ones, once it is switched on.
- `seed.sql` sets `public` for development and CI. **On a new hosted project, invite the first admin's address in the SQL editor** before they sign up: `insert into account.registration_invites (email) values ('…');`

## Marketplace switch and log

Migrations `20270129000001_marketplace_capabilities.sql` and `20270129000002_marketplace_foundation.sql` ([ADR-018](../architecture/adr/ADR-018-marketplace-scope-and-switch.md), [ADR-019](../architecture/adr/ADR-019-marketplace-schema-and-company-roles.md)). Nothing in the marketplace is reachable while `marketplace_mode` in `editorial.policy_parameters` is `off`, which is the default on every project.

- `marketplace.mode()` returns `off`, `preview` or `on`, and `off` when the setting is missing. Every marketplace function has to go through it.
- Admins at `aal2` use `admin_marketplace` and `admin_set_marketplace_mode` (needs a reason, and for the preview a decision: see [Safeguards](#marketplace-safeguards)) at `/studio/admin/marketplace`. The function refuses `on` until a later migration allows it.
- `util.has_marketplace_capability(capability)` is the staff check: a staff role, the `marketplace_moderation` or `evidence_review` capability, `aal2`, **and** a mode other than `off`. Do not use `util.has_capability()` for this: it does not look at `aal2`.
- `marketplace.audit_events` is written by `marketplace.record_event()` only. To log a new kind of event, extend `ck_audit_events__event` in a migration. Never add a column for text, names or addresses.
- Do not attach `util.record_change_event()` to a `marketplace` table: it copies whole rows into a log that cannot be edited. `tests/046` fails if someone does.

## Companies

Migration `20270130000001_companies.sql` ([ADR-019](../architecture/adr/ADR-019-marketplace-schema-and-company-roles.md), which has the table of roles). Works only while `marketplace_mode` is `preview` or `on`.

- `util.has_company_role(company, minimum role)` is the only check of company rights. Row-level security and every function use it. `util.can_review_company(company, capability)` is the one for staff, and refuses a company they belong to, its log included.
- **Setting up a company:** an admin invites the address (`admin_invite_company`), and that person calls `create_company`. In `on`, no invitation is needed. One person can own five.
- **Members:** `invite_company_member`, `withdraw_company_invite`, `answer_company_invite`, `change_company_role`, `remove_company_member` (also for leaving). They lock the accounts concerned and then the company (`marketplace.lock_rows`), the order erasure uses, so the last owner cannot be lost to two changes at once and erasure cannot deadlock. New functions have to use the same order. An owner who is suspended or has asked for deletion does not count.
- **Profile:** `company_workspace` reads everything the caller may see; `update_company` needs the `revision` the form was loaded with and refuses an older one.
- **Sending:** nothing is emailed. The person who invites has to tell the other, who also needs an account.
- **Erasure:** a trigger on `account.users` closes a company that loses its last owner and deletes one that loses its last member. A suspended owner still counts here, because closing cannot be undone from the site. Members can leave a closed company, and the last to leave deletes it. Only the database owner can give a closed company a new owner today.
- **Expired invitations:** `marketplace.purge_expired_invites()` deletes them every night, also while the mode is `off`, and logs to `ops.job_runs`. If a company invitation was sent to an account that is deleted in the Supabase dashboard instead of by RobotID, this job removes the address too.
- **Export:** `companies`, `company_invitations` and `company_activity`.

## Solutions

Migration `20270131000001_solutions.sql` ([ADR-021](../architecture/adr/ADR-021-solutions-drafts-and-locked-copies.md)). Drafts. What happens when one is submitted is in the next section.

- **Reading:** `company_solutions(company)` lists them with the number of gaps; `solution_workspace(solution)` returns the document, the gaps and the words to choose from. `marketplace.solution_document()` is the one description of a listing. If its shape changes, raise its `format`.
- **Writing:** `create_solution`, `update_solution` (texts, stage and terms), `update_solution_capabilities`, `update_solution_specifications`. Each replaces its whole part, needs the `revision` the form was loaded with, and any member may call it. `delete_solution` needs an admin and the exact name.
- **New functions** start with `marketplace.lock_solution(solution, minimum role)`, which checks the right and locks in the same order as everything else here.
- **Words:** `marketplace.taxonomy_terms`. Add or rename in a migration. Never change a code or remove one that is used.
- **Images** are in the private bucket `marketplace-media`, at `<company ID>/<SHA-256>.<type>`. Members upload and read their own company's folder. `add_solution_image` accepts a path only when the file is there. `remove_solution_image` and `delete_solution` return the files that nothing uses any more, and the website deletes those.
- **Files left behind** by a deleted company: `admin_unused_media()` lists up to a hundred that nothing has used for a day. An admin deletes them at `/studio/admin/marketplace`. `delete from storage.objects` does not delete a file.

## Submitting and publishing

Migration `20270201000001_submissions.sql` ([ADR-022](../architecture/adr/ADR-022-what-publishing-a-listing-means.md)).

- **Give someone the right to moderate:** an admin grants the capability `marketplace_moderation` at `/studio/admin/roles`. The person works at `/studio/marketplace`, with an authenticator app, and never on a company they belong to.
- **The company:** `submit_solution` (admin or owner; needs the `content_hash` the page was loaded with and a confirmation), `cancel_submission`, `withdraw_solution`. The state is in `solution_workspace(solution) -> 'listing'`.
- **The moderator:** `studio_listings`, `studio_listing`, `studio_check_company`, `studio_decide_listing`, `studio_remove_listing`.
- **Readers:** `marketplace_listings` and `marketplace_listing(address)`, for whoever `marketplace.can_browse()` admits. They read `marketplace.solution_versions` only. Never let a public function read `marketplace.solutions` for anything but the address.
- **The copy** holds `solution_document()` and `company_document()`. A trigger refuses changes to it, also from the SQL editor. If either shape changes, raise its `format` and keep the website able to read the old one.
- **The statement** a company confirms is in `apps/web/lib/marketplace/submission.ts`. If its wording changes, give it a new name in `submit_solution` too.
- **Nothing is emailed.** The company finds the answer in its workspace.

## Marketplace safeguards

Migration `20270201000002_marketplace_safeguards.sql` ([ADR-023](../architecture/adr/ADR-023-marketplace-safeguards.md)).

- **Opening the preview:** `admin_set_marketplace_mode('preview', reason, scope, confirmed, reference)`. Scope `team` admits staff only; `pilot` needs all nine confirmations. Each opening adds a row to `marketplace.preview_decisions`. Any new function that invites somebody has to call `marketplace.assert_may_invite(address)`.
- **Suspending:** `admin_companies()` and `admin_set_company_suspended(company, true or false, message)`, in every mode. New functions have to ask for `status = 'active'`, as `util.has_company_role()` does.
- **Reports:** `report_marketplace(address or company, reason, text)`, `my_marketplace_reports()`; moderators use `studio_reports()` and `studio_answer_report()`. They write no event, because a company's admins can read its log.
- **Images:** `isCleanStoredImage()` in `apps/web/lib/marketplace/stored-image.ts` runs before a listing is published.
- **Erasure:** `marketplace.release_companies()` also clears the person's address where a company uses it as its contact address.

## Objections

Migration `20270202000001_marketplace_objections.sql` ([ADR-024](../architecture/adr/ADR-024-objecting-to-a-decision.md)).

- **The company:** `object_to_decision(version or null, suspension or null, text)`, for admins and owners. It checks `marketplace.can_object()`, which also admits a suspended company; every other function keeps using `util.has_company_role()`. What it wrote and our answer are in `solution_workspace(solution) -> 'listing' -> 'objections'` and `my_workspace() -> 'companies' -> 'suspension'`.
- **Staff:** `studio_objections()` and `studio_answer_objection(objection, agree, answer)`, for moderators about listings and for admins about suspensions. `marketplace.decided_objected()` keeps out whoever decided. **Have at least two of each**, or nobody can answer.
- **Reading a copy** that is neither waiting nor published is possible while `marketplace.has_open_objection()` is true.
- **Clean-up:** three more kinds in `ops.retention_kinds()`. A new kind also needs a branch in `ops.expired_ids()` and `ops.purge_expired()`, a proposed period, and a label in `apps/web/lib/ops/retention.ts`.

## Assurance

Migration `20270203000001_marketplace_assurance.sql` ([ADR-020](../architecture/adr/ADR-020-supplier-assurance-model.md), [ADR-025](../architecture/adr/ADR-025-evidence-and-its-review.md)).

- **The label of a statement comes from `marketplace.assurance()` and nowhere else.** It takes a draft or a copy and works the labels out for today. Never store a label, never work one out on a page, and never add a total.
- **Statements** are in `marketplace.claims`: `save_framework_claim`, `remove_framework_claim` and `update_solution_security`. They are part of `solution_document()` and `company_document()`, which are now format 2. Those about the company itself need an admin of it.
- **Documents:** `add_evidence`, `set_claim_evidence`, `withdraw_evidence`, `evidence_file`. A trigger refuses changes to what is known about a document and to a review, also from the SQL editor.
- **Reviewers** have the capability `evidence_review` and work at `/studio/marketplace/evidence`: `studio_evidence`, `studio_evidence_item`, `studio_review_evidence`. Only the last one writes `marketplace.evidence_reviews`.
- **What a review covers** is `marketplace.review_subject()`. Changing what it returns ends every review there is, so add to it only on purpose.
- **Files** are in the private bucket `marketplace-evidence`, at `<company ID>/<SHA-256>.<type>`. `admin_unused_evidence()` lists those left behind.
- **The list of standards** is `marketplace.frameworks`. Change it in a migration, and [the record](../docs/compliance/marketplace-frameworks.md) with it. Never change a code. Set `replaced_on` and `replaced_by` when something takes the place of an entry.

## Commercial terms and openness

Migration `20270204000001_marketplace_commercial.sql` ([ADR-026](../architecture/adr/ADR-026-commercial-terms-and-openness.md)).

- **Numbers** are in `marketplace.commercial_offers` and `marketplace.production_declarations`: `set_commercial_offer` and `set_production`, for admins and owners. Each save adds rows, the last one counts, and a trigger refuses changes. A published page shows them at once.
- **`marketplace.commercial_document()`** is the only place that reads them. It adds `old` after a year and `passed` once the day of a plan is over. Show both wherever the numbers appear.
- **They are never part of `solution_document()`.** That holds the terms (columns of `marketplace.solutions`, `update_solution_terms`) and `marketplace.solution_openness` (`update_solution_openness`), and is now format 3.
- **Keep the three kinds of output apart.** Never add them up, and never use a plan in place of a number that is missing.

## Search

Migration `20270205000001_marketplace_search.sql` ([ADR-027](../architecture/adr/ADR-027-search-and-comparison.md)).

- **`search_solutions(words, filters, page)`** reads published copies, today's numbers and today's labels. It is the only search. `marketplace_listings()` is for the sitemap.
- **The searched words** are a generated column of `marketplace.solution_versions`, worked out by `marketplace.search_vector()`. Changing that function does not change rows that exist: drop the column and add it again.
- **Every filter is yes, no or null.** Null means "not stated". Keep it that way in a new filter: never turn null into no.

## Enquiries

Migration `20270206000001_marketplace_enquiries.sql` ([ADR-028](../architecture/adr/ADR-028-enquiries.md)).

- **The buyer:** `send_enquiry(address, company, consent, fields)`, `my_enquiries()`, `withdraw_enquiry(enquiry)`. The reply address comes from the session. If the wording of the box changes, give it a new name in `apps/web/lib/marketplace/enquiries.ts`, in `send_enquiry` and in the check on the table.
- **The company, admins and owners:** `company_enquiries(company, page)`, `company_enquiry(enquiry)`, `set_enquiry_status(enquiry, from, to)`, `report_enquiry(enquiry, reason, text)`.
- **Staff:** `studio_enquiry(report)` only. It logs `enquiry_opened` each time. Never add another way in, and never write a name, an address or a text into the log.
- **Taking back** keeps a bare row for the limits. `marketplace.wipe_enquiry()` lists the columns it empties: add every new column that holds something the buyer wrote.

## Preparing to open

Migration `20270207000001_marketplace_opening.sql` ([ADR-029](../architecture/adr/ADR-029-preparing-to-open.md)).

- **Visitors read when the mode is `on`, and only then:** `search_solutions`, `marketplace_listing`, `marketplace_listings` (for the sitemap) and `marketplace_frameworks`. The check is `marketplace.can_browse()`. Before you grant another function to `anon`, add it to the list in `057_opening.sql`.
- **`marketplace_open()`** tells the website which home page and menu to show. It does not say that there is a preview.
- **Pictures:** visitors read through `listing_image_is_public(path)`, because they may not use the schema `util`.
- `admin_marketplace()` also counts what opening needs. `admin_set_marketplace_mode()` still refuses `on`.
- **Addresses:** `slug_of()` never gives a listing the address of one of our pages (`compare`, `industries`, `for-developers`). Add a new page under `/solutions` to its list.

## Visitors: reports and searches

Migration `20270208000001_marketplace_visitor_reports.sql` ([ADR-030](../architecture/adr/ADR-030-visitors-reports-and-search-limits.md)). It works only when the mode is `on`.

- **`report_listing_as_visitor(slug, reason, details)`** is for `anon` only. It returns a number, once. `content_reports.answer_key_hash` holds its hash and also marks the report as sent without an account. Never log or store the number.
- **`visitor_report_answer(number)`** gives the state and our answer, never the text that was sent.
- **Limit:** sixty an hour from all visitors together. The website limits each network address (`apps/web/lib/marketplace/limits.ts` and `report-limit.ts`).
- **Speed:** `059_search_speed.sql` prints how long searches take with 1,000 listings. If one gets close to three seconds, change the search before you raise the limit. Migration `20270208000002_marketplace_faster_labels.sql` did that for the labels: a small function that is called for each listing should be in PL/pgSQL, which keeps its plan.

## Data retention

Migration `20270128000002_retention.sql`; the reasons are in [account deletion](../docs/compliance/account-deletion.md).

- `retention` in `editorial.policy_parameters` holds the periods, who approved them and the switch. A CHECK refuses "on" without an approver and a date. Admins at `aal2` change it at `/studio/admin/retention`; new periods withdraw the approval and switch it off.
- `ops.expired_ids(kind)` is the one definition of "past its period". `ops.purge_expired()` removes what it returns, at most 1,000 of a kind per run, and returns 0 while off.
- `20270209000001_marketplace_one_year.sql` ([ADR-031](../architecture/adr/ADR-031-one-year-for-the-marketplace.md)) sets one year for the marketplace and adds `marketplace_document`, `_review`, `_offer` and `_output`. Tables with numbers as keys go through `ops.number_as_id()`. The order in `ops.retention_kinds()` matters: copies of listings go first, because they hold on to documents and reviews.
- `ops.maintenance_problems()` counts late deletions and jobs; `public.maintenance_state()` tells anyone "ok" or "attention" and no more.
- A project without pg_cron reports "attention", because nothing is being erased.

## Limits on repeated attempts (SEC-11)

Migration `20270124000001_rate_limits.sql` adds the last two. All of them count existing rows and raise `rate_limited` or `attempt_limit` (SQLSTATE 53400); `ops.rate_limits` is not built, because nothing needs token buckets yet.

| What | Limit in the database | Tests |
|---|---|---|
| Age screen | 1,000 an hour for the whole site (no identifier is stored) | 044 |
| Consent changes | 60 an hour per account | 044 |
| Error reports | 10 a day per account; 60 an hour without an account | 014 |
| Privacy complaints | 5 a day per account; 60 an hour without an account | 017 |
| Data export | 1 an hour per account | 017 |
| Practice checks | 30 an hour per account | 016 |
| Assessed checks (held-out questions) | attempts per period, set per check | 018 |
| Scored cases | 10 in 24 hours per account | 028 |

In front of these, the web app limits each visitor, in memory only (`apps/web/README.md`). Sign-in codes are limited by Supabase Auth too: `max_frequency` in `config.toml` locally. **Hosted projects:** the values are in the dashboard under Authentication → Rate Limits. The website calls Supabase from one server, so limits per IP address are shared by every visitor; set them with that in mind.

## Seed data

### Test accounts (local and CI only)

Sign-in is by email code or magic link only (#DL98), so the accounts have no passwords. Request a code on `/auth/sign-in`. Locally the email arrives in Mailpit at http://127.0.0.1:54324.

Each account passes through the real gate: the seed inserts a passed `age_screen_records` row, then inserts `auth.users` with `age_screen_id` and `consents.terms_and_privacy = true` in `raw_user_meta_data`. The staff rows are then added to `editorial.staff_roles`.

| Email | Role | MFA (TOTP) | User id |
|---|---|---|---|
| `learner@robotid.test` | learner | none | `5eed0000-0000-4000-8000-0000000a0001` |
| `editor@robotid.test` | editor | verified, test secret `JBSWY3DPEHPK3PXP` | `5eed0000-0000-4000-8000-0000000a0002` |
| `senior-editor@robotid.test` | senior_editor + `policy_review` | verified, test secret `JBSWY3DPEHPK3PXP` | `5eed0000-0000-4000-8000-0000000a0003` |
| `senior-editor-2@robotid.test` | senior_editor | verified, test secret `JBSWY3DPEHPK3PXP` | `5eed0000-0000-4000-8000-0000000a0006` |
| `admin@robotid.test` | admin | verified, test secret `JBSWY3DPEHPK3PXP` | `5eed0000-0000-4000-8000-0000000a0004` |
| `staff-nomfa@robotid.test` | editor | none (for the enrolment path) | `5eed0000-0000-4000-8000-0000000a0005` |

- The TOTP secret is a public test value: RFC 6238, SHA-1, 6 digits, 30 seconds. End-to-end tests can compute codes from it to reach `aal2`.
- If the local GoTrue version's `auth.mfa_factors` table does not match, the seed skips the factors with a notice. Staff then enrol TOTP through the app.
- None of this is ever pushed to a hosted project.

### Content

`seed.sql` loads 2 published profiles, Unitree G1 and Boston Dynamics Spot, plus 1 draft, Agility Robotics Digit.
- Facts and source URLs come only from the internal research catalogue, checked against the sources.
- No page was fetched. Each snapshot's `normalised_text` is a labelled transcription of the Stage 0 note, stored as `snippet_only`, and each quote is the bare value (for example "35 kg").
- The seed publishes by setting `app.workflow_txn` for its session, and writes no reviews or publication events.
- It is development and CI data only. Re-snapshot and re-verify the sources before any production content.

## How CI runs it

```bash
supabase start          # applies migrations/ in order, then seed.sql (Postgres 17 image)
supabase test db        # runs supabase/tests/*.sql with pgTAP (pg_prove)
```

Each test file is self-contained:
- It runs as `begin; … select plan(n); … select * from finish(); rollback;`.
- It creates its own users through `account.record_age_screen` and an `insert into auth.users` that carries `raw_user_meta_data.age_screen_id` and `consents.terms_and_privacy = true`.
- It switches identity with `set_config('request.jwt.claims', …)` and `set local role anon|authenticated`. Staff claims carry `"aal": "aal2"`; without it staff have no privileges.

| File | Covers | Tests |
|---|---|---|
| `001_structure.sql` | RLS enabled/forced on every table in the seven schemas; 78 tables; no tables in `public`; no DOB column; no threat/score columns (I3); roles; schema exposure; view owners; key triggers; search_path on definer functions; EXECUTE grants | 38 |
| `002_public_views_rls.sql` | anon sees only published rows through views and cannot read base tables; learners read no base content; editors see drafts but cannot change status directly | 24 |
| `003_learner_isolation.sql` | Sign-up requires a passed, unused age screen; learner A cannot read or alter learner B's rows (and the reverse) | 27 |
| `004_publish_entity.sql` | Rejects: no second approval, editor as publisher, author, first approver, policy reviewer, editor or admin as second approver; accepts a valid pair; hash binding; verified-quote rule | 20 |
| `005_sensitive_no_3d.sql` | I4 both directions; re-pointing and un-archiving; only a senior editor may clear the flag | 12 |
| `006_account_deletion.sql` | Grace window ≤ 1 month; cancel; purge erases only due rows; structural caps; staff and anon refused | 22 |
| `007_underage_removal.sql` | Immediate erasure; who may remove; no identifiers kept | 11 |
| `008_dp_complaint.sql` | 30-day acknowledgement and 1-month due deadlines; anon and learner paths; CHECK rules | 13 |
| `009_sign_up_consent.sql` | Sign-up consents (terms required, refusals, optional keys, analytics objection); anonymous sign-in and conversion; `record_consent` / `set_analytics_opt_out` own row only | 36 |
| `010_staff_access.sql` | `my_staff_roles`; staff at `aal1` get nothing; grant/revoke by admin at `aal2` only (admin at `aal1`, editor, senior editor and learner refused); no self-grant/self-revoke; audit rows; last-admin protection; `staff_directory` admin only | 46 |
| `011_editorial_workflow.sql` | Studio RPCs; claim review with four eyes; automated checks; state transitions; publish; the published-profile lock | 40 |
| `012_readiness_task_groups.sql` | The twelve kinds of work; `task_group` accepted only from the list and stored in `qualifiers_json` | 7 |
| `013_profile_updates.sql` | Reopening a published profile for a new version; retiring published claims; the public corrections log; withdrawal and its guards | 27 |
| `014_error_reports.sql` | Intake limits and anonymity; the slug must be a live published profile; editor-only reads; status changes need a note | 16 |
| `015_member_documents.sql` | Early-access content: signed-in readers only, reviewers' notes stripped, import by a senior editor | 17 |
| `016_practice_quizzes.sql` | Only a senior editor publishes checks; keys never reach readers; attempts are per reader; only `scoring_service` reads keys and writes results, once; each reader sees only their own record; changed questions get a new version | 28 |
| `017_data_rights.sql` | The export contains only the caller's own data and no answer keys; it is logged and rate-limited; complaint limits | 14 |
| `018_assessed_checks.sql` | Held-out banks and attempt limits; a first pass is provisional with a re-check; only confirmed evidence supports a level; ranks in order and never lowered; privacy and no client writes | 32 |
| `019_rights_queue.sql` | Admin-only rights queue at aal2; deadlines and overdue flags; forward-only status; extensions; erasure on request; the audit log carries no free text | 23 |
| `020_deletion_jobs.sql` | The purge queues the Auth user; the drain removes it and keeps no identifier; underage removal and erasure on request delete it at once; anon and readers cannot run the jobs; scheduling is idempotent, and the nightly jobs are checked by name | 26 |
| `021_badges.sql` | The catalogue is public; badges need confirmed levels; each award records its evidence; lenses unlock with core badges; awards are private, immutable and never revoked; clients cannot write them | 32 |
| `023_reverification_schedule.sql` | Re-verification: intervals by property and fallback; dates set on approval; dates in snapshots and the public view; queue for editors only, overdue listed; re-verify only after reopening, not by the writer, needs a note, not for retired claims; the claim stays published | 22 |
| `022_display_preferences.sql` | Display preferences: defaults; anon refused; own row only, other readers unchanged; `text_size` limited to three values; nulls refused; `my_settings` reflects the change; content notes on by default, folded by choice, kept when left out | 13 |
| `045_registration_mode.sql` | Disabled, restricted and public; uninvited, anonymous and expired sign-ups refused; existing accounts unaffected; admin at `aal2` only; no address in the log | 32 |
| `046_personal_data_boundaries.sql` | Error reports are logged without text, page, note or reporter, and erasure logs nothing; which tables may copy whole rows into the log; no anonymous access, no direct writes, and exactly what admins can reach, for every `account`, `learning` and `marketplace` table; redacting old entries keeps the event, touches nothing else and locks the log again | 33 |
| `047_marketplace_foundation.sql` | The marketplace is off by default and when the setting is missing; only an admin at `aal2` changes it, never to `on`; the staff check needs the capability and `aal2`; the log accepts known events and codes only, cannot be edited, and is unlinked on erasure | 37 |
| `047_retention.sql` | The clean-up is off, and the table refuses to switch it on without an approval; what each kind removes and keeps; admins at `aal2` only; one failed erasure stops nobody else and is recorded; the watch counts late deletions and names nobody | 44 |
| `048_companies.sql` | Closed while the switch is off; setting up a company by invitation; what a contributor, admin, owner, other company, moderator, staff admin and visitor can and cannot do; `aal2` for admin and owner rights; the last owner; invitations used, declined, withdrawn and expired; out-of-date forms; export; erasure of an owner and of the only member; leaving a closed company; the nightly purge of expired invitations | 139 |
| `048_rights_requests.sql` | Every kind of request; free text and address rules; no answer or erasure before the identity check; owner, answer channel and history; former staff; no words or addresses in the log | 36 |
| `049_solutions.sql` | No direct access to any table; what members write and what is refused; missing, not disclosed and not applicable stay apart; measured and target; out-of-date forms; images and the paths a company may use; another company, a moderator and a staff admin refused everything; deleting; limits; the log. The integration job runs this file again and fails if a test is skipped | 96 |
| `050_submissions.sql` | Who may submit, check, publish, remove, withdraw and read; that the copy cannot change and a draft never appears; stale pages, missing confirmation and missing information refused; the company check lapses when its details change; addresses stay and stay unique; images open and close with the listing; nothing for a moderator in their own company, or about what they submitted; our staff are not named; the switch, erasure and the log | 139 |
| `051_marketplace_safeguards.sql` | The preview opens only with a decision, for outsiders only with everything confirmed; who can be invited; reports, who sees and answers them, and that the company is not told; suspending and restoring a company, and who cannot; the contact address of an erased person; export | 77 |
| `052_objections.sql` | Who may object and to what, once for each decision, also while suspended; whoever decided, belongs to the company or lacks the right cannot answer; who reads the copy and its images, and when; what agreeing does; no names; the switch, export and erasure; the three new kinds of clean-up | 85 |
| `053_assurance.sql` | What a company may state about standards and cybersecurity and has to explain; who adds, attaches, opens and withdraws documents; that only reviewers reach the upper labels, with every check confirmed and two people for an independent assessment; what ends a review; that nothing expired, withdrawn or replaced looks current; no score anywhere; the switch, export and erasure | 168 |
| `054_commercial.sql` | Who may change the numbers and who the words; that a price needs a currency and a way of selling; that every change is kept with its date; what was reached, what is possible and what is planned stay apart; what "open" needs; that a published page shows the newest numbers and only the words that were checked; old numbers and plans that are over; the daily limit, withdrawal, the switch and deletion | 96 |
| `055_search.sql` | The seven searches of the specification; that drafts, waiting, withdrawn and suspended listings are never found; the order, and that repeated words do not help; every filter, with "no" and "not stated" apart; that plans and targets do not count; broken searches; who may search | 80 |
| `056_enquiries.sql` | Who may send and what is needed; that the address is the confirmed one; that only owners and admins of that company read one, and no contributor, other company, moderator or admin does; limits; the state; reports, what a moderator reads and that it is logged; taking back; erasure, export, the switch and the clean-up | 119 |
| `057_opening.sql` | That visitors read nothing while it is off or a preview; what they read when it is on, and never a draft, a waiting copy or a suspended company; which functions they can call; pictures; that an admin still cannot open it, and sees what is missing | 40 |
| `058_visitor_reports.sql` | When a visitor can report and what, that we keep neither who it was nor the number, that only the number opens the answer, what a moderator sees and in which order, and the limit of sixty an hour | 36 |
| `059_search_speed.sql` | That searches with 1,000 published listings stay below three seconds; prints the times | 6 |
| `060_one_year.sql` | What goes a year after it was withdrawn, replaced or last used, and what stays; that no label changes because of it; that the clean-up is off | 28 |

## Deviations and simplifications in this slice

- **Data API.** `config.toml` exposes only `public`, as the coordinator decided. §3 also exposes `account`, `content`, `editorial` and `staging` to `authenticated`. The grants and RLS for that are in place, so widening `[api] schemas` later needs no SQL change.
- **`research_service`** is created `NOLOGIN`. Give it `LOGIN` and a password out of band (§4 says LOGIN).
- **Function owners.** Definer functions are owned by the migration role, not by per-schema NOLOGIN owner roles (§10).
- **`editorial.change_events`** is a plain table. Monthly range partitioning is deferred.
- **Reviews trigger deferred.** `tg_reviews__second_approver_independent`, the insert-time check, is not built yet. The four-eyes rule is enforced in `publish_entity` and in `editorial.record_review`, which is now the only way to write `editorial.reviews`.
- **`publish_entity` scope.** It supports `p_kind = 'entity'` only. Approved claims are published together with the profile. External reviews are enforced by a trigger on the status (below). Red-team and the category-based second-approval triggers wait for their tables.
- **`auth.users` deletion.** Erasure removes every RobotID row and queues the Auth user in `ops.auth_user_deletions`; `ops.purge_auth_users()` deletes `auth.users` as the migration owner, so no `service_role` key is needed in any runtime ([ADR-016](../architecture/adr/ADR-016-auth-user-deletion-in-the-database.md)). `account.revoke_sessions` deletes `auth.sessions` rows on a best-effort basis.
- **Badges (increment 5).** One award per badge (a badge's stage comes from its criteria, so there is no second stage row), no OB 3.0 columns yet, and no Studio badge editing: the eight badges and their competencies are seeded from database_design.md §15. Criteria thresholds (Apply in the named competencies) are placeholders pending calibration, and special achievements are catalogue-only until the Dreams & Nightmares challenge engine exists.
- **Not yet built.** Complaint acknowledgement emails, and the re-verification and retention jobs. `export_my_data`, `request_erasure`, `log_dp_request` / `update_dp_request`, `transition_status` and the two deletion jobs exist.
- **`staff_roles` writes (slice 2).** §9.2 gives admins `S I U` on `editorial.staff_roles` through RLS. Here admins write only through `grant_staff_role` / `revoke_staff_role`. That is how no-self-elevation, MFA and serialisation are enforced.
- **Sign-up metadata stays in `auth.users` (slice 2).** `raw_user_meta_data` keeps `age_screen_id` and `consents` after sign-up, so they also appear in the JWT's `user_metadata`. Neither is personal data, but the app must not treat `user_metadata` as the consent record: `account.consent_records` is.
- **`staging.sources` and snapshots.** The brief called the sources table `content.sources`. The design's names are `staging.sources` + `staging.source_snapshots`, and those are used here.

## Deferred to later slices (48 tables)

- **content (31)**
  - Lookups: robot_categories, competency_levels, challenge_dimensions
  - Catalogue: entity_aliases, entity_relations, entity_categories
  - Evidence: conflict_sets, conflict_set_members
  - Profile attributes: profile_editorial_sections, editorial_section_claims
  - Connections: capability_edges, robot_capabilities, robot_capability_claims
  - Assets: signposting_resources
  - D&N: futures_articles, futures_labels, futures_signals
  - Cases: case_study_stages, case_study_options, case_study_items, case_study_stage_criteria, case_study_option_criteria, case_study_entities, rubric_criteria, rubric_levels
  - Academy: learning_paths, modules, lessons, question_claims, competency_alignments, special_achievements
- **learning (7):** case_study_responses, retrieval_schedule, user_special_achievements, saved_items, private_notes, contribute_artefacts, artefact_reviews
- **staging (6):** discovery_leads, gap_records, entity_mentions, merge_candidates, claim_proposals, claim_proposal_references
- **ops (3):** observatory_snapshots, analytics_events, rate_limits

`account` and `editorial` are complete. These 47 tables plus the 60 design tables already built are the design's 107; with the eighteen additions, 78 tables exist. Some may never be needed: for example, connections are derived from claims, and a case's stages are stored in its version.

The remaining public views (§7.15) and the functions in §10.2–10.6 arrive with these tables. When a table is added, extend the expected table count in `tests/001_structure.sql`.

## Hosted environments

| Environment | Project ref | How migrations are applied |
|---|---|---|
| staging | set as the `SUPABASE_PROJECT_REF` variable of the `staging` environment | `.github/workflows/deploy-db.yml` runs `supabase db push` after CI passes on `main`, or by hand from the Actions tab. It then moves the `live` branch to the same commit (ADR-017) |
| production | set as the `SUPABASE_PROJECT_REF` variable of the `production` environment (project not created yet) | `.github/workflows/deploy-db-production.yml`, by hand only, after review |

The workflow needs two secrets in the GitHub `staging` environment, set by the project owner (never committed or pasted into chat): `SUPABASE_ACCESS_TOKEN` (Supabase dashboard → Account → Access Tokens) and `SUPABASE_DB_PASSWORD` (the project's database password). Without them the deploy job is skipped with a warning. `seed.sql` is never pushed to a hosted project.

### Production

**One-time setup (owner):**

1. Create the production Supabase project (Pro plan, UK/EU region, architecture_overview.md §13) with point-in-time recovery enabled.
2. In GitHub → Settings → Environments, create `production`. Add **required reviewers** (at least one person other than whoever usually runs the deploy) and limit deployment branches to `main`. The workflow refuses to run while the environment has no protection rules.
3. On that environment set the variable `SUPABASE_PROJECT_REF` and the secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD`. Use a different token from staging.
4. Set up staging the same way first: the production workflow only promotes a commit whose staging deploy succeeded, and the staging job counts as successful even when it skips for missing secrets.
5. After the first deploy, enable pg_cron if needed and run `select ops.schedule_maintenance();`.

**Each deploy:** Actions → *Deploy database (production)* → Run workflow on `main`, with the full commit SHA (already on staging) and the phrase `deploy production`. A reviewer approves; the job saves a schema-only snapshot (no rows) as an artifact for 30 days, shows the pending migrations, applies them and deploys `score-attempt`. Migrations follow expand/contract, so the running web build keeps working until Hostinger is redeployed (ADR-017).

**Restore drill (OBS-05), once before the closed beta and then each quarter:**

1. Note the time, then in the Supabase dashboard restore production with point-in-time recovery into a **new** project (never over production).
2. Point a local build at it (`NEXT_PUBLIC_SUPABASE_URL` and the publishable key of the restored project) and check: published profiles load, a test account can sign in, `/journey` shows that account's record.
3. Run `select ops.schedule_maintenance();` and confirm `cron.job` lists all four jobs.
4. Record the date, the restore point, the time it took and any problem in the operations log, then delete the restored project. Restored projects hold real personal data: never share their keys, and delete them the same day.

