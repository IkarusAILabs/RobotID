-- RobotID — local development / CI seed (Stage 2, slice 1). NEVER load in production.
--
-- Lookup reference data (maturity_labels, deployment_statuses) and policy parameters are
-- inserted by the migrations because the schema depends on them; this file adds sample
-- content only:
--   * 2 published robot profiles: Unitree G1 and Boston Dynamics Spot
--   * 1 unpublished (draft) robot: Agility Robotics Digit
--
-- Facts come only from the internal research catalogue (Profiles 3, 4 and 5, all
-- sources accessed 2026-12-10), with source URLs taken from that document.
--
-- IMPORTANT (honesty of the sample data): no page was fetched for this seed. Each
-- staging.source_snapshots.normalised_text below is a short TRANSCRIPTION of the Stage 0
-- research note, labelled as such, and is stored with fetch_mode = 'snippet_only'
-- ("seen as search summary only"). The verbatim quotes are the bare values (e.g. "35 kg")
-- so the mechanical quote check has something to verify. Before production the Research
-- Engine must re-snapshot the real pages and the claims must be re-verified.
--
-- The seed bypasses the approval gate (it sets app.workflow_txn for this session and writes
-- no reviews or publication events). Real content is published only through
-- editorial.publish_entity.

select pg_catalog.set_config('app.workflow_txn', 'on', false);

-- Development and CI only: anyone can sign up here. Hosted projects never load this file and
-- start with registration restricted to invited addresses (20270126000001_registration_mode.sql).
update editorial.policy_parameters
   set value_json = '"public"', rationale = 'Local development and CI seed.'
 where key = 'registration_mode';

-- ---------------------------------------------------------------------------
-- Provenance: agent → activity → sources → snapshots
-- ---------------------------------------------------------------------------
insert into staging.agents (id, kind, name, model_version) values
  ('5eed0000-0000-4000-8000-00000000a001', 'human_editor', 'RobotID Stage 0 research notes (seed transcription)', null)
on conflict do nothing;

insert into staging.activities (id, kind, agent_id, started_at, ended_at) values
  ('5eed0000-0000-4000-8000-00000000a101', 'fetch', '5eed0000-0000-4000-8000-00000000a001',
   '2026-12-10 00:00:00+00', '2026-12-10 00:00:00+00')
on conflict do nothing;

insert into staging.sources (id, url, url_normalised, publisher, title, tier) values
  ('5eed0000-0000-4000-8000-00000000b001', 'https://www.unitree.com/g1',
   'unitree.com/g1', 'Unitree', 'Unitree G1', 'T2'),
  ('5eed0000-0000-4000-8000-00000000b002', 'https://support.bostondynamics.com/articles/Knowledge/Spot-Specifications-49916',
   'support.bostondynamics.com/articles/knowledge/spot-specifications-49916', 'Boston Dynamics', 'Spot Specifications', 'T2'),
  ('5eed0000-0000-4000-8000-00000000b003', 'https://bostondynamics.com/products/spot/',
   'bostondynamics.com/products/spot', 'Boston Dynamics', 'Spot', 'T2')
on conflict do nothing;

insert into staging.source_snapshots
  (id, source_id, retrieved_at, fetch_mode, content_sha256, normalised_text, prov_was_generated_by)
select v.id::uuid, v.source_id::uuid, '2026-12-10 00:00:00+00'::timestamptz, 'snippet_only'::staging.fetch_mode,
       pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v.body, 'UTF8')), 'hex'),
       v.body, '5eed0000-0000-4000-8000-00000000a101'::uuid
  from (values
    ('5eed0000-0000-4000-8000-00000000c001', '5eed0000-0000-4000-8000-00000000b001',
     'SEED TRANSCRIPTION of the RobotID Stage 0 research note for Unitree G1 (not a fetched page). '
     || 'Mass: ~35 kg. Perception: depth camera plus 3D LiDAR. Price: US$13.5K base.'),
    ('5eed0000-0000-4000-8000-00000000c002', '5eed0000-0000-4000-8000-00000000b002',
     'SEED TRANSCRIPTION of the RobotID Stage 0 research note for Boston Dynamics Spot (not a fetched page). '
     || 'Mobility: top speed 1.6 m/s. Power: 564 Wh battery. Environment: IP54.')
  ) as v(id, source_id, body)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Entities (inserted as approved/draft, published below)
