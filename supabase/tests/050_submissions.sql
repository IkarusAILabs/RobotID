-- Submitting, checking and publishing (ADR-022): what was submitted cannot change; who may submit,
-- check, publish, remove, withdraw and read; that drafts never appear; files, the switch and the log.
-- Company A ...5051: owner ...5001, admin ...5002, contributor ...5003. Company B ...5052: owner ...5004.
-- Moderators ...5005 and ...5007, who also belongs to company A. Staff admin ...5006. Reader ...5008
begin;
create extension if not exists pgtap with schema extensions;

select plan(139);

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
select pg_temp.sign_up('00000000-0000-4000-8000-000000005001', 'owner@listings.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005002', 'admin@listings.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005003', 'contrib@listings.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005004', 'rival@listings.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005005', 'moderator@listings.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005006', 'staffadmin@listings.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005007', 'both@listings.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005008', 'reader@listings.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000005006', 'admin', '{}', '00000000-0000-4000-8000-000000005006'),
  ('00000000-0000-4000-8000-000000005005', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005006'),
  ('00000000-0000-4000-8000-000000005007', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005006');
insert into marketplace.companies (id, name, country_code, summary) values
  ('00000000-0000-4000-8000-000000005051', 'Arms Ltd', 'GB', 'Arms for workshops.'), ('00000000-0000-4000-8000-000000005052', 'Company B', 'GB', null);
insert into marketplace.company_members (company_id, user_id, role) values
  ('00000000-0000-4000-8000-000000005051', '00000000-0000-4000-8000-000000005001', 'owner'), ('00000000-0000-4000-8000-000000005051', '00000000-0000-4000-8000-000000005002', 'admin'), ('00000000-0000-4000-8000-000000005051', '00000000-0000-4000-8000-000000005003', 'contributor'), ('00000000-0000-4000-8000-000000005051', '00000000-0000-4000-8000-000000005007', 'contributor'),
  ('00000000-0000-4000-8000-000000005052', '00000000-0000-4000-8000-000000005004', 'owner');
create temp table t (k text primary key, v uuid) on commit drop;
grant select on t to anon, authenticated;
-- A complete solution, written directly: what members may write is tested in 049.
create or replace function pg_temp.complete_solution(p_key text, p_file text)
returns void
language plpgsql
as $$
declare
  v_id uuid;
begin
  insert into marketplace.solutions (company_id, name, summary, description, stage, problem, how_it_solves, limitations)
  values ('00000000-0000-4000-8000-000000005051', 'Bench Arm', 'Sorts parts.', 'Two lines.', 'pilot', 'Sorting by hand.', 'It sorts.', 'Dry parts only.')
  returning id into v_id;
  insert into marketplace.solution_terms values (v_id, 'manufacturing'), (v_id, 'order_picking'), (v_id, 'robot_arm');
  insert into marketplace.solution_capabilities (solution_id, topic_code, answer)
  select v_id, x.code, 'not_disclosed' from marketplace.taxonomy_terms x where x.kind = 'capability';
  insert into marketplace.solution_media (solution_id, storage_path, alt_text, is_main)
  values (v_id, '00000000-0000-4000-8000-000000005051' || '/' || repeat(p_file, 64) || '.png', 'A white arm above a tray', true);
  insert into t values (p_key, v_id);
end;
$$;
select pg_temp.complete_solution('arm', 'a');
-- The version of a solution that is waiting, or the published one.
create or replace function pg_temp.remember(p_key text, p_solution text, p_state text)
returns void
language sql
as $$
  insert into t select p_key, v.id from marketplace.solution_versions v
   where v.solution_id = (select x.v from t x where x.k = p_solution) and v.state = p_state
  on conflict (k) do update set v = excluded.v;
$$;

-- Who can reach the tables: nobody directly
select is((select count(*) from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'marketplace' and c.relname in ('solution_versions', 'company_checks')
              and c.relrowsecurity and c.relforcerowsecurity
              and not pg_catalog.has_any_column_privilege('anon', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_any_column_privilege('authenticated', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_table_privilege('authenticated', c.oid, 'delete, truncate, trigger')), 2::bigint,
  'both tables have row-level security and no rights for anyone signed in or out');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'marketplace' and (pg_catalog.has_function_privilege('anon', p.oid, 'execute')
              or pg_catalog.has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint,
  'nobody can call the inner functions of the marketplace');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('submit_solution', 'cancel_submission', 'withdraw_solution', 'studio_listings',
                  'studio_listing', 'studio_check_company', 'studio_decide_listing', 'studio_remove_listing', 'marketplace_listings', 'marketplace_listing')
              and pg_catalog.has_function_privilege('authenticated', p.oid, 'execute')
              and not pg_catalog.has_function_privilege('anon', p.oid, 'execute')), 10::bigint,
  'a visitor who is not signed in can call none of the ten new functions');
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.marketplace_listings()$$, '42501', null,
  'or read listings');
reset role;

-- Submitting: an admin or owner, when nothing is missing, and only what they have read
select pg_temp.act_as('00000000-0000-4000-8000-000000005003', 'aal1');
set local role authenticated;
select is(public.solution_workspace((select v from t where k = 'arm')) ->> 'can_submit', 'false',
  'a contributor is told that they cannot submit');
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'and cannot');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,company_gaps}'), '["company_legal_name"]'::jsonb,
  'the company has to say what its legal name is');
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'P0001', $m$incomplete: something required is missing$m$,
  'before anything can be submitted');
