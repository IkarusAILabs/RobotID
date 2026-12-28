-- Review workflow (STU-01, STU-02, STU-04, STU-05; J18): Studio RPCs, claim review with
-- four eyes, automated checks, state transitions, publish, published-profile lock.
-- Staff:  E ...1101 editor (author)   S ...1102 senior_editor (reviewer)
--         S2 ...1103 senior_editor     L ...1104 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(43);

create or replace function pg_temp.mk_user(p_id uuid)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, raw_user_meta_data)
  values (p_id, replace(p_id::text, '-', '') || '@example.test',
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

create or replace function pg_temp.mk_staff(p_id uuid, p_role text)
returns void
language plpgsql
as $$
begin
  perform pg_temp.mk_user(p_id);
  insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
  values (p_id, p_role::editorial.staff_role, '{}', p_id);
end;
$$;

create or replace function pg_temp.act_as(p_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', 'aal2')::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001101', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001102', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001103', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001104');

-- ---------------------------------------------------------------------------
-- Access: learners and anonymous visitors get nothing
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000001104');
set local role authenticated;
select throws_ok($$select * from public.studio_entities()$$, '42501', null, 'a learner cannot list Studio entities');
select throws_ok($$select public.studio_save_entity(null, '{"canonical_name":"X","slug":"x-011"}')$$,
  '42501', null, 'a learner cannot create an entity');
reset role;

select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.studio_sources()$$, '42501', null, 'anon cannot read Studio sources');
reset role;

-- ---------------------------------------------------------------------------
-- The editor builds a profile: entity, source snapshot, claim, reference
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000001101');
set local role authenticated;

select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'Workflow Bot', 'slug', 'workflow-bot-011', 'model', 'WB-1',
  'deployment_status_code', 'commercially_available', 'summary', 'A test robot.'))::text, true);
select is((select status::text from content.entities where id = current_setting('t.entity')::uuid),
  'draft', 'a new entity starts as draft');
select is((select maturity_label_code from content.entities where id = current_setting('t.entity')::uuid),
  'existing', 'the maturity label follows the deployment status');

-- An unclear status gives no label. The editor keeps it and chooses a label, with a reason.
select set_config('t.unclear', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'Unclear Bot', 'slug', 'unclear-bot-011', 'model', 'UB-1',
  'deployment_status_code', 'status_unclear'))::text, true);
select is((select maturity_label_code from content.entities where id = current_setting('t.unclear')::uuid),
  null, 'an unclear status gives no maturity label');
select throws_ok($$select public.studio_save_entity(current_setting('t.unclear')::uuid,
  '{"deployment_status_code":"status_unclear","maturity_label_code":"emerging"}')$$,
  '23514', null, 'a label for an unclear status needs a reason');
select public.studio_save_entity(current_setting('t.unclear')::uuid, jsonb_build_object(
  'deployment_status_code', 'status_unclear', 'maturity_label_code', 'emerging',
  'maturity_override_rationale', 'The maker shows it working but names no sales.'));
select is((select deployment_status_code || ' ' || maturity_label_code from content.entities
            where id = current_setting('t.unclear')::uuid),
  'status_unclear emerging', 'an unclear status is kept beside the label an editor chose');

select set_config('t.snapshot', public.studio_add_source_snapshot(
  'https://example.test/workflow-bot', 'Example Maker', 'Workflow Bot data sheet', 'T2', date '2026-01-01',
  E'Workflow Bot data sheet.\n\nThe robot   carries a payload of 12 kg over flat floors.', 'full')::text, true);
select is(public.studio_add_source_snapshot(
  'https://example.test/workflow-bot/', 'Example Maker', 'Workflow Bot data sheet', 'T2', date '2026-01-01',
  E'Workflow Bot data sheet. The robot carries a payload of 12 kg over flat floors.', 'full')::text,
  current_setting('t.snapshot'), 'the same text for the same source reuses the snapshot');