-- ---------------------------------------------------------------------------
insert into content.entities
  (id, kind, canonical_name, slug, model, deployment_status_code, deployment_status_evidenced_on,
   maturity_label_code, trl_band, use_contexts, summary, non_affiliation_name, last_verified_at, status)
values
  ('5eed0000-0000-4000-8000-00000000e001', 'robot', 'Unitree G1', 'unitree-g1', 'G1',
   'commercially_available', '2026-12-10', 'existing', 'trl_8_9', '{commercial}',
   'Humanoid research and education platform. Default behaviours are locomotion; task autonomy depends on user software.',
   'Unitree', '2026-12-10 00:00:00+00', 'approved'),
  ('5eed0000-0000-4000-8000-00000000e002', 'robot', 'Boston Dynamics Spot', 'boston-dynamics-spot', 'Spot',
   'commercially_available', '2026-12-10', 'existing', 'trl_8_9', '{commercial,public_safety}',
   'Quadruped robot used for industrial inspection, with operational deployments.',
   'Boston Dynamics', '2026-12-10 00:00:00+00', 'approved'),
  -- Unpublished sample: must never appear in any public view.
  ('5eed0000-0000-4000-8000-00000000e003', 'robot', 'Agility Robotics Digit', 'agility-robotics-digit', 'Digit',
   'operational', '2026-12-10', 'existing', 'trl_8_9', '{commercial}',
   'Draft profile awaiting human review.',
   'Agility Robotics', null, 'draft')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Claims (MD = manufacturer documented; T2 manufacturer spec page; confidence 0.80 → high)
-- ---------------------------------------------------------------------------
insert into content.claims
  (id, entity_id, property, value_json, unit, value_raw_text, rank, evidence_class, confidence,
   status, last_verified_at, prov_was_generated_by, prov_was_attributed_to)
values
  ('5eed0000-0000-4000-8000-00000000d001', '5eed0000-0000-4000-8000-00000000e001',
   'mass_kg', '{"value": 35, "approximate": true}', 'kg', '~35 kg', 'preferred', 'MD', 0.800,
   'approved', '2026-12-10 00:00:00+00', '5eed0000-0000-4000-8000-00000000a101', '5eed0000-0000-4000-8000-00000000a001'),
  ('5eed0000-0000-4000-8000-00000000d002', '5eed0000-0000-4000-8000-00000000e001',
   'sensor', '{"value": ["depth camera", "3D LiDAR"]}', null, 'Depth camera plus 3D LiDAR', 'preferred', 'MD', 0.800,
   'approved', '2026-12-10 00:00:00+00', '5eed0000-0000-4000-8000-00000000a101', '5eed0000-0000-4000-8000-00000000a001'),
  ('5eed0000-0000-4000-8000-00000000d003', '5eed0000-0000-4000-8000-00000000e002',
   'top_speed_mps', '{"value": 1.6}', 'm/s', 'Top speed 1.6 m/s', 'preferred', 'MD', 0.800,
   'approved', '2026-12-10 00:00:00+00', '5eed0000-0000-4000-8000-00000000a101', '5eed0000-0000-4000-8000-00000000a001'),
  ('5eed0000-0000-4000-8000-00000000d004', '5eed0000-0000-4000-8000-00000000e002',
   'battery_capacity_wh', '{"value": 564}', 'Wh', '564 Wh battery', 'preferred', 'MD', 0.800,
   'approved', '2026-12-10 00:00:00+00', '5eed0000-0000-4000-8000-00000000a101', '5eed0000-0000-4000-8000-00000000a001'),
  ('5eed0000-0000-4000-8000-00000000d005', '5eed0000-0000-4000-8000-00000000e002',
   'ingress_protection', '{"value": "IP54"}', null, 'IP54', 'preferred', 'MD', 0.800,
   'approved', '2026-12-10 00:00:00+00', '5eed0000-0000-4000-8000-00000000a101', '5eed0000-0000-4000-8000-00000000a001')
on conflict do nothing;