reset role;
update marketplace.companies set legal_name = 'Arms Limited', registration_number = '01234567' where id = '00000000-0000-4000-8000-000000005051';
create or replace function pg_temp.revision() returns int language sql security definer as $$ select revision from marketplace.companies where id = '00000000-0000-4000-8000-000000005051' $$;
grant execute on function pg_temp.revision() to authenticated;
update marketplace.solutions set limitations = null where id = (select v from t where k = 'arm');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'P0001', $m$incomplete: something required is missing$m$,
  'a solution with a gap is refused too');
reset role;
update marketplace.solutions set limitations = 'Dry parts only.' where id = (select v from t where k = 'arm');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), null)$$, '22023', null,
  'the statement has to be confirmed');
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), repeat('0', 64), true)$$, 'P0001', $m$changed_since: this has changed since you opened it$m$,
  'what was read has to be what is submitted');
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), null, true)$$, 'P0001', $m$changed_since: this has changed since you opened it$m$,
  'and cannot be left out');
select lives_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'an admin submits it');
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'P0001', $m$already_submitted: a version is waiting to be checked$m$,
  'one version waits at a time');
reset role;
select pg_temp.remember('v1', 'arm', 'submitted');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,submitted}') - 'at' - 'id', '{"version": 1, "changed": false}'::jsonb,
  'the company sees that it is waiting');
reset role;

-- The copy does not follow the draft, and nobody can change it
update marketplace.solutions set summary = 'A SECRET draft.', revision = revision + 1 where id = (select v from t where k = 'arm');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,submitted,changed}'), 'true'::jsonb,
  'the company sees that its draft has moved on');
reset role;
select is((select solution ->> 'summary' from marketplace.solution_versions where id = (select v from t where k = 'v1')), 'Sorts parts.',
  'the copy has not');
select is((select company - 'format' - 'claims' from marketplace.solution_versions where id = (select v from t where k = 'v1')), '{"name": "Arms Ltd", "summary": "Arms for workshops.", "description": null, "website_url": null, "country_code": "GB", "town": null}'::jsonb,
  'it holds the public part of the company profile only');
select throws_ok($$update marketplace.solution_versions set solution = solution || '{"summary": "Other"}' where id = (select v from t where k = 'v1')$$, 'P0001', $m$locked_copy: a submitted version cannot be changed$m$,
  'not even the database owner changes the text');
select throws_ok($$update marketplace.solution_versions set image_paths = '{}' where id = (select v from t where k = 'v1')$$, 'P0001', $m$locked_copy: a submitted version cannot be changed$m$,
  'or the images');
select throws_ok($$update marketplace.solution_versions set state = 'withdrawn', decided_at = now(), ended_at = now() where id = (select v from t where k = 'v1')$$, 'P0001', $m$locked_copy: submitted cannot become withdrawn$m$,
  'or skips the decision');
