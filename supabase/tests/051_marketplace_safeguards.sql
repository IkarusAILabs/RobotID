-- Safeguards before outsiders use the marketplace (ADR-023): a recorded decision before the preview
-- opens and who may be invited; suspending a company; reports and answers; the contact address of an
-- erased person. Company A ...5151: owner ...5101, contributor ...5102. Company B ...5152: owner ...5103.
-- Moderator ...5104; moderator ...5105, who belongs to company B; admin ...5106; admin ...5107, in company B
begin;
create extension if not exists pgtap with schema extensions;

select plan(77);

create or replace function pg_temp.sign_up(p_id uuid, p_email text)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values (p_id, p_email, now(),
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

create or replace function pg_temp.act_as(p_id uuid, p_aal text default 'aal2')
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', p_aal)::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"public"' where key = 'registration_mode';
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000005101', 'owner@safe.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005102', 'contrib@safe.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005103', 'rival@safe.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005104', 'moderator@safe.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005105', 'both@safe.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005106', 'admin@safe.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005107', 'admin2@safe.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000005106', 'admin', '{}', '00000000-0000-4000-8000-000000005106'),
  ('00000000-0000-4000-8000-000000005107', 'admin', '{}', '00000000-0000-4000-8000-000000005106'),
  ('00000000-0000-4000-8000-000000005104', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005106'),
  ('00000000-0000-4000-8000-000000005105', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005106');
create temp table t (k text primary key, v uuid) on commit drop;
grant select, insert on t to anon, authenticated;

-- Who can reach what
select is((select count(*) from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'marketplace' and c.relname in ('preview_decisions', 'company_suspensions', 'content_reports')
              and c.relrowsecurity and c.relforcerowsecurity
              and not pg_catalog.has_any_column_privilege('anon', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_any_column_privilege('authenticated', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_table_privilege('authenticated', c.oid, 'delete, truncate, trigger')), 3::bigint,
  'the three tables have row-level security and no rights for anyone signed in or out');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'marketplace' and (pg_catalog.has_function_privilege('anon', p.oid, 'execute')
              or pg_catalog.has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint,
  'nobody can call the inner functions');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('admin_set_marketplace_mode', 'admin_companies', 'admin_set_company_suspended',
                  'report_marketplace', 'my_marketplace_reports', 'studio_reports', 'studio_answer_report')
              and pg_catalog.has_function_privilege('authenticated', p.oid, 'execute')
              and not pg_catalog.has_function_privilege('anon', p.oid, 'execute')), 7::bigint,
  'a visitor who is not signed in can call none of the seven functions, and there is one version of each');

-- Opening the preview: a decision, and for outsiders every assessment
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason')$$, '22023',
  'decision_required: say who the preview is for', 'the preview does not open without a decision');
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason', 'everyone')$$, '22023',
  'decision_required: say who the preview is for', 'or with an unknown one');
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason', 'pilot')$$, '22023',
  'assessments_missing: everything ADR-018 lists has to be done first', 'for people outside the team, the assessments come first');
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason', 'pilot',
    array['scope_record', 'legal_review', 'illegal_content', 'children_access', 'children_risk', 'other_rules', 'impact', 'age_assurance', 'age_assurance'],
    'Made-up decision, kept in the test')$$, '22023',
  'assessments_missing: everything ADR-018 lists has to be done first', 'eight of nine are not enough');
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason', 'pilot',
    array['scope_record', 'legal_review', 'illegal_content', 'children_access', 'children_risk', 'other_rules', 'impact', 'age_assurance', 'notices'], ' ')$$, '22023',
  'reference_required: say who decided and where the documents are', 'and it has to say where they are');
reset role;
select is(marketplace.mode() || (select count(*) from marketplace.preview_decisions)::text, 'off0', 'nothing has opened or been recorded');
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select is(public.admin_set_marketplace_mode('preview', 'Trying it ourselves', 'team', array['impact'], 'ignored for the team'), 'preview',
  'it opens for the team');
