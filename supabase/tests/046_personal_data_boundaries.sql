-- Personal data: what the permanent change log may hold, and who can reach readers' tables.
-- The catalogue checks cover every table, so a new one fails here until someone decides about it.
-- Readers: A ...4601, B ...4602. Staff: editor ...4603, admin ...4604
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

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000004601');
select pg_temp.mk_user('00000000-0000-4000-8000-000000004602');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004603', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004604', 'admin');

-- ---------------------------------------------------------------------------
-- 1-12: error reports and the permanent change log
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000004601');
set local role authenticated;
select lives_ok($$select public.report_error('Zebra marmalade: my name is in this text.', null, '/zebra-page')$$,
  'a signed-in reader reports an error');
reset role;
create temp table report on commit drop as
  select r.id from editorial.error_reports r where r.body like 'Zebra marmalade%';
create temp view report_log as
  select c.* from editorial.change_events c
   where c.table_name = 'error_reports' and c.row_id = (select id from report);

select is((select count(*) from report_log), 1::bigint, 'the log records that a report arrived');
select is((select operation || '/' || actor_role from report_log where actor_id is null), 'insert/reporter',
  'without saying who sent it');
select ok((select to_jsonb(l)::text !~* 'zebra' from report_log l), 'the report''s text and page are not in the log');
select ok((select to_jsonb(l)::text !~ '000000004601' from report_log l), 'nor is the reader''s account ID');

select pg_temp.act_as('00000000-0000-4000-8000-000000004603');
set local role authenticated;
select lives_ok($$select public.studio_set_error_report_status((select r.id from editorial.error_reports r
    where r.body like 'Zebra marmalade%'), 'actioned', 'Pangolin: thanked the reader by name.')$$,
  'an editor closes the report');
reset role;
select is((select actor_id from report_log where operation = 'status_change'
              and old_values_json ->> 'status' = 'new' and new_values_json ->> 'status' = 'actioned'),
  '00000000-0000-4000-8000-000000004603'::uuid, 'the log shows the change of status and the editor');
select ok((select 'handled_note' = any (changed_columns) and to_jsonb(l)::text !~* 'pangolin|zebra|000000004601'
             from report_log l where operation = 'status_change'),
  'it says a note was written, without its words, the report''s text or the reader');

select set_config('request.jwt.claims', '', true);
select is(account.erase_account('00000000-0000-4000-8000-000000004601'), true, 'the reader''s account is erased');
select is((select count(*) from editorial.error_reports r
            where r.id = (select id from report) and r.reporter_user_id is null and r.created_by is null),
  1::bigint, 'the report stays, with no link to an account');
select is((select count(*) from report_log), 2::bigint, 'unlinking the report writes nothing to the log');
select is((select count(*) from editorial.change_events c where to_jsonb(c)::text ~ '00000000-0000-4000-8000-000000004601'),
  0::bigint, 'the erased account appears nowhere in the log');

-- 13: whole rows are copied into the log only for these tables. Before adding one, check that it
-- cannot hold a reader's personal data: the log cannot be edited and outlives accounts.
select is(
  (select array_agg(t.tgrelid::regclass::text order by t.tgrelid::regclass::text collate "C")
     from pg_catalog.pg_trigger t
    where t.tgfoid = 'util.record_change_event()'::regprocedure and not t.tgisinternal),
  array['content.asset_licences', 'content.assets_2d', 'content.assets_3d', 'content.claims',
        'content.concept_assets', 'content.concept_elements', 'content.concept_evidence_flags',
        'content.concept_panels', 'content.concept_perspectives', 'content.content_policy_flags',
        'content.entities', 'content.futures_mitigations', 'content.speculative_concepts',
        'editorial.corrections', 'editorial.staff_roles'],
  'only editorial tables copy whole rows into the permanent log');

