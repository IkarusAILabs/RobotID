-- Re-verification schedule (EVD-04, POL-14, STU-13 first cut).
-- Staff: E ...2301 editor (author)  S ...2302 senior_editor   Learner: L ...2309
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002301', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002302', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002309');

-- 1-5: the schedule
select is((select (value_json ->> 'default')::int from editorial.policy_parameters where key = 'reverify_months'), 12,
  'the schedule is stored as a policy parameter with a 12-month default');
select is(content.reverify_months('deployment'), 6, 'where a robot is used is re-checked after 6 months');
select is(content.reverify_months('payload_kg'), 12, 'specifications are re-checked after 12 months');
select is(content.reverify_months('developer'), 36, 'historical facts are re-checked after 36 months');
select is(content.reverify_months('arm_reach_m'), 12, 'any other property uses the default');

-- A profile with two claims is written, reviewed and published.
select pg_temp.act_as('00000000-0000-4000-8000-000000002301');
set local role authenticated;
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'Schedule Bot', 'slug', 'schedule-bot-023', 'model', 'SB-1',
  'deployment_status_code', 'commercially_available', 'summary', 'A test robot.',
  'non_affiliation_name', 'Example Maker'))::text, true);
select set_config('t.snap', public.studio_add_source_snapshot(
  'https://example.test/schedule-bot', 'Example Maker', 'Schedule Bot data sheet', 'T2', date '2026-01-01',
  'Schedule Bot data sheet. The robot carries a payload of 12 kg. It is used in warehouses in Europe.', 'full')::text, true);
select set_config('t.claimA', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '12 kg', 'unit', 'kg', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select public.studio_add_reference(current_setting('t.claimA')::uuid, current_setting('t.snap')::uuid, 'payload of 12 kg');
select set_config('t.claimB', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'deployment', 'value_raw_text', 'Warehouses in Europe', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select public.studio_add_reference(current_setting('t.claimB')::uuid, current_setting('t.snap')::uuid, 'used in warehouses in Europe');

-- 6: no date before verification
select is((select reverify_due_at from content.claims where id = current_setting('t.claimA')::uuid), null,
  'an unverified claim has no re-verification date');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000002302');
set local role authenticated;
select public.record_review('claim', current_setting('t.claimA')::uuid, 'claim', 'accept');
select public.record_review('claim', current_setting('t.claimB')::uuid, 'claim', 'accept');
reset role;

-- 7-8: approval sets the date from the property
select is((select reverify_due_at from content.claims where id = current_setting('t.claimA')::uuid),
  now() + interval '12 months', 'an approved specification is due 12 months after verification');
select is((select reverify_due_at from content.claims where id = current_setting('t.claimB')::uuid),
  now() + interval '6 months', 'an approved deployment claim is due 6 months after verification');

select pg_temp.act_as('00000000-0000-4000-8000-000000002301');
set local role authenticated;
select public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002302');
set local role authenticated;
select public.record_review('entity', current_setting('t.entity')::uuid, 'editorial', 'accept', '{}'::jsonb, 'Matches the data sheet.');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002301');
set local role authenticated;
select public.transition_status('entity', current_setting('t.entity')::uuid, 'approved');
select public.publish_entity('entity', current_setting('t.entity')::uuid, 'First version.');
reset role;

-- 9-10: readers see the date in the snapshot and the public view
select pg_temp.act_as(null);
set local role anon;
select ok((select exists (
    select 1 from public.evidence_profiles p, jsonb_array_elements(p.snapshot_json -> 'claims') c
     where p.slug = 'schedule-bot-023' and c ->> 'property' = 'payload_kg' and c ->> 'reverify_due_at' is not null)),
  'the published snapshot carries each claim''s re-verification date');
select ok((select reverify_due_at is not null from public.published_claims where id = current_setting('t.claimA')::uuid),
  'the public claims view shows the date');

-- 11-12: only editors read the queue
select throws_like($$select public.studio_reverification_queue()$$, '%permission denied%',
  'visitors cannot read the queue');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002309');
set local role authenticated;
select throws_like($$select public.studio_reverification_queue()$$, '%not_authorised%',
  'signed-in readers cannot read the queue');
reset role;

-- The payload claim was last verified 13 months ago.
select set_config('app.workflow_txn', 'on', true);
update content.claims set last_verified_at = now() - interval '13 months' where id = current_setting('t.claimA')::uuid;
select set_config('app.workflow_txn', 'off', true);

-- 13-14: an overdue claim appears in the queue; one not due soon does not
select pg_temp.act_as('00000000-0000-4000-8000-000000002301');
set local role authenticated;
select ok((select exists (select 1 from jsonb_array_elements(public.studio_reverification_queue(60) -> 'items') i
            where i ->> 'claim_id' = current_setting('t.claimA') and (i ->> 'overdue')::boolean)),
  'an overdue claim is listed as overdue');
select ok((select not exists (select 1 from jsonb_array_elements(public.studio_reverification_queue(60) -> 'items') i
            where i ->> 'claim_id' = current_setting('t.claimB'))),
  'a claim due in 6 months is not in the 60-day queue');

-- 15-16: re-verification needs the profile reopened, and someone other than the writer
select throws_like($$select public.studio_reverify_claim(current_setting('t.claimA')::uuid, 'Checked the data sheet.')$$,
  '%profile_locked%', 'claims of a published profile are re-verified only after reopening');
select public.studio_reopen_entity(current_setting('t.entity')::uuid, 'Scheduled re-verification.');
select throws_like($$select public.studio_reverify_claim(current_setting('t.claimA')::uuid, 'Checked the data sheet.')$$,
  '%self_review%', 'the writer of a claim cannot re-verify it');
reset role;

-- 17-20: another editor re-verifies it
select pg_temp.act_as('00000000-0000-4000-8000-000000002302');
set local role authenticated;
select throws_like($$select public.studio_reverify_claim(current_setting('t.claimA')::uuid, ' ')$$,
  '%note_required%', 're-verification needs a note of what was checked');
select is((public.studio_reverify_claim(current_setting('t.claimA')::uuid, 'Data sheet still says 12 kg.') ->> 'reverify_due_at')::timestamptz,
  now() + interval '12 months', 're-verifying sets the next date from today');
select is((select status::text from content.claims where id = current_setting('t.claimA')::uuid), 'published',
  'the claim stays published (the next version still needs review)');
select ok((select not exists (select 1 from jsonb_array_elements(public.studio_reverification_queue(60) -> 'items') i
            where i ->> 'claim_id' = current_setting('t.claimA'))),
  'a re-verified claim leaves the queue');

-- 21: a retired claim is not re-verified
select public.studio_set_claim_retired(current_setting('t.claimB')::uuid, true, 'No longer sold in Europe');
select throws_like($$select public.studio_reverify_claim(current_setting('t.claimB')::uuid, 'Checked the page.')$$,
  '%claim_not_published%', 'a claim retired from the next version is not re-verified');
reset role;

-- 22: a broken parameter never stops claims being saved
update editorial.policy_parameters set value_json = '{"default": "soon"}'::jsonb where key = 'reverify_months';
select is(content.reverify_months('payload_kg'), 12, 'an invalid schedule falls back to 12 months');

select * from finish();
rollback;