select is(public.admin_marketplace() #>> '{decision,scope}', 'team', 'and the page can say so');
reset role;
select is((select confirmed::text || coalesce(reference, '/none') from marketplace.preview_decisions), '{}/none',
  'no assessment is recorded as confirmed for the team');
select is((select decided_by from marketplace.preview_decisions), '00000000-0000-4000-8000-000000005106'::uuid, 'who decided is');

-- The team's preview admits our own staff only
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select throws_ok($$select public.admin_invite_company('owner@safe.test')$$, 'P0001',
  'team_only: the preview is open to our own staff only', 'an account without a staff role cannot be invited');
select throws_ok($$select public.admin_invite_company('nobody@safe.test')$$, 'P0001',
  'team_only: the preview is open to our own staff only', 'nor an address without an account');
select lives_ok($$select public.admin_invite_company(' Both@safe.test ')$$, 'a member of staff can');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005105');
set local role authenticated;
insert into t select 'team', public.create_company('Team Company', 'GB');
select throws_ok($$select public.invite_company_member((select v from t where k = 'team'), 'owner@safe.test', 'contributor')$$, 'P0001',
  'team_only: the preview is open to our own staff only', 'and that company cannot bring an outsider in');
select lives_ok($$select public.invite_company_member((select v from t where k = 'team'), 'moderator@safe.test', 'contributor')$$,
  'only a colleague');
reset role;
select set_config('request.jwt.claims', '', true);
delete from marketplace.companies where id = (select v from t where k = 'team');

-- For people outside the team, and back
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select is(public.admin_set_marketplace_mode('preview', 'Pilot with two companies', 'pilot',
    array['scope_record', 'legal_review', 'illegal_content', 'children_access', 'children_risk', 'other_rules', 'impact', 'age_assurance', 'notices'],
    'Made-up decision, kept in the test'), 'preview', 'with everything confirmed it opens for a pilot');
select lives_ok($$select public.admin_invite_company('owner@safe.test')$$, 'and an outsider can be invited');
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'Only ourselves again', 'team')$$, 'P0001',
  'outsiders_present: people outside the team belong to a company or are invited', 'it cannot be called the team''s while one is invited');
reset role;
select set_config('request.jwt.claims', '', true);
delete from marketplace.company_invites;
insert into marketplace.companies (id, name, country_code, contact_email) values
  ('00000000-0000-4000-8000-000000005151', 'Arms Ltd', 'GB', 'contrib@safe.test'),
  ('00000000-0000-4000-8000-000000005152', 'Company B', 'GB', 'Contrib@Safe.test');
insert into marketplace.company_members (company_id, user_id, role) values
  ('00000000-0000-4000-8000-000000005151', '00000000-0000-4000-8000-000000005101', 'owner'),
  ('00000000-0000-4000-8000-000000005151', '00000000-0000-4000-8000-000000005102', 'contributor'),
  ('00000000-0000-4000-8000-000000005152', '00000000-0000-4000-8000-000000005103', 'owner'),
  ('00000000-0000-4000-8000-000000005152', '00000000-0000-4000-8000-000000005105', 'contributor'),
  ('00000000-0000-4000-8000-000000005152', '00000000-0000-4000-8000-000000005107', 'contributor');
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'Only ourselves again', 'team')$$, 'P0001',
  'outsiders_present: people outside the team belong to a company or are invited', 'nor while one belongs to a company');
reset role;

-- A published listing of company A, written directly: how one gets there is tested in 050
select set_config('request.jwt.claims', '', true);
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000005161', '00000000-0000-4000-8000-000000005151', 'Bench Arm', 'arms-ltd-bench-arm');
insert into marketplace.solution_versions (id, solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at) values
  ('00000000-0000-4000-8000-000000005171', '00000000-0000-4000-8000-000000005161', 1, '{"format": 1, "name": "Bench Arm"}',
   '{"format": 1, "name": "Arms Ltd", "country_code": "GB"}', repeat('a', 64),
   array['00000000-0000-4000-8000-000000005151/' || repeat('a', 64) || '.png'], 'published', 'submission-1', now());

-- Reporting a listing
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.report_marketplace('arms-ltd-bench-arm', null, 'harmful', 'It looks dangerous to me.')$$, '42501', null,
  'a visitor cannot report');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005103', 'aal1');
set local role authenticated;
select throws_ok($$select public.report_marketplace(null, null, 'harmful', 'It looks dangerous to me.')$$, '22023', null,
  'a report is about something');
select throws_ok($$select public.report_marketplace('arms-ltd-bench-arm', '00000000-0000-4000-8000-000000005152', 'harmful', 'It looks dangerous to me.')$$, '22023', null,
  'and about one thing');
select throws_ok($$select public.report_marketplace('arms-ltd-bench-arm', null, 'boring', 'It looks dangerous to me.')$$, '22023', null,
  'with a reason from the list');
select throws_ok($$select public.report_marketplace('arms-ltd-bench-arm', null, 'harmful', ' short ')$$, '22023', null,
  'and an explanation');
select throws_ok($$select public.report_marketplace('no-such-listing', null, 'harmful', 'It looks dangerous to me.')$$, 'P0002', null,
  'a listing that does not exist cannot be reported');
select throws_ok($$select public.report_marketplace(null, '00000000-0000-4000-8000-000000005151', 'harmful', 'It looks dangerous to me.')$$, '42501', null,
  'nor the inside of another company');
