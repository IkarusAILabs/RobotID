-- Report an error: intake, privacy, rate limits and Studio triage.
-- Staff: E ...1401 editor; L ...1402 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001401', 'editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001402');

-- A published profile to report on, and a draft that is not public.
select set_config('app.workflow_txn', 'on', true);
insert into content.entities (id, kind, canonical_name, slug, model, deployment_status_code,
                              maturity_label_code, non_affiliation_name, status) values
  ('00000000-0000-4000-8000-000000001410', 'robot', 'Report Bot', 'report-bot-014', 'rb014',
   'commercially_available', 'existing', 'Test Maker', 'approved'),
  ('00000000-0000-4000-8000-000000001411', 'robot', 'Hidden Bot', 'hidden-bot-014', 'hb014',
   'commercially_available', 'existing', 'Test Maker', 'draft');
insert into editorial.profile_versions (id, content_kind, content_id, version_no, snapshot_json, snapshot_sha256)
values ('00000000-0000-4000-8000-000000001412', 'entity', '00000000-0000-4000-8000-000000001410', 1, '{}', repeat('a', 64));
update content.entities set status = 'published', published_version_id = '00000000-0000-4000-8000-000000001412'
 where id = '00000000-0000-4000-8000-000000001410';
select set_config('app.workflow_txn', 'off', true);

-- 1-5: anonymous visitors
select pg_temp.act_as(null);
set local role anon;
select lives_ok($$select public.report_error('The payload on this profile looks wrong.', 'report-bot-014', '/universe/report-bot-014')$$,
  'an anonymous visitor reports an error on a published profile');
select lives_ok($$select public.report_error('The Be ready page has a typo in the heading.', null, '/ready')$$,
  'an anonymous visitor reports an error about the site');
select throws_like($$select public.report_error('Wrong.', null, null)$$, '%report_too_short%', 'a report needs a description');
select throws_like($$select public.report_error('This draft profile is wrong somewhere.', 'hidden-bot-014', null)$$,
  '%unknown_profile%', 'a draft profile cannot be reported (and its existence is not confirmed)');
select throws_ok($$select count(*) from editorial.error_reports$$, '42501', null, 'anonymous visitors cannot read reports');
reset role;

-- 6-8: a signed-in learner
select pg_temp.act_as('00000000-0000-4000-8000-000000001402');
set local role authenticated;
select lives_ok($$select public.report_error('The deployment date looks out of date.', 'report-bot-014', null)$$,
  'a learner reports an error');
select is((select count(*) from editorial.error_reports), 0::bigint, 'learners cannot read any report, even their own');
select throws_ok($$select public.studio_error_reports()$$, '42501', null, 'learners cannot open the Studio inbox');
reset role;
select is((select reporter_user_id from editorial.error_reports where body like 'The deployment date%'), '00000000-0000-4000-8000-000000001402'::uuid,
  'a signed-in report is linked to the account');
select is((select count(*) from editorial.error_reports where body like 'The payload%' and reporter_user_id is null and created_by is null),
  1::bigint, 'an anonymous report keeps no account link');

-- 11: rate limit per account
select pg_temp.act_as('00000000-0000-4000-8000-000000001402');
set local role authenticated;
select public.report_error('Report number ' || g || ' about the profile.', 'report-bot-014', null) from generate_series(1, 9) g;
select throws_like($$select public.report_error('One report too many about the profile.', 'report-bot-014', null)$$,
  '%rate_limited%', 'an account can send at most 10 reports a day');
reset role;

-- 12-16: an editor triages
select pg_temp.act_as('00000000-0000-4000-8000-000000001401');
set local role authenticated;
select is(jsonb_array_length(public.studio_error_reports()), 12, 'the editor sees every report');
select is((select r ->> 'entity_name' from jsonb_array_elements(public.studio_error_reports()) r
            where r ->> 'body' like 'The payload%'), 'Report Bot', 'a report names its profile');
select set_config('t.report', (select r ->> 'id' from jsonb_array_elements(public.studio_error_reports()) r
            where r ->> 'body' like 'The payload%'), true);
select throws_like($$select public.studio_set_error_report_status(current_setting('t.report')::uuid, 'actioned')$$,
  '%note_required%', 'closing a report needs a note');
select lives_ok($$select public.studio_set_error_report_status(current_setting('t.report')::uuid, 'actioned', 'Corrected in version 2.')$$,
  'the editor closes the report');
select throws_ok($$update editorial.error_reports set status = 'declined'$$, '42501', null,
  'reports change only through the Studio function');
reset role;

select * from finish();
rollback;