select pg_temp.act_as('00000000-0000-4000-8000-000000005003', 'aal1');
set local role authenticated;
select is(public.remove_solution_image((public.solution_workspace((select v from t where k = 'arm')) #>> '{document,images,0,id}')::uuid), null::text,
  'a file of a waiting version is not handed over for deletion');
reset role;
select ok(util.company_media_in_use('00000000-0000-4000-8000-000000005051' || '/' || repeat('a', 64) || '.png'),
  'and the store keeps it');
insert into marketplace.solution_media (solution_id, storage_path, alt_text, is_main) values ((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000005051' || '/' || repeat('b', 64) || '.png', 'A white arm from the side', true);

-- Other people
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal2');
set local role authenticated;
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), repeat('0', 64), true)$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'another company cannot submit it');
select throws_ok($$select public.cancel_submission((select v from t where k = 'v1'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or take it back');
select throws_ok($$select public.withdraw_solution((select v from t where k = 'arm'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or withdraw it');
select throws_ok($$select public.cancel_submission('00000000-0000-4000-8000-000000005099')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'one that does not exist gives the same answer');
select throws_ok($$select public.studio_listings()$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or see the queue');
select throws_ok($$select public.studio_listing((select v from t where k = 'v1'))$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or read it there');
select throws_ok($$select public.studio_check_company('00000000-0000-4000-8000-000000005051', 1, 'Companies House')$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or check the company');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), repeat('0', 64), true, '{}', '')$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or publish it');
select throws_ok($$select public.studio_remove_listing((select v from t where k = 'v1'), '{other}', 'Remove this, please.')$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or remove it');
select is(public.marketplace_listings(), '[]'::jsonb,
  'a member of any company may browse, and a waiting version is not there');
select ok(not util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('a', 64) || '.png'),
  'nor are its images');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005008', 'aal2');
set local role authenticated;
select throws_ok($$select public.marketplace_listings()$$, '42501', $m$not_authorised: the marketplace is not open to you$m$,
  'somebody without a company cannot browse a preview');
select throws_ok($$select public.marketplace_listing('arms-ltd-bench-arm')$$, '42501', $m$not_authorised: the marketplace is not open to you$m$,
  'or open a listing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005006', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_listings()$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'a staff admin needs the capability as well');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005007', 'aal2');
set local role authenticated;
select is(public.studio_listings(), '{"waiting": [], "published": []}'::jsonb,
  'a moderator does not see their own company in the queue');
select throws_ok($$select public.studio_listing((select v from t where k = 'v1'))$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or read its submission there');
select throws_ok($$select public.studio_check_company('00000000-0000-4000-8000-000000005051', 1, 'Companies House')$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or check it');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), repeat('0', 64), true, '{}', '')$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or publish it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal1');
set local role authenticated;
select throws_ok($$select public.studio_listings()$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'a moderator needs the authenticator app');
reset role;

-- A moderator reads the copy and asks for changes
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select is((public.studio_listings() #> '{waiting,0}') - 'at' - 'id', '{"name": "Bench Arm", "company": "Arms Ltd", "version": 1, "company_checked": false}'::jsonb,
  'a moderator sees what is waiting');
select is(public.studio_listing((select v from t where k = 'v1')) #>> '{solution,summary}', 'Sorts parts.',
  'and reads the copy, not the draft');
select is(public.studio_listing((select v from t where k = 'v1')) #>> '{identity,legal_name}', 'Arms Limited',
  'with the details that are not published, to look the company up');
select ok(public.studio_listing((select v from t where k = 'v1')) -> 'changed' = 'null'::jsonb,
  'there is no published version to compare it with');
select ok(util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('a', 64) || '.png') and not util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('b', 64) || '.png'),
  'the store shows them images of the copy, not of the draft');
select throws_ok($$select public.solution_workspace((select v from t where k = 'arm'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'the draft stays closed to them');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), (public.studio_listing((select v from t where k = 'v1')) ->> 'content_hash'), true, '{}', '')$$, 'P0001', $m$company_not_checked: check the company first$m$,
  'nothing is published before the company is checked');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), (public.studio_listing((select v from t where k = 'v1')) ->> 'content_hash'), null, '{}', '')$$, '22023', null,
  'a decision is needed');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), (public.studio_listing((select v from t where k = 'v1')) ->> 'content_hash'), false, '{}', '')$$, '22023', null,
  'asking for changes needs a reason');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), (public.studio_listing((select v from t where k = 'v1')) ->> 'content_hash'), false, '{nonsense}', 'Say how it was measured.')$$, '22023', null,
  'from the list');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), (public.studio_listing((select v from t where k = 'v1')) ->> 'content_hash'), false, '{unsupported}', 'Fix it')$$, '22023', null,
  'and a message');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), repeat('0', 64), false, '{unsupported}', 'Say how it was measured.')$$, 'P0001', $m$changed_since: this is not the version you read$m$,
  'and the version they read');