insert into t select 'r1', public.report_marketplace('arms-ltd-bench-arm', null, 'harmful', 'It looks dangerous to me.');
select throws_ok($$select public.report_marketplace('arms-ltd-bench-arm', null, 'rights', 'It is my photo as well.')$$, 'P0001',
  'already_reported: you have reported this, and we have not answered yet', 'the same listing waits for its answer');
select is(public.my_marketplace_reports() -> 0 ->> 'status', 'open', 'the person sees that it is open');
reset role;
select is((select company_name || '/' || solution_name || '/' || version_id from marketplace.content_reports),
  'Arms Ltd/Bench Arm/00000000-0000-4000-8000-000000005171', 'the report says which listing and version');

-- Reporting something inside one's own company
select pg_temp.act_as('00000000-0000-4000-8000-000000005102', 'aal1');
set local role authenticated;
insert into t select 'r2', public.report_marketplace(null, '00000000-0000-4000-8000-000000005151', 'personal_data', 'A colleague is in a picture.');
select is(jsonb_array_length(public.my_marketplace_reports()), 1, 'each person sees their own reports only');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005103', 'aal1');
set local role authenticated;
insert into t select 'r3', public.report_marketplace(null, '00000000-0000-4000-8000-000000005152', 'other', 'Something in our own company.');
reset role;

-- The company is not told
select pg_temp.act_as('00000000-0000-4000-8000-000000005101', 'aal2');
set local role authenticated;
select is(public.company_workspace('00000000-0000-4000-8000-000000005151') -> 'history', '[]'::jsonb,
  'the history of the company does not mention the reports');
select is(public.my_marketplace_reports(), '[]'::jsonb, 'and its owner sees none');
select throws_ok($$select public.studio_reports()$$, '42501', null, 'the list is for moderators');
reset role;

