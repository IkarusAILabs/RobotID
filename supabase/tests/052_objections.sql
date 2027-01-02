-- Objections (ADR-024): who may object and to what, once for each decision, also while suspended; that
-- somebody else answers; what agreeing does; who reads what; and the clean-up of old decisions.
-- Company A ...5251: owner ...5201, admin ...5202, contributor ...5203. Company B ...5252: owner ...5204.
-- Moderators ...5205 (who decided), ...5206 and ...5207, who belongs to company A. Admins ...5208 (who
-- suspends) and ...5209
begin;
create extension if not exists pgtap with schema extensions;

select plan(85);

create or replace function pg_temp.sign_up(p_id uuid, p_email text, p_confirmed boolean default true)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values (p_id, p_email, case when p_confirmed then now() end,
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
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000005201', 'owner@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005202', 'admin@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005203', 'contrib@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005204', 'rival@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005205', 'decider@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005206', 'second@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005207', 'both@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005208', 'staff@objections.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005209', 'staff2@objections.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000005208', 'admin', '{}', '00000000-0000-4000-8000-000000005208'),
  ('00000000-0000-4000-8000-000000005209', 'admin', '{}', '00000000-0000-4000-8000-000000005208'),
  ('00000000-0000-4000-8000-000000005205', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005208'),
  ('00000000-0000-4000-8000-000000005206', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005208'),
  ('00000000-0000-4000-8000-000000005207', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005208');
insert into marketplace.companies (id, name, country_code) values ('00000000-0000-4000-8000-000000005251', 'Arms Ltd', 'GB'), ('00000000-0000-4000-8000-000000005252', 'Company B', 'GB');
insert into marketplace.company_members (company_id, user_id, role) values
  ('00000000-0000-4000-8000-000000005251', '00000000-0000-4000-8000-000000005201', 'owner'), ('00000000-0000-4000-8000-000000005251', '00000000-0000-4000-8000-000000005202', 'admin'), ('00000000-0000-4000-8000-000000005251', '00000000-0000-4000-8000-000000005203', 'contributor'), ('00000000-0000-4000-8000-000000005251', '00000000-0000-4000-8000-000000005207', 'contributor'),
  ('00000000-0000-4000-8000-000000005252', '00000000-0000-4000-8000-000000005204', 'owner');
-- Decisions, written directly: how they are made is tested in 050
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000005261', '00000000-0000-4000-8000-000000005251', 'Bench Arm', null), ('00000000-0000-4000-8000-000000005262', '00000000-0000-4000-8000-000000005251', 'Tray', 'arms-ltd-tray'), ('00000000-0000-4000-8000-000000005263', '00000000-0000-4000-8000-000000005251', 'Gripper', 'arms-ltd-gripper'),
  ('00000000-0000-4000-8000-000000005264', '00000000-0000-4000-8000-000000005252', 'Cart', null);
insert into marketplace.solution_versions (id, solution_id, version_no, solution, company, content_hash, image_paths, state,
                                           statement, decided_by, decided_at, ended_by, ended_at, reasons, note) values
  ('00000000-0000-4000-8000-000000005271', '00000000-0000-4000-8000-000000005261', 1, '{"format": 1, "name": "Bench Arm"}', '{"format": 1, "name": "Arms Ltd"}', repeat('a', 64),
   array['00000000-0000-4000-8000-000000005251' || '/' || repeat('a', 64) || '.png'], 'changes_requested', 'submission-1', '00000000-0000-4000-8000-000000005205', now(), null, null, '{unclear}', 'Say what it does, please.'),
  ('00000000-0000-4000-8000-000000005272', '00000000-0000-4000-8000-000000005262', 1, '{"format": 1, "name": "Tray"}', '{"format": 1, "name": "Arms Ltd"}', repeat('b', 64),
   array['00000000-0000-4000-8000-000000005251' || '/' || repeat('b', 64) || '.png'], 'removed', 'submission-1', '00000000-0000-4000-8000-000000005206', now(), '00000000-0000-4000-8000-000000005205', now(), '{misleading}', 'The reach is not true.'),
  ('00000000-0000-4000-8000-000000005273', '00000000-0000-4000-8000-000000005263', 1, '{"format": 1, "name": "Gripper"}', '{"format": 1, "name": "Arms Ltd"}', repeat('c', 64),
   '{}', 'published', 'submission-1', '00000000-0000-4000-8000-000000005205', now(), null, null, '{}', null),
  ('00000000-0000-4000-8000-000000005274', '00000000-0000-4000-8000-000000005264', 1, '{"format": 1, "name": "Cart"}', '{"format": 1, "name": "Company B"}', repeat('d', 64),
   '{}', 'changes_requested', 'submission-1', '00000000-0000-4000-8000-000000005205', now(), null, null, '{unclear}', 'Say what it does, please.');
-- Somebody who has left company B had submitted its version
update marketplace.solution_versions set submitted_by = '00000000-0000-4000-8000-000000005207' where id = '00000000-0000-4000-8000-000000005274';
create temp table t (k text primary key, v uuid) on commit drop;
grant select, insert on t to anon, authenticated;

-- Who can reach what
select is((select count(*) from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'marketplace' and c.relname = 'objections' and c.relrowsecurity and c.relforcerowsecurity
              and not pg_catalog.has_any_column_privilege('anon', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_any_column_privilege('authenticated', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_table_privilege('authenticated', c.oid, 'delete, truncate, trigger')), 1::bigint, 'the table has row-level security and no rights for anyone signed in or out');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'marketplace' and (pg_catalog.has_function_privilege('anon', p.oid, 'execute')
              or pg_catalog.has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint, 'nobody can call the inner functions');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('object_to_decision', 'studio_objections', 'studio_answer_objection')
              and pg_catalog.has_function_privilege('authenticated', p.oid, 'execute')
              and not pg_catalog.has_function_privilege('anon', p.oid, 'execute')), 3::bigint, 'a visitor who is not signed in can call none of the three functions');

-- Who may object, and to what
select pg_temp.act_as(null, 'aal1');
set local role anon;
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', null, 'We do not agree: the text says so.')$$, '42501', null, 'a visitor cannot object');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005203', 'aal1');
set local role authenticated;
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', null, 'We do not agree: the text says so.')$$, '42501', 'not_authorised: you cannot do this for that company', 'nor a contributor');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005204', 'aal1');
set local role authenticated;
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', null, 'We do not agree: the text says so.')$$, '42501', 'not_authorised: you cannot do this for that company', 'nor another company');
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005299', null, 'We do not agree: the text says so.')$$, '42501', 'not_authorised: you cannot do this for that company', 'a decision that does not exist gives the same answer');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005205', 'aal2');
set local role authenticated;
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', null, 'We do not agree: the text says so.')$$, '42501', 'not_authorised: you cannot do this for that company', 'nor the moderator');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005202', 'aal1');
set local role authenticated;
select throws_ok($$select public.object_to_decision(null, null, 'We do not agree: the text says so.')$$, '22023', null, 'an objection is to something');
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', '00000000-0000-4000-8000-000000005272', 'We do not agree: the text says so.')$$, '22023', null, 'and to one thing');
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', null, ' short ')$$, '22023', 'objection_required: say why you disagree, in 10 to 2,000 characters', 'it says why');
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005273', null, 'We do not agree: the text says so.')$$, 'P0002', 'decision_not_found: there is no such decision to object to', 'a published version cannot be objected to');
insert into t select 'o1', public.object_to_decision('00000000-0000-4000-8000-000000005271', null, 'We do not agree: the text says so.');
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', null, 'We do not agree: the text says so.')$$, 'P0001', 'already_objected: you have objected to this decision', 'one objection to one decision');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005261') #>> '{listing,answer,id}', '00000000-0000-4000-8000-000000005271', 'the workspace says which decision it was');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005261') #>> '{listing,objections,0,status}', 'open', 'and that the objection is open');
select ok(public.solution_workspace('00000000-0000-4000-8000-000000005261')::text !~ '000000005202|objections.test', 'without saying who wrote it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005201', 'aal1');
set local role authenticated;
insert into t select 'o2', public.object_to_decision('00000000-0000-4000-8000-000000005272', null, 'The reach is in the data sheet.');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005204', 'aal1');
set local role authenticated;
insert into t select 'ob', public.object_to_decision('00000000-0000-4000-8000-000000005274', null, 'It is clear enough to us.');

