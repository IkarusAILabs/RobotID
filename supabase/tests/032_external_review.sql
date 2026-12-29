-- STU-14: external review records. A profile that needs one cannot be approved or published
-- without a signed record for its current version.
-- Staff:  E ...3201 editor (author)   S ...3202 senior_editor (reviewer)   L ...3203 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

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

create or replace function pg_temp.fields(p_over jsonb default '{}')
returns jsonb
language sql
as $$
  select jsonb_build_object('name', 'Test Adviser', 'role', 'Safeguarding adviser',
    'scope', 'Read the whole profile for safeguarding risk.', 'reviewed_on', '2026-01-05',
    'document', 'Reviews folder, 2026-01', 'decision', 'pass') || p_over;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003201', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003202', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003203');

-- 1-2: access
select ok(not has_function_privilege('anon', 'public.studio_record_external_review(jsonb, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_require_external_review(uuid, text, boolean)', 'execute'),
  'anon cannot reach either function');
select pg_temp.act_as('00000000-0000-4000-8000-000000003203');
select throws_ok($$select public.studio_require_external_review(gen_random_uuid(), 'A long enough reason', true)$$,
  '42501', null, 'a learner cannot require an external review');

-- The editor's profile, with one claim that the senior editor approves
select pg_temp.act_as('00000000-0000-4000-8000-000000003201');
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'External Bot', 'slug', 'external-bot-032', 'model', 'XB-1',
  'deployment_status_code', 'commercially_available', 'summary', 'A test robot.',
  'non_affiliation_name', 'Example Maker'))::text, true);
select set_config('t.snapshot', public.studio_add_source_snapshot(
  'https://example.test/external-bot', 'Example Maker', 'External Bot data sheet', 'T2', date '2026-01-01',
  'External Bot data sheet. The robot carries a payload of 12 kg over flat floors.', 'full')::text, true);
select set_config('t.claim', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '12 kg', 'unit', 'kg', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select public.studio_add_reference(current_setting('t.claim')::uuid, current_setting('t.snapshot')::uuid,
  'carries a payload of 12 kg', null);

-- 3-6: requiring it
select throws_like($$select public.studio_require_external_review(current_setting('t.entity')::uuid, 'short', true)$$,
  'external_reason_required%', 'a reason is needed');
select lives_ok($$select public.studio_require_external_review(current_setting('t.entity')::uuid, 'Touches on safeguarding.', true)$$,
  'an editor can require it');
select lives_ok($$select public.studio_require_external_review(current_setting('t.entity')::uuid, 'Touches on safeguarding.', true)$$,
  'requiring it twice changes nothing');
select is((select count(*)::int from content.content_policy_flags
            where target_id = current_setting('t.entity')::uuid and flag = 'external_review_required'),
  1, 'there is one flag');

-- 7-8: dropping it is not the editor's call
select throws_ok($$select public.studio_require_external_review(current_setting('t.entity')::uuid, 'Not needed after all.', false)$$,
  '42501', null, 'an editor cannot drop it');
select throws_ok($$update content.content_policy_flags set cleared_at = now(), cleared_rationale = 'x'
  where target_id = current_setting('t.entity')::uuid$$, '42501', null, 'nor by changing the flag directly');

-- 9: only for a profile in review
select pg_temp.act_as('00000000-0000-4000-8000-000000003202');
select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept');
select throws_like($$select public.studio_record_external_review(pg_temp.fields(), current_setting('t.entity')::uuid)$$,
  'wrong_stage%', 'a draft takes no external review');

-- 10-13: every internal review done, still not approved
select pg_temp.act_as('00000000-0000-4000-8000-000000003201');
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks') ->> 'status',
  'editorial_review', 'the profile is submitted');
select throws_ok($$select public.studio_record_external_review(pg_temp.fields(), current_setting('t.entity')::uuid)$$,
  '42501', null, 'an editor cannot record an external review');
select pg_temp.act_as('00000000-0000-4000-8000-000000003202');
select public.record_review('entity', current_setting('t.entity')::uuid, 'editorial', 'accept');
select throws_like($$select public.transition_status('entity', current_setting('t.entity')::uuid, 'approved')$$,
  'transition_blocked: external_review_missing', 'approval waits for the external review');
select throws_like($$select public.studio_record_external_review(pg_temp.fields('{"document": ""}'), current_setting('t.entity')::uuid)$$,
  'invalid_external_review%', 'a record says where the signed review is');

-- 14-15: a passing record opens the way
select throws_like($$select public.studio_record_external_review(pg_temp.fields('{"reviewed_on": "2999-01-01"}'), current_setting('t.entity')::uuid)$$,
  'invalid_external_review%', 'a review cannot be dated in the future');
select lives_ok($$select public.studio_record_external_review(pg_temp.fields(), current_setting('t.entity')::uuid)$$,
  'a senior editor records the signed review');

-- 16-18: what the Studio reads, and the approval
select is((select concat_ws('|', g ->> 'requires_external', g ->> 'external_ok', g -> 'external_reviews' -> 0 ->> 'name',
                            g -> 'external_reviews' -> 0 ->> 'document')
             from (select public.studio_entity(current_setting('t.entity')::uuid) -> 'gate' as g) x),
  'true|true|Test Adviser|Reviews folder, 2026-01', 'the Studio sees who reviewed and where the document is');
select is((select reviewer_id is null and created_by = '00000000-0000-4000-8000-000000003202'
             from editorial.reviews where target_id = current_setting('t.entity')::uuid and review_stage = 'external'),
  true, 'the record names no staff reviewer and keeps who entered it');
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'approved') ->> 'status',
  'approved', 'the profile can now be approved');

-- 19-20: a failed review returns it to draft and stands for that version
select throws_like($$select public.studio_record_external_review(pg_temp.fields('{"decision": "fail"}'), current_setting('t.entity')::uuid)$$,
  'note_required%', 'a failed review needs its reason');
select public.studio_record_external_review(pg_temp.fields('{"decision": "fail", "notes": "The summary overstates it."}'),
  current_setting('t.entity')::uuid);
select is((select e.status::text || '|' || (editorial.entity_review_gate(e.id) ->> 'external_ok')
             from content.entities e where e.id = current_setting('t.entity')::uuid),
  'draft|false', 'a failed review returns it to draft and outweighs the earlier pass');

-- 21-22: a changed profile is a new version, with no external review yet
select pg_temp.act_as('00000000-0000-4000-8000-000000003201');
select public.studio_save_entity(current_setting('t.entity')::uuid, '{"summary": "A test robot, described plainly."}');
select is((select concat_ws('|', g ->> 'external_failed', g ->> 'external_ok', g -> 'external_reviews' -> 0 ->> 'current')
             from (select editorial.entity_review_gate(current_setting('t.entity')::uuid) as g) x),
  'false|false|false', 'after a change neither result counts');
select is((select jsonb_array_length(editorial.entity_review_gate(current_setting('t.entity')::uuid) -> 'external_reviews')),
  2, 'both records stay in the history');

-- 23-24: a senior editor who did not write it can drop the requirement
select pg_temp.act_as('00000000-0000-4000-8000-000000003202');
select lives_ok($$select public.studio_require_external_review(current_setting('t.entity')::uuid, 'The section was removed.', false)$$,
  'a senior editor drops it, with a reason');
select is(editorial.entity_review_gate(current_setting('t.entity')::uuid) ->> 'requires_external', 'false',
  'and it is no longer required');

select * from finish();
rollback;