-- Moderators
select pg_temp.act_as('00000000-0000-4000-8000-000000005104', 'aal1');
set local role authenticated;
select throws_ok($$select public.studio_reports()$$, '42501', null, 'with an authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select throws_ok($$select public.studio_reports()$$, '42501', null, 'an admin without the right cannot read them');
select is(public.admin_companies() ->> 'open_reports', '3', 'but sees how many are open');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005105');
set local role authenticated;
select is(jsonb_array_length(public.studio_reports() -> 'open'), 2, 'a moderator does not see a report about their own company');
select throws_ok($$select public.studio_answer_report((select v from t where k = 'r3'), true, 'We have looked at it.')$$, '42501', null,
  'and cannot answer it');
insert into t select 'r4', public.report_marketplace('arms-ltd-bench-arm', null, 'misleading', 'The reach is not true.');
select is(jsonb_array_length(public.studio_reports() -> 'open'), 2, 'or see the one they sent');
select throws_ok($$select public.studio_answer_report((select v from t where k = 'r4'), true, 'We have looked at it.')$$, 'P0002', null,
  'or answer it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005104');
set local role authenticated;
select is(jsonb_array_length(public.studio_reports() -> 'open'), 4, 'another moderator sees all four');
select is((select r ->> 'version_id' from jsonb_array_elements(public.studio_reports() -> 'open') r where r ->> 'id' = (select v::text from t where k = 'r1')),
  '00000000-0000-4000-8000-000000005171', 'with the version to open');
select ok(public.studio_reports()::text !~ 'safe.test|000000005103', 'and not who reported');
select throws_ok($$select public.studio_answer_report((select v from t where k = 'r1'), true, 'ok')$$, '22023', null,
  'an answer has to say something');
select throws_ok($$select public.studio_answer_report((select v from t where k = 'r1'), null, 'We have looked at it.')$$, '22023', null,
  'and whether we acted');
select ok(public.studio_answer_report((select v from t where k = 'r1'), false, 'We looked at it and it can stay.'), 'they answer');
select throws_ok($$select public.studio_answer_report((select v from t where k = 'r1'), true, 'On second thoughts.')$$, 'P0002', null,
  'once');
select is(public.studio_reports() #>> '{closed,0,status}', 'no_action', 'it moves to the answered ones');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005103', 'aal1');
set local role authenticated;
select ok(exists (select 1 from jsonb_array_elements(public.my_marketplace_reports()) r
                   where r ->> 'status' = 'no_action' and r ->> 'answer' = 'We looked at it and it can stay.'),
  'the person who reported reads the answer');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.content_reports (reporter_id, company_name, reason, details)
select '00000000-0000-4000-8000-000000005103', 'Made up', 'other', 'One of many reports.' from generate_series(1, 8);
select pg_temp.act_as('00000000-0000-4000-8000-000000005103', 'aal1');
set local role authenticated;
select throws_ok($$select public.report_marketplace('arms-ltd-bench-arm', null, 'harmful', 'It still looks dangerous.')$$, '53400', null,
  'ten reports a day are the most');
reset role;

-- Suspending a company
select pg_temp.act_as('00000000-0000-4000-8000-000000005104');
set local role authenticated;
select throws_ok($$select public.admin_set_company_suspended('00000000-0000-4000-8000-000000005151', true, 'Please contact us first.')$$, '42501', null,
  'a moderator cannot suspend a company');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005106', 'aal1');
set local role authenticated;
select throws_ok($$select public.admin_set_company_suspended('00000000-0000-4000-8000-000000005151', true, 'Please contact us first.')$$, '42501', null,
  'nor an admin without the authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005107');
set local role authenticated;
select throws_ok($$select public.admin_set_company_suspended('00000000-0000-4000-8000-000000005152', true, 'Please contact us first.')$$, '42501',
  'not_authorised: you belong to this company', 'nor one who belongs to it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select throws_ok($$select public.admin_set_company_suspended('00000000-0000-4000-8000-000000005151', true, '')$$, '22023', null,
  'the company is told why');
select ok(public.admin_set_company_suspended('00000000-0000-4000-8000-000000005151', true, 'Please contact us first.'), 'an admin suspends it');
select throws_ok($$select public.admin_set_company_suspended('00000000-0000-4000-8000-000000005151', true, 'Please contact us first.')$$, 'P0001', null,
  'once');
select is((select c ->> 'note' from jsonb_array_elements(public.admin_companies() -> 'companies') c where c ->> 'status' = 'suspended'),
  'Please contact us first.', 'and sees it in the list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005101', 'aal2');
set local role authenticated;
select is(public.my_workspace() #>> '{companies,0,status}', 'suspended', 'its owner sees that it is suspended');
select is(public.my_workspace() #>> '{companies,0,note}', 'Please contact us first.', 'and why');
select throws_ok($$select public.company_workspace('00000000-0000-4000-8000-000000005151')$$, '42501', null, 'the workspace is closed');
select throws_ok($$select public.create_solution('00000000-0000-4000-8000-000000005151', 'Another')$$, '42501', null, 'nothing can be added');
select throws_ok($$select public.delete_company('00000000-0000-4000-8000-000000005151', 'Arms Ltd')$$, '42501', null, 'or deleted');
select throws_ok($$select public.remove_company_member('00000000-0000-4000-8000-000000005151', '00000000-0000-4000-8000-000000005101')$$, 'P0001', null,
  'and the last owner cannot walk away from it');
select ok(not util.can_use_company_media('00000000-0000-4000-8000-000000005151/' || repeat('a', 64) || '.png'), 'its files are closed');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005103', 'aal1');
set local role authenticated;
select is(public.marketplace_listings(), '[]'::jsonb, 'its listing is gone');
select is(public.marketplace_listing('arms-ltd-bench-arm') ->> 'state', 'withdrawn', 'at its address too');
select ok(not util.can_view_listed_media('00000000-0000-4000-8000-000000005151/' || repeat('a', 64) || '.png'), 'with its image');
select is(public.company_workspace('00000000-0000-4000-8000-000000005152') #>> '{company,name}', 'Company B', 'another company is not touched');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005106');
set local role authenticated;
select ok(not public.admin_set_company_suspended('00000000-0000-4000-8000-000000005151', false, null), 'the admin restores it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005101', 'aal2');
set local role authenticated;
select is((select string_agg((h ->> 'event') || coalesce(h ->> 'actor', ''), ',' order by (h ->> 'id')::bigint)
             from jsonb_array_elements(public.company_workspace('00000000-0000-4000-8000-000000005151') -> 'history') h),
  'company_suspended,company_restored', 'everything is back, and the history says what happened without naming us');
reset role;

-- Erasing somebody whose address a company gives as its contact address, whether they belong to it or not
select set_config('request.jwt.claims', '', true);
select ok(account.erase_account('00000000-0000-4000-8000-000000005102'), 'a contributor is erased');
select is((select string_agg(coalesce(contact_email, 'none') || '/' || status || '/' || revision, ',' order by id) from marketplace.companies),
  'none/active/2,none/active/2', 'their address is gone from both companies, which stay open, and older forms no longer fit');
select is((select count(*) from marketplace.content_reports where id = (select v from t where k = 'r2') and reporter_id is null), 1::bigint,
  'their report stays, without them');

-- Export
select pg_temp.act_as('00000000-0000-4000-8000-000000005105');
set local role authenticated;
select is(public.export_my_data() #>> '{marketplace_reports,0,details}', 'The reach is not true.', 'an export holds what the person reported');
reset role;

select * from finish();
rollback;