select set_config('t.claim', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '12 kg', 'unit', 'kg', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select is((select status::text from content.claims where id = current_setting('t.claim')::uuid),
  'proposed', 'a new claim starts as proposed');

select throws_like($$insert into content.claims (entity_id, property, value_json, value_raw_text, evidence_class,
  confidence, status) values (current_setting('t.entity')::uuid, 'mass_kg', '{}', '1 kg', 'MD', 0.8, 'approved')$$,
  '%start as proposed%', 'an editor cannot insert an approved claim');
select throws_like($$update content.claims set status = 'approved' where id = current_setting('t.claim')::uuid$$,
  '%record_review%', 'an editor cannot approve a claim by updating it');

select throws_like($$select public.studio_add_reference(current_setting('t.claim')::uuid,
  current_setting('t.snapshot')::uuid, 'payload of 15 kg')$$,
  '%quote_not_found%', 'a quote that is not in the source is refused');
select lives_ok($$select public.studio_add_reference(current_setting('t.claim')::uuid,
  current_setting('t.snapshot')::uuid, 'carries a   payload of 12 kg', 'Specifications')$$,
  'a word-for-word quote (whitespace aside) is accepted');
select ok((select bool_and(quote_verified) from content.claim_references where claim_id = current_setting('t.claim')::uuid),
  'the reference span is verified against the snapshot');

-- The author cannot review their own claim
select throws_like($$select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept')$$,
  '%self_review%', 'the author cannot approve their own claim');

-- Submitting with a pending claim and no non-affiliation notice fails the automated checks
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks') ->> 'status',
  'draft', 'failed automated checks keep the profile in draft');
select ok((select checklist_json -> 'failures' ?& array['claims_pending_review', 'non_affiliation_name_missing']
             from editorial.reviews
            where target_id = current_setting('t.entity')::uuid and review_stage = 'automated_checks'
            order by decided_at desc, created_at desc limit 1),
  'the failed check lists the pending claim and the missing non-affiliation notice');
select throws_ok($$insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
  reviewer_kind, reviewer_id) values ('entity', current_setting('t.entity')::uuid, repeat('0', 64), 'editorial',
  'accept', 'staff', '00000000-0000-4000-8000-000000001101')$$,
  '42501', null, 'reviews cannot be inserted directly any more');
reset role;

-- ---------------------------------------------------------------------------
-- A senior editor reviews the claim
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000001102');
set local role authenticated;
select throws_like($$select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'reject')$$,
  '%note_required%', 'rejecting a claim needs a reason');
select isnt(public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept'), null,
  'another editor approves the claim');
reset role;
select is((select status::text from content.claims where id = current_setting('t.claim')::uuid),
  'approved', 'the claim is approved');
select isnt((select last_verified_at from content.claims where id = current_setting('t.claim')::uuid), null,
  'approval records when the claim was verified');

-- Editing an approved claim sends it back to review
select pg_temp.act_as('00000000-0000-4000-8000-000000001101');
set local role authenticated;
update content.claims set value_raw_text = '12 kg (flat floor)' where id = current_setting('t.claim')::uuid;
reset role;
select is((select status::text from content.claims where id = current_setting('t.claim')::uuid),
  'proposed', 'editing an approved claim returns it to proposed');

select pg_temp.act_as('00000000-0000-4000-8000-000000001102');
set local role authenticated;
select lives_ok($$select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept')$$,
  'the edited claim is reviewed again');
reset role;

-- ---------------------------------------------------------------------------
-- Submit, editorial review, approve, publish
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000001101');
set local role authenticated;
select lives_ok($$select public.studio_save_entity(current_setting('t.entity')::uuid,
  '{"non_affiliation_name":"Example Maker"}')$$, 'the editor adds the non-affiliation name');
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks') ->> 'status',
  'editorial_review', 'passing automated checks moves the profile to editorial review');