select is(public.studio_decide_listing((select v from t where k = 'v1'), (public.studio_listing((select v from t where k = 'v1')) ->> 'content_hash'), false, '{unsupported,unclear,unclear}', 'Say how it was measured.'), null::text,
  'then it goes back');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v1'), repeat('0', 64), false, '{unclear}', 'Say how it was measured.')$$, 'P0002', null,
  'once');
select throws_ok($$select public.studio_listing((select v from t where k = 'v1'))$$, 'P0002', null,
  'after which it is no longer theirs to read');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005003', 'aal1');
set local role authenticated;
select is((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,answer}') - 'id' - 'at', '{"state": "changes_requested", "version": 1, "reasons": ["unclear", "unsupported"], "note": "Say how it was measured."}'::jsonb,
  'everyone in the company sees why');
select ok(public.solution_workspace((select v from t where k = 'arm'))::text !~ '000000005005',
  'and not who decided');
select is((public.company_solutions('00000000-0000-4000-8000-000000005051') -> 0) - 'id' - 'updated_at', '{"name": "Bench Arm", "stage": "pilot", "gaps": 0, "submitted": false, "published": false, "answer": true}'::jsonb,
  'the list says so too');
reset role;

-- Taking a submission back
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select lives_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'the next version is submitted');
reset role;
select pg_temp.remember('v2', 'arm', 'submitted');
select pg_temp.act_as('00000000-0000-4000-8000-000000005003', 'aal1');
set local role authenticated;
select throws_ok($$select public.cancel_submission((select v from t where k = 'v2'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'a contributor cannot take it back');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is(public.cancel_submission((select v from t where k = 'v2')), '{}'::text[],
  'an admin can; the draft still uses its images');
select throws_ok($$select public.cancel_submission((select v from t where k = 'v1'))$$, 'P0002', null,
  'but not one that was answered');
reset role;
select ok(not exists (select 1 from marketplace.solution_versions where id = (select v from t where k = 'v2')),
  'nothing is kept of it');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select lives_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'it can be submitted again');
reset role;
select pg_temp.remember('v2', 'arm', 'submitted');

-- Checking the company, and publishing
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_check_company('00000000-0000-4000-8000-000000005051', pg_temp.revision() + 1, 'Companies House')$$, 'P0001', $m$changed_since: the company has changed this since you opened it$m$,
  'a moderator confirms only what they have seen');
select ok(public.studio_check_company('00000000-0000-4000-8000-000000005051', pg_temp.revision(), 'Companies House'),
  'a moderator finds the company in a register');
select is(public.studio_listings() #>> '{waiting,0,company_checked}', 'true',
  'the queue shows it');
reset role;
update marketplace.companies set name = 'Arms Group', revision = revision + 1 where id = '00000000-0000-4000-8000-000000005051';
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v2'), (public.studio_listing((select v from t where k = 'v2')) ->> 'content_hash'), true, '{}', '')$$, 'P0001', $m$company_not_checked: check the company first$m$,
  'the check lapses when the company changes its name');
select ok(public.studio_check_company('00000000-0000-4000-8000-000000005051', pg_temp.revision(), 'Companies House'),
  'it can be checked again');
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v2'), (public.studio_listing((select v from t where k = 'v2')) ->> 'content_hash'), true, '{}', '')$$, 'P0001', $m$company_changed: the company has changed its name or country since$m$,
  'but the copy still carries the old name');
select ok(not public.studio_check_company('00000000-0000-4000-8000-000000005051', pg_temp.revision(), '  '),
  'a check can be taken back');
reset role;
update marketplace.companies set name = 'Arms Ltd', revision = revision + 1 where id = '00000000-0000-4000-8000-000000005051';
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select ok(public.studio_check_company('00000000-0000-4000-8000-000000005051', pg_temp.revision(), 'Companies House'),
  'and made again');
reset role;
update marketplace.solution_versions set submitted_by = '00000000-0000-4000-8000-000000005005' where id = (select v from t where k = 'v2');
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_decide_listing((select v from t where k = 'v2'), (public.studio_listing((select v from t where k = 'v2')) ->> 'content_hash'), true, '{}', '')$$, '42501', $m$not_authorised: you submitted this yourself$m$,
  'nobody publishes what they submitted themselves, also after leaving the company');
