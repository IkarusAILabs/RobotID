-- STU-11: content-policy flags set and cleared in the Studio.
-- Staff:  E ...3301 editor (author)   S ...3302 senior_editor   L ...3303 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003301', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003302', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003303');

create or replace function pg_temp.set_flag(p_flag text, p_set boolean, p_reason text default 'A reason that is long enough.')
returns void language sql as $$
  select public.studio_set_policy_flag(p_flag, current_setting('t.entity')::uuid, p_reason, p_set);
$$;
create or replace function pg_temp.gate(p_key text)
returns text language sql as $$
  select editorial.entity_review_gate(current_setting('t.entity')::uuid) ->> p_key;
$$;

-- 1-2: access
select ok(not has_function_privilege('anon', 'public.studio_set_policy_flag(text, uuid, text, boolean)', 'execute'),
  'anon cannot set a flag');
select pg_temp.act_as('00000000-0000-4000-8000-000000003303');
select throws_ok($$select public.studio_set_policy_flag('content_note', gen_random_uuid(), 'A long enough reason', true)$$,
  '42501', null, 'a learner cannot set a flag');

-- The editor's profile, with one claim that the senior editor approves
select pg_temp.act_as('00000000-0000-4000-8000-000000003301');
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'Flag Bot', 'slug', 'flag-bot-033', 'model', 'FB-1',
  'deployment_status_code', 'commercially_available', 'summary', 'A test robot.',
  'non_affiliation_name', 'Example Maker'))::text, true);
select set_config('t.snapshot', public.studio_add_source_snapshot(
  'https://example.test/flag-bot', 'Example Maker', 'Flag Bot data sheet', 'T2', date '2026-01-01',
  'Flag Bot data sheet. The robot carries a payload of 12 kg over flat floors.', 'full')::text, true);
select set_config('t.claim', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '12 kg', 'unit', 'kg', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select public.studio_add_reference(current_setting('t.claim')::uuid, current_setting('t.snapshot')::uuid,
  'carries a payload of 12 kg', null);

-- 3-5: what is refused
select throws_like($$select pg_temp.set_flag('info_hazard_reviewed', true)$$, 'invalid_policy_flag%',
  'a flag that publishing sets is not set by hand');
select throws_like($$select pg_temp.set_flag('external_review_required', true)$$, 'invalid_policy_flag%',
  'the external review has its own function');
select throws_like($$select pg_temp.set_flag('content_note', true, 'short')$$, 'flag_reason_required%', 'a reason is needed');

-- 6-9: an editor sets flags, and the review gate follows
select lives_ok($$select pg_temp.set_flag('content_note', true)$$, 'an editor sets a flag');
select is(pg_temp.gate('requires_policy') || '|' || pg_temp.gate('requires_second'), 'true|false',
  'a content note asks for the policy review only');
select lives_ok($$select pg_temp.set_flag('policy_level_only', true)$$, 'a second flag is added');
select is(pg_temp.gate('requires_policy') || '|' || pg_temp.gate('requires_second'), 'true|true',
  'it also asks for a second approval');

-- 10: what the Studio reads
select is((select f ->> 'flag' || '|' || (f ->> 'reason') || '|' || coalesce(f ->> 'cleared_on', 'active')
             from jsonb_array_elements(public.studio_entity(current_setting('t.entity')::uuid) -> 'gate' -> 'policy_flags') f
            where f ->> 'flag' = 'content_note'),
  'content_note|A reason that is long enough.|active', 'the Studio sees the flag and its reason');

-- 11-12: an editor cannot clear any flag, in the Studio or in the table
select throws_ok($$select pg_temp.set_flag('content_note', false)$$, '42501', null, 'an editor cannot clear a flag');
select throws_ok($$update content.content_policy_flags set cleared_at = now(), cleared_rationale = 'x'
  where target_id = current_setting('t.entity')::uuid and flag = 'content_note'$$, '42501', null,
  'nor by changing the table');

-- 13-14: not while it is in review
select pg_temp.act_as('00000000-0000-4000-8000-000000003302');
select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept');
select pg_temp.act_as('00000000-0000-4000-8000-000000003301');
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks') ->> 'status',
  'editorial_review', 'the profile is submitted');
select pg_temp.act_as('00000000-0000-4000-8000-000000003302');
select throws_like($$select pg_temp.set_flag('policy_level_only', false)$$, 'flag_needs_draft%',
  'a flag is not cleared during the reviews');

-- 15-18: a senior editor clears it from a draft; the history stays
select public.transition_status('entity', current_setting('t.entity')::uuid, 'draft', 'Back to draft to change a flag.');
select lives_ok($$select pg_temp.set_flag('policy_level_only', false)$$, 'a senior editor clears a flag');
select is(pg_temp.gate('requires_second'), 'false', 'the second approval is no longer needed');
select throws_like($$select pg_temp.set_flag('policy_level_only', false)$$, 'flag_not_set%', 'a flag is cleared once');
select is((select count(*)::int from jsonb_array_elements(pg_temp.gate('policy_flags')::jsonb) f
            where f ->> 'flag' = 'policy_level_only' and f ->> 'cleared_reason' = 'A reason that is long enough.'),
  1, 'the cleared flag and its reason stay in the history');

-- 19-21: the public list of robots shown in 2D only, read live
select pg_temp.set_flag('sensitive_system_no_3d', true);
select is(public.two_d_only_profiles() ? 'flag-bot-033', false, 'an unpublished profile is not listed');
-- Published directly here: the whole route is covered by 004 and 011.
select set_config('request.jwt.claims', '', true);
with v as (
  insert into editorial.profile_versions (content_kind, content_id, version_no, snapshot_json, snapshot_sha256)
  values ('entity', current_setting('t.entity')::uuid, 1, '{}', repeat('0', 64)) returning id)
select set_config('t.version', id::text, true) from v;
select set_config('app.workflow_txn', 'on', true);
update content.entities set status = 'published', published_version_id = current_setting('t.version')::uuid
 where id = current_setting('t.entity')::uuid;
select set_config('app.workflow_txn', 'off', true);
set local role anon;
select is(public.two_d_only_profiles() ? 'flag-bot-033', true, 'a published one is, and visitors can read the list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000003301');
select lives_ok($$select pg_temp.set_flag('second_approval_required', true)$$,
  'a flag can be set on a published profile, for its next version');

select * from finish();
rollback;