select throws_like($$select public.record_review('entity', current_setting('t.entity')::uuid, 'editorial', 'accept')$$,
  '%self_review%', 'the author cannot do the editorial review');
select throws_like($$select public.transition_status('entity', current_setting('t.entity')::uuid, 'approved')$$,
  '%editorial_approval_missing%', 'the profile cannot be approved without an editorial review');
select throws_like($$select public.transition_status('entity', current_setting('t.entity')::uuid, 'published')$$,
  '%illegal_transition%', 'publishing is not a status transition');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000001102');
set local role authenticated;
select lives_ok($$select public.record_review('entity', current_setting('t.entity')::uuid, 'editorial', 'accept',
  '{"sources_checked":true}'::jsonb, 'Quotes match the data sheet.')$$, 'an independent editor accepts the profile');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000001101');
set local role authenticated;
select throws_like($$select public.transition_status('entity', current_setting('t.entity')::uuid, 'policy_review')$$,
  '%policy_review_not_required%', 'profiles without sensitive flags skip policy review');
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'approved') ->> 'status',
  'approved', 'the reviewed profile is approved');
select isnt(public.publish_entity('entity', current_setting('t.entity')::uuid, 'First version.'), null,
  'the approved profile is published');
reset role;

select is((select status::text from content.entities where id = current_setting('t.entity')::uuid),
  'published', 'the entity is published');
select is((select status::text from content.claims where id = current_setting('t.claim')::uuid),
  'published', 'its approved claim is published');

-- Published profiles are locked
select pg_temp.act_as('00000000-0000-4000-8000-000000001101');
set local role authenticated;
select throws_like($$select public.studio_save_entity(current_setting('t.entity')::uuid, '{"summary":"changed"}')$$,
  '%profile_locked%', 'a published profile cannot be edited in place');
select throws_like($$select public.studio_add_claim(current_setting('t.entity')::uuid,
  '{"property":"mass_kg","value_raw_text":"40 kg","evidence_class":"MD","confidence":0.8}')$$,
  '%profile_locked%', 'claims cannot be added to a published profile');
select throws_like($$update content.claims set unit = 'kilograms' where id = current_setting('t.claim')::uuid$$,
  '%claim_locked%', 'a published claim cannot be edited');
reset role;

select pg_temp.act_as(null);
set local role anon;
select is((select snapshot_json -> 'claims' -> 0 -> 'references' -> 0 ->> 'quote_verbatim'
             from public.evidence_profiles where slug = 'workflow-bot-011'),
  'carries a payload of 12 kg', 'the public profile shows the verbatim quote');
reset role;

-- ---------------------------------------------------------------------------
-- Changes requested send the profile back to draft
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000001101');
set local role authenticated;
select set_config('t.entity2', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'Second Bot', 'slug', 'second-bot-011',
  'deployment_status_code', 'prototype', 'non_affiliation_name', 'Example Maker'))::text, true);
select set_config('t.claim2', public.studio_add_claim(current_setting('t.entity2')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '12 kg', 'evidence_class', 'MD', 'confidence', 0.6))::text, true);
select public.studio_add_reference(current_setting('t.claim2')::uuid, current_setting('t.snapshot')::uuid, 'payload of 12 kg');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001103');
set local role authenticated;
select public.record_review('claim', current_setting('t.claim2')::uuid, 'claim', 'accept');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001101');
set local role authenticated;
select is(public.transition_status('entity', current_setting('t.entity2')::uuid, 'automated_checks') ->> 'status',
  'editorial_review', 'the second profile is submitted');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001103');
set local role authenticated;
select lives_ok($$select public.record_review('entity', current_setting('t.entity2')::uuid, 'editorial',
  'changes_requested', '{}'::jsonb, 'Add the robot''s height.')$$, 'a reviewer requests changes');
reset role;
select is((select status::text from content.entities where id = current_setting('t.entity2')::uuid),
  'draft', 'requested changes send the profile back to draft');

select * from finish();
rollback;