select is(public.studio_listings() -> 'waiting', '[]'::jsonb,
  'and it is not in their queue');
reset role;
update marketplace.solution_versions set submitted_by = '00000000-0000-4000-8000-000000005002' where id = (select v from t where k = 'v2');
update account.users set status = 'suspended' where id = '00000000-0000-4000-8000-000000005005';
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_listings()$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'a suspended moderator cannot moderate');
reset role;
update account.users set status = 'active' where id = '00000000-0000-4000-8000-000000005005';
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select is(public.studio_decide_listing((select v from t where k = 'v2'), (public.studio_listing((select v from t where k = 'v2')) ->> 'content_hash'), true, '{}', ''), 'arms-ltd-bench-arm',
  'then the copy is published, at an address made from the names');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select is((public.marketplace_listings() -> 0) - 'published_at', '{"slug": "arms-ltd-bench-arm", "name": "Bench Arm", "summary": "A SECRET draft.", "stage": "pilot", "company": "Arms Ltd", "country_code": "GB"}'::jsonb,
  'members of other companies can read it');
select is(public.marketplace_listing('arms-ltd-bench-arm') #>> '{check,register}', 'Companies House',
  'with the register the company was found in');
select ok(public.marketplace_listing('arms-ltd-bench-arm')::text !~ 'Arms Limited|01234567|00000000500',
  'and without the legal name, the number or any account');
select is(public.marketplace_listing('nothing-here'), null::jsonb,
  'an address that was never used has nothing');
select ok(util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('b', 64) || '.png') and not util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('a', 64) || '.png'),
  'the store shows the images of the published copy only');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005006', 'aal2');
set local role authenticated;
select is(jsonb_array_length(public.marketplace_listings()), 1,
  'a staff admin may browse');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005008', 'aal2');
set local role authenticated;
select throws_ok($$select public.marketplace_listings()$$, '42501', $m$not_authorised: the marketplace is not open to you$m$,
  'somebody without a company still may not');
select ok(not util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('b', 64) || '.png'),
  'or see the images');
reset role;

-- A newer version replaces it, at the same address
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select throws_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'P0001', $m$nothing_changed: this is what is published already$m$,
  'the same text is not submitted twice');
select throws_ok($$select public.delete_solution((select v from t where k = 'arm'), 'Bench Arm')$$, 'P0001', $m$still_published: withdraw the listing first$m$,
  'a published solution cannot be deleted');
reset role;
update marketplace.solutions set summary = 'Sorts small parts.', revision = revision + 1 where id = (select v from t where k = 'arm');
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('arms-ltd-bench-arm') #>> '{solution,summary}', 'A SECRET draft.',
  'readers do not see the draft change');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,published,changed}'), 'true'::jsonb,
  'the company does');
select lives_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'and submits it');
reset role;
select pg_temp.remember('v3', 'arm', 'submitted');
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select is(public.studio_listing((select v from t where k = 'v3')) -> 'changed', '["summary"]'::jsonb,
  'the moderator sees what is different');
select is((select string_agg(e ->> 'state', ',') from jsonb_array_elements(public.studio_listing((select v from t where k = 'v3')) -> 'earlier') e), 'published,changes_requested',
  'and what happened before');
select is(public.studio_decide_listing((select v from t where k = 'v3'), (public.studio_listing((select v from t where k = 'v3')) ->> 'content_hash'), true, '{}', ''), 'arms-ltd-bench-arm',
  'the address stays');
reset role;
select is((select string_agg(version_no || ':' || state, ',' order by version_no) from marketplace.solution_versions where solution_id = (select v from t where k = 'arm')), '1:changes_requested,2:superseded,3:published',
  'one version is published, and the earlier ones are kept');
update marketplace.companies set registration_number = '7654321', revision = revision + 1 where id = '00000000-0000-4000-8000-000000005051';
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select ok(public.marketplace_listing('arms-ltd-bench-arm') -> 'check' = 'null'::jsonb,
  'when its details change, the page no longer says that the company was found');
reset role;
update marketplace.companies set registration_number = '01234567', revision = revision + 1 where id = '00000000-0000-4000-8000-000000005051';
update marketplace.companies set name = 'Arms Group', revision = revision + 1 where id = '00000000-0000-4000-8000-000000005051';
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select ok(public.studio_check_company('00000000-0000-4000-8000-000000005051', pg_temp.revision(), 'Companies House'),
  'a moderator checks the company under a new name');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select ok(public.marketplace_listing('arms-ltd-bench-arm') -> 'check' = 'null'::jsonb,
  'a page with the old name does not use that check');