-- References: offsets computed from the snapshot text (0-based start, exclusive end);
-- tg_claim_references__verify_quote sets quote_verified.
insert into content.claim_references (id, claim_id, snapshot_id, quote_verbatim, quote_char_start, quote_char_end, locator)
select v.id::uuid, v.claim_id::uuid, s.id, v.quote,
       pg_catalog.strpos(s.normalised_text, v.quote) - 1,
       pg_catalog.strpos(s.normalised_text, v.quote) - 1 + pg_catalog.char_length(v.quote),
       v.locator
  from (values
    ('5eed0000-0000-4000-8000-0000000f0001', '5eed0000-0000-4000-8000-00000000d001', '5eed0000-0000-4000-8000-00000000c001', '35 kg',    'Mass'),
    ('5eed0000-0000-4000-8000-0000000f0002', '5eed0000-0000-4000-8000-00000000d002', '5eed0000-0000-4000-8000-00000000c001', '3D LiDAR', 'Perception'),
    ('5eed0000-0000-4000-8000-0000000f0003', '5eed0000-0000-4000-8000-00000000d003', '5eed0000-0000-4000-8000-00000000c002', '1.6 m/s',  'Mobility'),
    ('5eed0000-0000-4000-8000-0000000f0004', '5eed0000-0000-4000-8000-00000000d004', '5eed0000-0000-4000-8000-00000000c002', '564 Wh',   'Power'),
    ('5eed0000-0000-4000-8000-0000000f0005', '5eed0000-0000-4000-8000-00000000d005', '5eed0000-0000-4000-8000-00000000c002', 'IP54',     'Environment')
  ) as v(id, claim_id, snapshot_id, quote, locator)
  join staging.source_snapshots s on s.id = v.snapshot_id::uuid
 where pg_catalog.strpos(s.normalised_text, v.quote) > 0
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Publish the two sample profiles (seed shortcut; see header)
-- ---------------------------------------------------------------------------
update content.claims
   set status = 'published'
 where entity_id in ('5eed0000-0000-4000-8000-00000000e001', '5eed0000-0000-4000-8000-00000000e002')
   and status = 'approved';

insert into editorial.profile_versions
  (content_kind, content_id, version_no, snapshot_json, snapshot_sha256, claim_ids, claim_ranks, approval_review_ids)
select 'entity'::content.content_kind, x.id, 1, x.snapshot,
       pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(x.snapshot::text, 'UTF8')), 'hex'),
       coalesce((select pg_catalog.array_agg(c.id order by c.id) from content.claims c
                  where c.entity_id = x.id and c.status = 'published'), '{}'),
       coalesce((select pg_catalog.jsonb_object_agg(c.id::text, c.rank) from content.claims c
                  where c.entity_id = x.id and c.status = 'published'), '{}'::jsonb),
       '{}'::uuid[]
  from (select e.id, editorial.build_entity_snapshot(e.id) as snapshot
          from content.entities e
         where e.id in ('5eed0000-0000-4000-8000-00000000e001', '5eed0000-0000-4000-8000-00000000e002')
           and e.published_version_id is null) x
on conflict do nothing;

update content.entities e
   set status = 'published',
       published_version_id = v.id,
       last_reviewed_at = '2026-12-10 00:00:00+00'
  from editorial.profile_versions v
 where v.content_kind = 'entity'
   and v.content_id = e.id
   and v.version_no = 1
   and e.id in ('5eed0000-0000-4000-8000-00000000e001', '5eed0000-0000-4000-8000-00000000e002')
   and e.status = 'approved';

select pg_catalog.set_config('app.workflow_txn', 'off', false);

