-- EVD-05 autonomy assessments (migration 20270105000001).
-- Staff: E ...3101 editor   S ...3102 senior_editor   Learner: L ...3109
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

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

-- The fields of an assessment, with changes on top.
create or replace function pg_temp.fields(p_over jsonb default '{}'::jsonb)
returns jsonb
language sql
as $$
  select jsonb_build_object('mode', 'task_level_autonomy', 'deployment_context', 'commercial',
    'context_label', 'warehouse inspection', 'supervision_structure', 'human_on_loop',
    'teleoperation_disclosed', true, 'rationale', 'The manual describes set routes.',
    'claim_ids', jsonb_build_array(current_setting('t.claim'))) || p_over;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000003101');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003102');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003109');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000003101', 'editor', '{}', '00000000-0000-4000-8000-000000003101'),
  ('00000000-0000-4000-8000-000000003102', 'senior_editor', '{}', '00000000-0000-4000-8000-000000003102');

select pg_temp.act_as('00000000-0000-4000-8000-000000003101');
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'canonical_name', 'Auto Bot', 'slug', 'auto-bot-031', 'deployment_status_code', 'prototype',
  'non_affiliation_name', 'Example Maker'))::text, true);
select set_config('t.other', public.studio_save_entity(null, jsonb_build_object(
  'canonical_name', 'Other Bot', 'slug', 'other-bot-031', 'deployment_status_code', 'prototype'))::text, true);
select set_config('t.snap', public.studio_add_source_snapshot(
  'https://example.test/auto-bot-031', 'Example Maker', 'Auto Bot manual', 'T2', date '2026-01-01',
  'Auto Bot manual. The robot follows set inspection routes started by an operator.', 'full')::text, true);
select set_config('t.claim', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'autonomy', 'value_raw_text', 'Follows set routes', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select public.studio_add_reference(current_setting('t.claim')::uuid, current_setting('t.snap')::uuid, 'follows set inspection routes');
select set_config('t.otherclaim', public.studio_add_claim(current_setting('t.other')::uuid, jsonb_build_object(
  'property', 'autonomy', 'value_raw_text', 'Something else', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select set_config('t.hash0', editorial.entity_version_hash(current_setting('t.entity')::uuid), true);

-- 1-2: visitors and readers cannot write assessments
select pg_temp.act_as(null);
set local role anon;
select throws_like($$select public.studio_save_autonomy(current_setting('t.entity')::uuid, '{}'::jsonb)$$,
  '%permission denied%', 'visitors cannot write an assessment');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000003109');
set local role authenticated;
select throws_like($$select public.studio_save_autonomy(current_setting('t.entity')::uuid, '{}'::jsonb)$$,
  '%not_authorised%', 'signed-in readers cannot write an assessment');
reset role;

-- 3-7: what an assessment must say
select pg_temp.act_as('00000000-0000-4000-8000-000000003101');
select throws_like($$select public.studio_save_autonomy(current_setting('t.entity')::uuid,
  pg_temp.fields(jsonb_build_object('claim_ids', jsonb_build_array(current_setting('t.otherclaim')))))$$,
  'autonomy_claim_invalid%', 'the evidence must be a claim of the same profile');
select throws_like($$select public.studio_save_autonomy(current_setting('t.entity')::uuid,
  pg_temp.fields('{"mode": "high_autonomy_defined_domain"}'))$$,
  '%domain_stated%', 'high autonomy needs its limits stated');
select throws_like($$select public.studio_save_autonomy(current_setting('t.entity')::uuid,
  pg_temp.fields('{"deployment_context": "defence_policy_level"}'))$$,
  '%defence_policy_level%', 'defence systems get no autonomy level');
select throws_ok($$select public.studio_save_autonomy(current_setting('t.entity')::uuid,
  pg_temp.fields('{"rationale": "Because"}'))$$, '23514', null, 'the reasoning is required');
select lives_ok($$select set_config('t.a', public.studio_save_autonomy(current_setting('t.entity')::uuid, pg_temp.fields())::text, true)$$,
  'an editor adds an assessment');

-- 8-9: it is part of the reviewed version
select throws_ok($$select public.studio_save_autonomy(current_setting('t.entity')::uuid, pg_temp.fields())$$,
  '23505', null, 'one assessment per mode and use');
select isnt(editorial.entity_version_hash(current_setting('t.entity')::uuid), current_setting('t.hash0'),
  'an assessment changes the version hash, so it needs review');

-- 10-13: evidence is checked at submission and carried into the published version
select ok('autonomy_without_evidence' = any (editorial.entity_automated_checks(current_setting('t.entity')::uuid)),
  'an unapproved claim is not evidence yet');
select is(editorial.build_entity_snapshot(current_setting('t.entity')::uuid) -> 'autonomy' -> 0 -> 'claim_ids', '[]'::jsonb,
  'the published version names no unapproved claim');
select pg_temp.act_as('00000000-0000-4000-8000-000000003102');
select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept');
select is(editorial.entity_automated_checks(current_setting('t.entity')::uuid), '{}'::text[],
  'with an approved claim every check passes');
select is((select concat_ws('|', a ->> 'mode', a ->> 'supervision_structure', a ->> 'teleoperation_disclosed', a -> 'claim_ids' ->> 0)
             from (select editorial.build_entity_snapshot(current_setting('t.entity')::uuid) -> 'autonomy' -> 0 as a) x),
  'task_level_autonomy|human_on_loop|true|' || current_setting('t.claim'), 'the published version carries the assessment');

-- 14-15: replacing one keeps its id; "not established" needs no evidence
select pg_temp.act_as('00000000-0000-4000-8000-000000003101');
select is(public.studio_save_autonomy(current_setting('t.entity')::uuid,
  pg_temp.fields('{"mode": "not_established", "claim_ids": []}'), current_setting('t.a')::uuid)::text, current_setting('t.a'),
  'an editor changes an assessment');
select is(editorial.entity_automated_checks(current_setting('t.entity')::uuid), '{}'::text[],
  'not established needs no claim');

-- 16: deleting it
select lives_ok($$select public.studio_delete_autonomy(current_setting('t.a')::uuid)$$, 'an editor deletes an assessment');
select is(public.studio_autonomy(current_setting('t.entity')::uuid), '[]'::jsonb, 'and it is gone');

-- 18: a locked profile cannot change
set local app.workflow_txn = 'on';
update content.entities set status = 'withdrawn' where id = current_setting('t.entity')::uuid;
set local app.workflow_txn = 'off';
select throws_like($$select public.studio_save_autonomy(current_setting('t.entity')::uuid, pg_temp.fields())$$,
  'profile_withdrawn%', 'a withdrawn profile gets no assessment');

select * from finish();
rollback;