reset role;
update marketplace.companies set name = 'Arms Ltd', revision = revision + 1 where id = '00000000-0000-4000-8000-000000005051';
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select ok(public.studio_check_company('00000000-0000-4000-8000-000000005051', pg_temp.revision(), 'Companies House'),
  'and again under the old name');
reset role;

-- Removing and withdrawing
update marketplace.solutions set summary = 'Sorts parts of any size.', revision = revision + 1 where id = (select v from t where k = 'arm');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select lives_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'a fourth version is submitted');
reset role;
select pg_temp.remember('v4', 'arm', 'submitted');
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select is(public.studio_decide_listing((select v from t where k = 'v4'), (public.studio_listing((select v from t where k = 'v4')) ->> 'content_hash'), false, '{misleading}', 'Not parts of any size.'), null::text,
  'and sent back, while the third stays published');
reset role;
update marketplace.solution_versions set decided_at = decided_at - interval '1 hour' where id = (select v from t where k = 'v4');
select pg_temp.act_as('00000000-0000-4000-8000-000000005007', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_remove_listing((select v from t where k = 'v3'), '{other}', 'Remove this, please.')$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'a moderator cannot remove a listing of their own company');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_remove_listing((select v from t where k = 'v3'), '{}', 'Remove this, please.')$$, '22023', null,
  'removing needs a reason');
select throws_ok($$select public.studio_remove_listing((select v from t where k = 'v3'), '{rights}', null)$$, '22023', null,
  'and a message');
select ok(public.studio_remove_listing((select v from t where k = 'v3'), '{rights}', 'The photo belongs to somebody else.'),
  'a moderator removes it');
select throws_ok($$select public.studio_remove_listing((select v from t where k = 'v3'), '{rights}', 'The photo belongs to somebody else.')$$, 'P0002', null,
  'once');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('arms-ltd-bench-arm'), '{"state": "withdrawn"}'::jsonb,
  'its address says that it is gone, and not why');
select is(public.marketplace_listings(), '[]'::jsonb,
  'it is not listed any more');
select ok(not util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('b', 64) || '.png'),
  'and its images are closed');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,answer,state}'), '"removed"'::jsonb,
  'the company sees that it was removed');
select lives_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'and can submit it again');
reset role;
select pg_temp.remember('v4', 'arm', 'submitted');
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select is(public.studio_decide_listing((select v from t where k = 'v4'), (public.studio_listing((select v from t where k = 'v4')) ->> 'content_hash'), true, '{}', ''), 'arms-ltd-bench-arm',
  'it comes back at the same address');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005003', 'aal1');