-- Who reads and answers it
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005201', 'aal1');
set local role authenticated;
select throws_ok($$select public.studio_objections()$$, '42501', null, 'the list is not for companies');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005206', 'aal1');
set local role authenticated;
select throws_ok($$select public.studio_objections()$$, '42501', null, 'nor for a moderator without the authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005207', 'aal2');
set local role authenticated;
select is((select string_agg(x ->> 'solution', ',') from jsonb_array_elements(public.studio_objections()) x), 'Cart', 'a moderator does not see those of their own company');
select is(public.studio_objections() #>> '{0,can_answer}', 'false', 'nor can they answer one about a version they submitted before they left that company');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'ob'), true, 'We have read it again.')$$, '42501', 'own_decision: somebody who did not decide has to answer', 'which the database refuses');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o1'), true, 'We have read it again.')$$, '42501', null, 'they cannot answer those of their own company');
select throws_ok($$select public.studio_listing('00000000-0000-4000-8000-000000005271')$$, '42501', null, 'or read the copy');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005205', 'aal2');
set local role authenticated;
select is((select string_agg(x ->> 'can_answer', ',') from jsonb_array_elements(public.studio_objections()) x), 'false,false,false', 'the moderator who decided sees them, and that another person has to answer');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o1'), true, 'We have read it again.')$$, '42501', 'own_decision: somebody who did not decide has to answer', 'who asked for changes cannot answer');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o2'), true, 'We have read it again.')$$, '42501', 'own_decision: somebody who did not decide has to answer', 'nor who removed the listing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005208', 'aal2');
set local role authenticated;
select is(public.studio_objections(), '[]'::jsonb, 'an admin without the right sees none about listings');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o1'), true, 'We have read it again.')$$, '42501', null, 'and cannot answer them');
select is(public.admin_companies() ->> 'open_objections', '3', 'but sees how many are open');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005206', 'aal2');
set local role authenticated;
select is((select string_agg(x ->> 'can_answer', ',') from jsonb_array_elements(public.studio_objections()) x), 'true,true,true', 'another moderator can answer all, also about a listing they had published');
select ok(public.studio_objections()::text !~ 'objections.test|0000000052[0]', 'and does not see who objected or who decided');
select is(public.studio_listing('00000000-0000-4000-8000-000000005272') ->> 'state', 'removed', 'they can read the copy that was removed');
select is(public.studio_listing('00000000-0000-4000-8000-000000005272') ->> 'note', 'The reach is not true.', 'with the reason given');
select ok(util.can_view_listed_media('00000000-0000-4000-8000-000000005251' || '/' || repeat('b', 64) || '.png'), 'and its image');
select ok(util.company_media_in_use('00000000-0000-4000-8000-000000005251' || '/' || repeat('b', 64) || '.png'), 'which cannot be deleted meanwhile');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o1'), null, 'We have read it again.')$$, '22023', null, 'an answer says whether we agree');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o1'), true, 'ok')$$, '22023', 'objection_answer_required: answer the company, in 10 to 1,000 characters', 'and why');
select throws_ok($$select public.studio_answer_objection('00000000-0000-4000-8000-000000005299', true, 'We have read it again.')$$, 'P0002', null, 'there has to be an objection');
select ok(not public.studio_answer_objection((select v from t where k = 'o1'), false, 'It is still not clear what it does.'), 'they reject one');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o1'), true, 'We have read it again.')$$, 'P0002', 'objection_not_found: it is no longer open', 'once');
select ok(public.studio_answer_objection((select v from t where k = 'o2'), true, 'You are right, it is in there.'), 'and agree with the other');
select is(jsonb_array_length(public.studio_objections()), 1, 'both leave the list');
select throws_ok($$select public.studio_listing('00000000-0000-4000-8000-000000005272')$$, 'P0002', null, 'and the copy is closed again');
select ok(not util.can_view_listed_media('00000000-0000-4000-8000-000000005251' || '/' || repeat('b', 64) || '.png'), 'with its image');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005201', 'aal2');
set local role authenticated;
select is(public.solution_workspace('00000000-0000-4000-8000-000000005261') #>> '{listing,objections,0,answer}', 'It is still not clear what it does.', 'the company reads the answer');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005262') #>> '{listing,objections,0,status}', 'upheld', 'to each');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005262') #>> '{listing,answer,state}', 'removed', 'agreeing publishes nothing by itself');
select is((select string_agg((h ->> 'event') || coalesce(':' || (h ->> 'actor'), ''), ',' order by (h ->> 'id')::bigint) from jsonb_array_elements(public.company_workspace('00000000-0000-4000-8000-000000005251') -> 'history') h), 'objection_raised:admin@objections.test,objection_raised:owner@objections.test,objection_answered,objection_answered', 'the history says so, and does not name us');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005204', 'aal1');
set local role authenticated;
select is(public.marketplace_listings() -> 0 ->> 'name', 'Gripper', 'other listings of the company are not touched');

-- A suspension
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005208', 'aal2');
set local role authenticated;
select public.admin_set_company_suspended('00000000-0000-4000-8000-000000005251', true, 'Please contact us first.');
reset role;
select set_config('request.jwt.claims', '', true);
insert into t select 's1', id from marketplace.company_suspensions where company_id = '00000000-0000-4000-8000-000000005251';
select pg_temp.act_as('00000000-0000-4000-8000-000000005203', 'aal1');
set local role authenticated;
select throws_ok($$select public.object_to_decision(null, (select v from t where k = 's1'), 'We do not agree: the text says so.')$$, '42501', 'not_authorised: you cannot do this for that company', 'a contributor cannot object to it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005204', 'aal1');
set local role authenticated;
select throws_ok($$select public.object_to_decision(null, (select v from t where k = 's1'), 'We do not agree: the text says so.')$$, '42501', 'not_authorised: you cannot do this for that company', 'nor another company');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005201', 'aal1');
set local role authenticated;
select is(public.my_workspace() #>> '{companies,0,suspension,id}', (select v from t where k = 's1')::text, 'the owner sees which suspension it is');
insert into t select 'o3', public.object_to_decision(null, (select v from t where k = 's1'), 'Nobody has told us why.');
select is(public.my_workspace() #>> '{companies,0,suspension,objection,status}', 'open', 'and objects while the company is suspended');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.solution_versions (id, solution_id, version_no, solution, company, content_hash, image_paths, state,
                                           statement, decided_by, decided_at, ended_at, reasons, note) values
  ('00000000-0000-4000-8000-000000005275', '00000000-0000-4000-8000-000000005263', 2, '{}', '{}', repeat('e', 64), array['00000000-0000-4000-8000-000000005251' || '/' || repeat('e', 64) || '.png'], 'changes_requested', 'submission-1',
   '00000000-0000-4000-8000-000000005205', now(), null, '{image}', 'This is not the product.');
select pg_temp.act_as('00000000-0000-4000-8000-000000005201', 'aal1');
set local role authenticated;
select lives_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005275', null, 'The picture shows the product.')$$, 'or to a decision about a listing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005206', 'aal2');
set local role authenticated;
select ok(util.can_view_listed_media('00000000-0000-4000-8000-000000005251' || '/' || repeat('e', 64) || '.png'), 'whose image a moderator can still see');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005204', 'aal1');
set local role authenticated;
select ok(not util.can_view_listed_media('00000000-0000-4000-8000-000000005251' || '/' || repeat('e', 64) || '.png'), 'and nobody else');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005206', 'aal2');
set local role authenticated;
select ok(public.studio_objections()::text !~ 'Nobody has told us why', 'a moderator does not see it');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o3'), true, 'We have read it again.')$$, '42501', null, 'and cannot answer it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005208', 'aal2');
set local role authenticated;
select is(public.studio_objections() #>> '{0,can_answer}', 'false', 'the admin who suspended sees it, and that another admin has to answer');
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o3'), true, 'We have read it again.')$$, '42501', 'own_decision: somebody who did not decide has to answer', 'so they cannot');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005209', 'aal1');
set local role authenticated;
select throws_ok($$select public.studio_answer_objection((select v from t where k = 'o3'), true, 'We have read it again.')$$, '42501', null, 'an admin needs the authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005209', 'aal2');
set local role authenticated;
select is(public.studio_objections() #>> '{0,note}', 'Please contact us first.', 'another admin reads what the company was told');
select ok(public.studio_answer_objection((select v from t where k = 'o3'), true, 'You are right. It is restored.'), 'and agrees');
select is((select c ->> 'status' from jsonb_array_elements(public.admin_companies() -> 'companies') c where c ->> 'id' = '00000000-0000-4000-8000-000000005251'), 'active', 'which restores the company');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005201', 'aal2');
set local role authenticated;
select is(public.my_workspace() #>> '{companies,0,suspension,objection,answer}', 'You are right. It is restored.', 'its owner reads the answer');
select is((select string_agg(h ->> 'event', ',' order by (h ->> 'id')::bigint desc) from jsonb_array_elements(public.company_workspace('00000000-0000-4000-8000-000000005251') -> 'history') h where h ->> 'event' like 'company_%'), 'company_restored,company_suspended', 'and the history says that it is back');
select throws_ok($$select public.object_to_decision(null, (select v from t where k = 's1'), 'We do not agree: the text says so.')$$, 'P0002', null, 'a suspension that is over cannot be objected to');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005209', 'aal2');
set local role authenticated;
select public.admin_set_company_suspended('00000000-0000-4000-8000-000000005251', true, 'A second time, please write.');
reset role;
select set_config('request.jwt.claims', '', true);
insert into t select 's2', id from marketplace.company_suspensions where company_id = '00000000-0000-4000-8000-000000005251' and lifted_at is null;
select pg_temp.act_as('00000000-0000-4000-8000-000000005202', 'aal1');
set local role authenticated;
select is(public.my_workspace() #> '{companies,0,suspension,objection}', 'null'::jsonb, 'a new suspension is a new decision');
select lives_ok($$select public.object_to_decision(null, (select v from t where k = 's2'), 'We do not agree: the text says so.')$$, 'which can be objected to again');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005209', 'aal2');
set local role authenticated;
select ok(not public.admin_set_company_suspended('00000000-0000-4000-8000-000000005251', false, null), 'who suspended can restore it without an answer');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select status || ': ' || answer from marketplace.objections where suspension_id = (select v from t where k = 's2')), 'upheld: We have restored the company.', 'which settles the objection');

-- The switch
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000005201', 'aal1');
set local role authenticated;
select throws_ok($$select public.object_to_decision('00000000-0000-4000-8000-000000005271', null, 'We do not agree: the text says so.')$$, '42501', 'not_authorised: you cannot do this for that company', 'while the marketplace is off nobody can object');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005206', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_objections()$$, '42501', null, 'and moderators read none');
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';

-- Export and erasure
select pg_temp.act_as('00000000-0000-4000-8000-000000005202', 'aal1');
set local role authenticated;
select is((select string_agg(x ->> 'details', ' / ' order by x ->> 'details') from jsonb_array_elements(public.export_my_data() -> 'marketplace_objections') x), 'We do not agree: the text says so. / We do not agree: the text says so.', 'an export holds what the person wrote');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005204', 'aal1');
set local role authenticated;
select is(public.export_my_data() #>> '{marketplace_objections,0,company}', 'Company B', 'and only that');
reset role;
select set_config('request.jwt.claims', '', true);
select ok(account.erase_account('00000000-0000-4000-8000-000000005202'), 'an admin of the company is erased');
select is((select count(*) from marketplace.objections where company_id = '00000000-0000-4000-8000-000000005251' and raised_by is null), 2::bigint, 'their objections stay, without them');

-- The clean-up: off, unapproved, and what it takes when it is on
select is((select string_agg(k.kind || ' ' || (ops.retention_setting() -> 'periods' ->> k.kind), ', ') from ops.retention_kinds() k where k.kind like 'marketplace%'), 'marketplace_report 12, marketplace_version 12, marketplace_suspension 12, marketplace_enquiry 12, marketplace_document 12, marketplace_review 12, marketplace_offer 12, marketplace_output 12', 'there are proposed periods');
select is(ops.retention_setting() -> 'enabled', 'false'::jsonb, 'and the clean-up is off');
insert into marketplace.content_reports (id, company_name, reason, details, status, answer, decided_at) values
  ('00000000-0000-4000-8000-000000005281', 'Arms Ltd', 'other', 'Old and answered.', 'acted', 'We have acted on it.', now() - interval '13 months'),
  ('00000000-0000-4000-8000-000000005282', 'Arms Ltd', 'other', 'Recent and answered.', 'acted', 'We have acted on it.', now() - interval '11 months');
insert into marketplace.content_reports (id, created_at, company_name, reason, details) values
  ('00000000-0000-4000-8000-000000005283', now() - interval '30 months', 'Arms Ltd', 'other', 'Old and open.');
update marketplace.solution_versions set decided_at = now() - interval '13 months' where id in ('00000000-0000-4000-8000-000000005271', '00000000-0000-4000-8000-000000005273', '00000000-0000-4000-8000-000000005274');
update marketplace.objections set decided_at = now() - interval '13 months' where id = (select v from t where k = 'o1');
insert into marketplace.solution_versions (id, solution_id, version_no, solution, company, content_hash, image_paths, state,
                                           statement, decided_by, decided_at, ended_at, reasons, note) values
  ('00000000-0000-4000-8000-000000005276', '00000000-0000-4000-8000-000000005264', 2, '{}', '{}', repeat('d', 64), '{}', 'withdrawn', 'submission-1',
   null, now() - interval '14 months', now() - interval '13 months', '{}', null),
  ('00000000-0000-4000-8000-000000005278', '00000000-0000-4000-8000-000000005262', 2, '{}', '{}', repeat('b', 64), '{}', 'withdrawn', 'submission-1',
   null, now() - interval '14 months', now() - interval '13 months', '{}', null),
  ('00000000-0000-4000-8000-000000005277', '00000000-0000-4000-8000-000000005261', 2, '{}', '{}', repeat('a', 64), '{}', 'changes_requested', 'submission-1',
   null, now() - interval '11 months', null, '{unclear}', 'Say what it does, please.');
update marketplace.solution_versions set ended_at = now() - interval '13 months', decided_at = now() - interval '30 months' where id = '00000000-0000-4000-8000-000000005272';
update marketplace.company_suspensions set suspended_at = now() - interval '30 months', lifted_at = now() - interval '13 months' where id = (select v from t where k = 's1');
update editorial.policy_parameters set value_json = value_json || '{"enabled": true, "approved_by": "Test", "approved_on": "2027-01-01"}'
 where key = 'retention';
select ok(ops.purge_expired() >= 3, 'switched on, it removes what is past its period');
select is((select string_agg(right(id::text, 2), ',' order by id) from marketplace.content_reports), '82,83', 'a recent report stays, and one nobody has answered');
select is((select string_agg(right(id::text, 2), ',' order by id) from marketplace.solution_versions), '72,73,74,75,76,77,78', 'an old decision goes; a recent one, a published one, and all of a solution with an objection that is open or was answered lately stay');
select is((select count(*) from marketplace.company_suspensions where id in ((select v from t where k = 's1'), (select v from t where k = 's2'))), 1::bigint, 'an old suspension goes');
select is((select count(*) from marketplace.objections where id in ((select v from t where k = 'o1'), (select v from t where k = 'o2'), (select v from t where k = 'o3'))), 1::bigint, 'with the objections to what has gone');
select is((select error_text from ops.job_runs where job_name = 'purge_expired' order by started_at desc limit 1), null, 'and nothing failed');

select * from finish();
rollback;