-- ---------------------------------------------------------------------------
-- 14-20: who can reach readers' tables (every table in account and learning)
-- ---------------------------------------------------------------------------
create temp view personal_tables as
  select c.oid, n.nspname || '.' || c.relname as name
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where c.relkind in ('r', 'p')
     and (n.nspname in ('account', 'learning')
          or n.nspname || '.' || c.relname in ('editorial.error_reports', 'editorial.change_events',
                                               'ops.auth_user_deletions'));

select is((select array_agg(p.name order by p.name collate "C") from personal_tables p
            where has_any_column_privilege('anon', p.oid, 'select, insert, update, references')
               or has_table_privilege('anon', p.oid, 'delete, truncate, trigger')),
  null::text[], 'a signed-out visitor has no right on any of them');
select is((select array_agg(p.name order by p.name collate "C") from personal_tables p
            where has_any_column_privilege('authenticated', p.oid, 'insert')
               or has_table_privilege('authenticated', p.oid, 'delete, truncate')),
  null::text[], 'a signed-in session cannot add or delete rows in any of them directly');
select is((select array_agg(p.name order by p.name collate "C") from personal_tables p
            where has_any_column_privilege('authenticated', p.oid, 'update')),
  array['account.data_subject_requests', 'account.user_profiles', 'account.users'],
  'and can change rows directly in three only: answers, results and progress are not among them');
select is((select array_agg(p.name order by p.name collate "C") from personal_tables p
            where not has_any_column_privilege('authenticated', p.oid, 'select')),
  array['account.registration_invites', 'learning.case_reflections', 'ops.auth_user_deletions'],
  'reflections, invited addresses and the deletion queue cannot be read directly by anyone signed in');
select is((select array_agg(distinct p.schemaname || '.' || p.tablename || ':' || p.policyname)
             from pg_catalog.pg_policies p
            where p.schemaname in ('account', 'learning')
              and p.roles && array['public', 'anon', 'authenticated']::name[]
              and coalesce(p.qual, '') !~ '^\(\(?(user_id|id) = \( ?SELECT auth\.uid\(\)'
              and coalesce(p.qual, '') !~ 'has_staff_role\(''admin'''),
  null::text[], 'every rule on them admits the owner''s own rows or an admin, nothing wider');
select is((select array_agg(distinct (p.tablename || ':' || lower(p.cmd)) collate "C")
             from pg_catalog.pg_policies p
            where p.schemaname in ('account', 'learning') and p.qual ~ 'has_staff_role'),
  array['age_screen_records:select', 'data_subject_requests:select', 'data_subject_requests:update',
        'user_profiles:select', 'users:select', 'users:update'],
  'admins reach account records only: no staff rule exists for answers, results or progress');
select is((select array_agg(c.conrelid::regclass::text order by c.conrelid::regclass::text collate "C")
             from pg_catalog.pg_constraint c
             join pg_catalog.pg_namespace n on n.oid = c.connamespace
             join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
            where c.contype = 'f' and c.confrelid = 'account.users'::regclass
              and n.nspname in ('account', 'learning') and a.attname = 'user_id' and c.confdeltype <> 'c'),
  array['account.age_screen_records', 'account.data_subject_requests'],
  'deleting an account deletes the rest; these two are unlinked (erase_account removes the age-screen record)');

-- ---------------------------------------------------------------------------
-- 21-24: the same, tried
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000004602');
set local role authenticated;
select public.submit_dp_complaint('Quokka: a private complaint.', 'quokka@example.test');
select is((select count(*) from account.data_subject_requests), 1::bigint, 'a reader sees their own complaint');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004603');
set local role authenticated;
select is((select count(*) from account.data_subject_requests), 0::bigint, 'an editor sees no complaint');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004604');
set local role authenticated;
select throws_ok($$select count(*) from learning.case_reflections$$, '42501', null, 'an admin cannot read reflections');
reset role;
select is((select count(*) from editorial.change_events c where to_jsonb(c)::text ~* 'quokka'), 0::bigint,
  'a complaint''s text and address are not in the log');

select * from finish();
rollback;