set local role authenticated;
select throws_ok($$select public.withdraw_solution((select v from t where k = 'arm'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'a contributor cannot withdraw it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select ok((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,answer}') = 'null'::jsonb,
  'an accepted version settles the earlier answer');
reset role;
update marketplace.solutions set summary = 'Sorts small, dry parts.', revision = revision + 1 where id = (select v from t where k = 'arm');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select lives_ok($$select public.submit_solution((select v from t where k = 'arm'), (public.solution_workspace((select v from t where k = 'arm')) #>> '{listing,content_hash}'), true)$$, 'a newer version waits while this one is published');
select is(public.withdraw_solution((select v from t where k = 'arm')), '{}'::text[],
  'an admin withdraws it');
select is((public.solution_workspace((select v from t where k = 'arm')) #> '{listing,submitted}'), 'null'::jsonb,
  'and the waiting version is taken back, so that the listing cannot return by itself');
select throws_ok($$select public.withdraw_solution((select v from t where k = 'arm'))$$, 'P0002', null,
  'once');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('arms-ltd-bench-arm'), '{"state": "withdrawn"}'::jsonb,
  'readers are told the same as before');
reset role;

-- Two solutions with one name; deleting; a closed company
select pg_temp.complete_solution('arm2', 'c');
select pg_temp.act_as('00000000-0000-4000-8000-000000005001', 'aal1');
set local role authenticated;
select lives_ok($$select public.submit_solution((select v from t where k = 'arm2'), (public.solution_workspace((select v from t where k = 'arm2')) #>> '{listing,content_hash}'), true)$$, 'an owner submits another with the same name');
reset role;
select pg_temp.remember('w1', 'arm2', 'submitted');
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select is(public.studio_decide_listing((select v from t where k = 'w1'), (public.studio_listing((select v from t where k = 'w1')) ->> 'content_hash'), true, '{}', ''), 'arms-ltd-bench-arm-2',
  'which gets an address of its own');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is((select array_agg(x order by x) from unnest(public.delete_solution((select v from t where k = 'arm'), 'Bench Arm')) x), array['00000000-0000-4000-8000-000000005051' || '/' || repeat('a', 64) || '.png', '00000000-0000-4000-8000-000000005051' || '/' || repeat('b', 64) || '.png'],
  'deleting a withdrawn solution hands over the files of its draft and its versions');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('arms-ltd-bench-arm'), null::jsonb,
  'and its address is empty');
reset role;
update marketplace.companies set status = 'no_owner' where id = '00000000-0000-4000-8000-000000005051';
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select is(public.marketplace_listings(), '[]'::jsonb,
  'listings of a company without an owner are hidden');
select is(public.marketplace_listing('arms-ltd-bench-arm-2'), '{"state": "withdrawn"}'::jsonb,
  'at their address too');
reset role;
update marketplace.companies set status = 'active' where id = '00000000-0000-4000-8000-000000005051';

-- Our staff are not named to the company, even when one of them joins it
insert into marketplace.company_members (company_id, user_id, role) values ('00000000-0000-4000-8000-000000005051', '00000000-0000-4000-8000-000000005005', 'contributor');
select pg_temp.act_as('00000000-0000-4000-8000-000000005002', 'aal1');
set local role authenticated;
select is((select count(*) from jsonb_array_elements(public.company_workspace('00000000-0000-4000-8000-000000005051') -> 'history') h where h ->> 'event' = 'solution_published' and h ->> 'actor' is null), 4::bigint,
  'the history says that listings were published, and not by whom');
select ok(exists (select 1 from jsonb_array_elements(public.company_workspace('00000000-0000-4000-8000-000000005051') -> 'history') h where h ->> 'event' = 'solution_submitted' and h ->> 'actor' = 'admin@listings.test'),
  'while members are named');
select is((select count(*) from marketplace.audit_events where event in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed')), 0::bigint,
  'and the rows are not theirs to read directly');
reset role;
delete from marketplace.company_members where user_id = '00000000-0000-4000-8000-000000005005';

-- Switched off; erasing an account; the log
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000005004', 'aal1');
set local role authenticated;
select throws_ok($$select public.marketplace_listings()$$, '42501', $m$not_authorised: the marketplace is not open to you$m$,
  'switched off, nobody can browse');
select ok(not util.can_view_listed_media('00000000-0000-4000-8000-000000005051' || '/' || repeat('c', 64) || '.png'),
  'or see an image');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005005', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_listings()$$, '42501', $m$not_authorised: you cannot moderate this$m$,
  'or moderate');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005001', 'aal1');
set local role authenticated;
select throws_ok($$select public.withdraw_solution((select v from t where k = 'arm2'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or use the workspace');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select submitted_by from marketplace.solution_versions where id = (select v from t where k = 'w1')), '00000000-0000-4000-8000-000000005001'::uuid,
  'the version knows who submitted it');
update marketplace.company_members set role = 'owner' where user_id = '00000000-0000-4000-8000-000000005002';
select ok(account.erase_account('00000000-0000-4000-8000-000000005001'),
  'until the account is erased');
select is((select submitted_by from marketplace.solution_versions where id = (select v from t where k = 'w1')), null::uuid,
  'then it does not');
select is((select state from marketplace.solution_versions where id = (select v from t where k = 'w1')), 'published',
  'and the listing stays');
select is((select string_agg(distinct event, ',' order by event) from marketplace.audit_events where solution_id = (select v from t where k = 'arm')), 'changes_requested,solution_deleted,solution_image_removed,solution_published,solution_removed,solution_submitted,solution_withdrawn,submission_cancelled',
  'the log says what happened to the first one');
select is((select count(*) from marketplace.audit_events where company_id = '00000000-0000-4000-8000-000000005051' and event in ('company_checked', 'company_check_removed')), 6::bigint,
  'and each time the company was checked');
select ok(not exists (select 1 from marketplace.audit_events e where to_jsonb(e)::text ~ 'Arm|photo|measured|Companies'),
  'without any of the text');

select * from finish();
rollback;
