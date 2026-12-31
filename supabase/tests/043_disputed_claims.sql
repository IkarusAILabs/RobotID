-- EVD-07: a disputed claim is marked, carries what the other side says, and makes an external
-- review compulsory for as long as it is in the next version.
-- Staff:  E ...4301 editor (author)   S ...4302 senior_editor   L ...4303 learner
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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004301', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004302', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000004303');

create or replace function pg_temp.gate()
returns jsonb
language sql
as $$ select editorial.entity_review_gate(current_setting('t.entity')::uuid); $$;

create or replace function pg_temp.mark(p_disputed boolean, p_note text default null)
returns void
language sql
as $$ select public.studio_set_claim_disputed(current_setting('t.claim')::uuid, p_disputed, p_note); $$;

-- 1-2: access
select ok(not has_function_privilege('anon', 'public.studio_set_claim_disputed(uuid, boolean, text)', 'execute'),
  'anon cannot reach the function');
select pg_temp.act_as('00000000-0000-4000-8000-000000004303');
select throws_ok($$select public.studio_set_claim_disputed(gen_random_uuid(), true, 'The maker says this is wrong.')$$,
  '42501', null, 'a learner cannot mark a claim');

-- The editor's profile, with one claim that the senior editor approves
select pg_temp.act_as('00000000-0000-4000-8000-000000004301');
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'Disputed Bot', 'slug', 'disputed-bot-043', 'model', 'DB-1',
  'deployment_status_code', 'commercially_available', 'summary', 'A test robot.',
  'non_affiliation_name', 'Example Maker'))::text, true);
select set_config('t.snapshot', public.studio_add_source_snapshot(
  'https://example.test/disputed-bot', 'Example News', 'Report on Disputed Bot', 'T3', date '2026-01-01',
  'A customer alleges that the robot stopped without warning. The maker denies this.', 'full')::text, true);
select set_config('t.claim', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'limitation', 'value_raw_text', 'Stopped without warning', 'evidence_class', 'PR', 'confidence', 0.6,
  'task_group', (util.work_task_groups())[1]))::text, true);
select public.studio_add_reference(current_setting('t.claim')::uuid, current_setting('t.snapshot')::uuid,
  'alleges that the robot stopped without warning', null);
select pg_temp.act_as('00000000-0000-4000-8000-000000004302');
select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept');

-- 3: nothing is needed before the mark
select is(concat_ws('|', pg_temp.gate() ->> 'requires_external', pg_temp.gate() ->> 'disputed_claims'), 'false|[]',
  'an ordinary claim needs no external review');

-- 4-10: marking it
select pg_temp.act_as('00000000-0000-4000-8000-000000004301');
select throws_like($$select pg_temp.mark(true, 'Too short')$$, 'dispute_note_required%', 'the other side''s answer is needed');
select throws_like($$select pg_temp.mark(false)$$, 'claim_not_disputed%', 'there is no mark to remove yet');
select lives_ok($$select pg_temp.mark(true, 'The maker denies this, in the same report.')$$, 'an editor can mark a claim');
select is((select concat_ws('|', c.is_allegation_disputed, c.status, c.qualifiers_json ->> 'dispute_note',
                            c.qualifiers_json ->> 'task_group' = (util.work_task_groups())[1])
             from content.claims c where c.id = current_setting('t.claim')::uuid),
  't|proposed|The maker denies this, in the same report.|t',
  'the claim keeps its other details and goes back for review');
select is(pg_temp.gate() ->> 'requires_external', 'true', 'the profile now needs an external review');
select is(pg_temp.gate() -> 'disputed_claims' ->> 0, current_setting('t.claim'), 'the Studio can say which claim is disputed');
select is((select count(*)::int from content.content_policy_flags
            where target_id = current_setting('t.entity')::uuid and flag = 'external_review_required' and cleared_at is null),
  1, 'the flag is set');

-- 11-12: the requirement holds while the mark is there, and an editor cannot remove the mark
select throws_ok($$select pg_temp.mark(false)$$, '42501', null, 'an editor cannot remove the mark');
select pg_temp.act_as('00000000-0000-4000-8000-000000004302');
select public.studio_require_external_review(current_setting('t.entity')::uuid, 'Trying to go round it.', false);
select is(pg_temp.gate() ->> 'requires_external', 'true', 'dropping the flag does not drop the review of a disputed claim');

-- 13-15: every internal review done, still not approved without the signed review
select public.record_review('claim', current_setting('t.claim')::uuid, 'claim', 'accept');
select pg_temp.act_as('00000000-0000-4000-8000-000000004301');
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks') ->> 'status',
  'editorial_review', 'the profile is submitted');
select throws_like($$select pg_temp.mark(true, 'The maker denies this and gave its own account.')$$,
  'dispute_needs_draft%', 'the note does not change while the profile is reviewed');
select pg_temp.act_as('00000000-0000-4000-8000-000000004302');
select public.record_review('entity', current_setting('t.entity')::uuid, 'editorial', 'accept');
select throws_like($$select public.transition_status('entity', current_setting('t.entity')::uuid, 'approved')$$,
  '%external_review_missing%', 'it cannot be approved without the external review');

-- 16-17: with it, the published snapshot carries the mark and the note
select public.studio_record_external_review(jsonb_build_object('name', 'Test Lawyer', 'role', 'Media lawyer',
  'scope', 'Read the disputed claim and its note.', 'reviewed_on', '2026-01-05',
  'document', 'Reviews folder, 2026-01', 'decision', 'pass'), current_setting('t.entity')::uuid);
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'approved') ->> 'status',
  'approved', 'with the signed review it is approved');
select is((select concat_ws('|', c ->> 'is_allegation_disputed', c -> 'qualifiers_json' ->> 'dispute_note')
             from jsonb_array_elements(editorial.build_entity_snapshot(current_setting('t.entity')::uuid) -> 'claims') c),
  'true|The maker denies this, in the same report.', 'the snapshot carries both');

-- 18-21: removing the mark
select set_config('app.workflow_txn', 'on', true);
update content.entities set status = 'draft' where id = current_setting('t.entity')::uuid;
select set_config('app.workflow_txn', 'off', true);
select lives_ok($$select pg_temp.mark(false)$$, 'a senior editor who did not write the claim can remove it');
select is((select concat_ws('|', c.is_allegation_disputed, c.status, c.qualifiers_json ? 'dispute_note')
             from content.claims c where c.id = current_setting('t.claim')::uuid),
  'f|proposed|f', 'the note goes with it and the claim is reviewed again');
select is(pg_temp.gate() ->> 'requires_external', 'false', 'the claim no longer asks for an external review');
select throws_ok($$select public.studio_set_claim_disputed(gen_random_uuid(), true, 'The maker says this is wrong.')$$,
  'P0002', null, 'an unknown claim is refused');

select * from finish();
rollback;