-- ===========================================================================
-- Test accounts (Stage 2, slice 2: sign-in and Studio access). Local development and CI only.
-- ===========================================================================
-- Sign-in is email OTP / magic link only (#DL98): no passwords. Request a code for one of the
-- addresses below; locally the email lands in Mailpit (http://127.0.0.1:54324).
--
-- Each account goes through the same gate as a real sign-up: a passed age-screen record is
-- inserted first and its id is passed in raw_user_meta_data.age_screen_id together with
-- consents.terms_and_privacy = true, so tg_auth_users__create_account creates the account,
-- profile and consent rows. Staff rows are then added to editorial.staff_roles (the admin
-- bootstraps itself; granted_by = own id, as on a fresh hosted project).
--
-- Staff privileges need an aal2 session (AUTH-07). The editor, senior editor and admin have a
-- verified TOTP factor with the shared TEST-ONLY secret below, so end-to-end tests can compute
-- codes (RFC 6238, SHA-1, 6 digits, 30 s). staff-nomfa@robotid.test is an editor with no factor,
-- for the MFA enrolment path. The factor block is skipped with a notice if this GoTrue version's
-- auth.mfa_factors differs.
--
--   learner@robotid.test         learner
--   editor@robotid.test          editor          TOTP secret JBSWY3DPEHPK3PXP
--   senior-editor@robotid.test   senior_editor   TOTP secret JBSWY3DPEHPK3PXP   capabilities policy_review, creation_approval, asset_review
--   senior-editor-2@robotid.test senior_editor   TOTP secret JBSWY3DPEHPK3PXP
--   admin@robotid.test           admin           TOTP secret JBSWY3DPEHPK3PXP
--   staff-nomfa@robotid.test     editor          no MFA factor

insert into account.age_screen_records (id, outcome, screen_version, terms_version) values
  ('5eed0000-0000-4000-8000-0000000a5001', 'passed', 'seed-screen-v1', 'seed-terms-v1'),
  ('5eed0000-0000-4000-8000-0000000a5002', 'passed', 'seed-screen-v1', 'seed-terms-v1'),
  ('5eed0000-0000-4000-8000-0000000a5003', 'passed', 'seed-screen-v1', 'seed-terms-v1'),
  ('5eed0000-0000-4000-8000-0000000a5004', 'passed', 'seed-screen-v1', 'seed-terms-v1'),
  ('5eed0000-0000-4000-8000-0000000a5005', 'passed', 'seed-screen-v1', 'seed-terms-v1'),
  ('5eed0000-0000-4000-8000-0000000a5006', 'passed', 'seed-screen-v1', 'seed-terms-v1')
on conflict do nothing;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', a.id, 'authenticated', 'authenticated', a.email, '', now(),
       '{"provider": "email", "providers": ["email"]}'::jsonb,
       jsonb_build_object('age_screen_id', a.screen_id,
                          'consents', jsonb_build_object('terms_and_privacy', true)),
       now(), now(), '', '', '', ''
  from (values
    ('5eed0000-0000-4000-8000-0000000a0001'::uuid, 'learner@robotid.test',       '5eed0000-0000-4000-8000-0000000a5001'::uuid),
    ('5eed0000-0000-4000-8000-0000000a0002'::uuid, 'editor@robotid.test',        '5eed0000-0000-4000-8000-0000000a5002'::uuid),
    ('5eed0000-0000-4000-8000-0000000a0003'::uuid, 'senior-editor@robotid.test', '5eed0000-0000-4000-8000-0000000a5003'::uuid),
    ('5eed0000-0000-4000-8000-0000000a0004'::uuid, 'admin@robotid.test',         '5eed0000-0000-4000-8000-0000000a5004'::uuid),
    ('5eed0000-0000-4000-8000-0000000a0005'::uuid, 'staff-nomfa@robotid.test',   '5eed0000-0000-4000-8000-0000000a5005'::uuid),
    ('5eed0000-0000-4000-8000-0000000a0006'::uuid, 'senior-editor-2@robotid.test', '5eed0000-0000-4000-8000-0000000a5006'::uuid)
  ) as a(id, email, screen_id)
 where not exists (select 1 from auth.users u where u.id = a.id or u.email = a.email);

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
  from auth.users u
 where u.id in ('5eed0000-0000-4000-8000-0000000a0001', '5eed0000-0000-4000-8000-0000000a0002',
                '5eed0000-0000-4000-8000-0000000a0003', '5eed0000-0000-4000-8000-0000000a0004',
                '5eed0000-0000-4000-8000-0000000a0005', '5eed0000-0000-4000-8000-0000000a0006')
   and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- Admin first (bootstrap), then the others granted by the admin.
insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
select s.user_id, s.role::editorial.staff_role, s.caps::editorial.staff_capability[],
       '5eed0000-0000-4000-8000-0000000a0004'
  from (values
    ('5eed0000-0000-4000-8000-0000000a0004'::uuid, 'admin',         '{}'::text[]),
    ('5eed0000-0000-4000-8000-0000000a0002'::uuid, 'editor',        '{}'::text[]),
    ('5eed0000-0000-4000-8000-0000000a0003'::uuid, 'senior_editor', '{policy_review,creation_approval,asset_review}'::text[]),
    ('5eed0000-0000-4000-8000-0000000a0005'::uuid, 'editor',        '{}'::text[]),
    ('5eed0000-0000-4000-8000-0000000a0006'::uuid, 'senior_editor', '{}'::text[])
  ) as s(user_id, role, caps)
 where exists (select 1 from account.users u where u.id = s.user_id)
   and not exists (select 1 from editorial.staff_roles r where r.user_id = s.user_id and r.revoked_at is null);

-- Verified TOTP factors for the four MFA staff accounts (TEST-ONLY secret).
do $$
begin
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
  select gen_random_uuid(), u.id, 'seed-totp', 'totp', 'verified', 'JBSWY3DPEHPK3PXP', now(), now()
    from auth.users u
   where u.id in ('5eed0000-0000-4000-8000-0000000a0002', '5eed0000-0000-4000-8000-0000000a0003',
                  '5eed0000-0000-4000-8000-0000000a0004', '5eed0000-0000-4000-8000-0000000a0006')
     and not exists (select 1 from auth.mfa_factors f where f.user_id = u.id);
exception when others then
  raise notice 'seed: TOTP factors not created (%): enrol MFA through the app instead', sqlerrm;
end
$$;

-- ---------------------------------------------------------------------------
-- Early-access content (readiness content policy §9): placeholder samples for local
-- development and tests only. The real text lives in the private content repository and is
-- imported in the Studio; it is never committed here.
-- ---------------------------------------------------------------------------
insert into editorial.member_documents (slug, kind, area, title, sort_order, body) values
  ('sample-guide', 'page', 'home', 'Sample early-access guide', 1, $j${
    "summary": "Placeholder guide used in development and tests.",
    "version": "Sample",
    "sections": [
      {"id": "intro", "heading": "About this sample",
       "blocks": [
         {"kind": "p", "content": ["This placeholder stands in for early-access guides. See ", {"text": "the content policy", "href": "/content-policy"}, "."]},
         {"kind": "ul", "items": [["First point"], ["Second point"]]},
         {"kind": "note", "text": "Sample reviewer note: never shown to readers."}
       ]}
    ]}$j$::jsonb),
  ('sample-case', 'case', 'conflict', 'Sample early-access case', 2, $j${
    "summary": "Placeholder case used in development and tests.",
    "role": "You are testing the early-access area.",
    "minutes": 2,
    "steps": [
      {"id": "one", "situation": ["A sample situation."], "question": "What do you do?",
       "options": [
         {"id": "check", "text": "Check the facts first.", "quality": "strong", "feedback": "Checking first is the strong choice."},
         {"id": "guess", "text": "Guess and act.", "quality": "risky", "feedback": "Acting on a guess is risky."}
       ]}
    ],
    "debrief": ["Check the facts first."],
    "links": [{"href": "/ready", "label": "Be ready"}]
  }$j$::jsonb)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Sample assessed check (development and CI only). Real banks are imported in the Studio from
-- the private content repository; these placeholder questions are deliberately trivial.
-- The right answer is always the option with key "a".
-- ---------------------------------------------------------------------------
with q as (
  insert into content.quizzes (slug, title, description, purpose, competency_code, level_no, draw_count,
                               attempt_limit, attempt_period, scoring_rule_version_id, status)
  select 'sample-check', 'Sample check: evidence assessment', 'Placeholder check used in development and tests.',
         'retrieval_check', 'evidence_assessment', 1, 3, 3, interval '24 hours', r.id, 'published'
    from content.scoring_rule_versions r
   where r.rule_family = 'quiz_keyed' and r.version = 'quiz-held-out-v1'
  returning id
), items as (
  insert into content.questions (quiz_id, item_key, stem, explanation, display_order, is_held_out)
  select q.id, 'sample-' || n, 'Sample question ' || n || ': which option is the sample answer?', 'Sample explanation.', n, true
    from q, generate_series(1, 6) n
  returning id, display_order
)
insert into content.question_options (question_id, option_key, option_text, is_correct, display_order)
select i.id, o.k, o.t || ' (sample ' || i.display_order || ')', o.k = 'a', o.ord
  from items i,
       (values ('a', 'Sample answer', 1), ('b', 'Not the sample answer', 2), ('c', 'Also not it', 3)) as o(k, t, ord);

-- ---------------------------------------------------------------------------
-- Sample scored case study (development and CI only). Real cases are imported in the Studio from
-- the private content repository. Reasons a, b and c are the acceptable ones on every stage.
-- ---------------------------------------------------------------------------
with stages as (
  select n, 's' || n as id, case when n < 3 then 's' || (n + 1) end as next,
         (array['R1', 'R3', 'R6'])[n] as criterion
    from generate_series(1, 3) n
), c as (
  insert into content.case_studies (slug, title, summary, learner_role, decision_type, minutes, content_note,
                                    content_note_excludes, content_note_summary, evidence_json, debrief_json, links_json)
  values ('sample-case', 'Sample case: a placeholder', 'Placeholder case used in development and tests.',
          'You are testing this page.', 'safety', 3, 'Sample content note.', 'Sample: nothing distressing.', 'Sample summary to read first.',
          '[{"stageId": "s1", "profile": "boston-dynamics-spot", "property": "top_speed_mps", "note": "Sample evidence note."}]'::jsonb,
          '["Sample point to take away."]'::jsonb,
          '[{"href": "/ready/cases", "label": "Readiness cases"}]'::jsonb)
  returning id
)
insert into content.case_study_versions (case_study_id, version, definition_json, scoring_key_json)
select c.id, 1,
       jsonb_build_object('template', 'standard', 'startStageId', 's1', 'stages', (
         select jsonb_agg(jsonb_build_object(
                  'id', s.id, 'stageNo', s.n, 'stageType', 'standard_decision', 'isDecisionPoint', true,
                  'title', 'Sample decision ' || s.n,
                  'contentNote', case when s.n = 2 then 'Sample note on one stage.' end,
                  'situation', jsonb_build_array('Sample situation ' || s.n || '.'),
                  'infoAvailable', jsonb_build_array('Something known.'),
                  'infoUnknown', jsonb_build_array('Something not known.'),
                  'itemPrompt', 'Which reasons matter here?',
                  'options', (
                    select jsonb_agg(jsonb_build_object(
                             'id', s.id || '-' || o.k, 'text', o.t, 'consequenceText', 'Sample consequence.',
                             'tradeOffRevealed', 'Sample trade-off.', 'nextStageId', s.next,
                             'isGatherOrEscalate', o.k = 'ask', 'criteria', '[]'::jsonb) order by o.ord)
                      from (values ('go', 'Carry on', 1), ('stop', 'Stop', 2), ('ask', 'Ask for more information', 3)) as o(k, t, ord)),
                  'items', (
                    select jsonb_agg(jsonb_build_object('id', s.id || '-' || i.k, 'kind', 'reason', 'label', i.t) order by i.k)
                      from (values ('a', 'Good reason one'), ('b', 'Good reason two'), ('c', 'Good reason three'),
                                   ('x', 'Weak reason one'), ('y', 'Weak reason two')) as i(k, t)),
                  'criteria', jsonb_build_array(s.criterion), 'nextStageId', null)
                  -- Optional fields are left out, not null (the engine's schema is strict).
                  - case when s.n = 2 then '' else 'contentNote' end order by s.n)
           from stages s)),
       (select jsonb_agg(jsonb_build_object(
                 'criterion', s.criterion, 'stageId', s.id,
                 'candidateItemIds', jsonb_build_array(s.id || '-a', s.id || '-b', s.id || '-c', s.id || '-x', s.id || '-y'),
                 'acceptableItemIds', jsonb_build_array(s.id || '-a', s.id || '-b', s.id || '-c'),
                 'levelRules', '[{"level": 2, "minAcceptableSelected": 1},
                                 {"level": 3, "minAcceptableSelected": 2, "maxUnacceptableSelected": 1},
                                 {"level": 4, "minAcceptableSelected": 3, "maxUnacceptableSelected": 0}]'::jsonb) order by s.n)
          from stages s)
  from c;
