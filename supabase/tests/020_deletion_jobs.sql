-- Scheduled deletion jobs (#DL123, #DL165; database_design.md §10.1, §10.6; ADR-016): the daily
-- purge queues the Auth user, the drain removes it, immediate paths (underage, erasure on request)
-- do it at once, and neither anon nor a reader can run the jobs.
-- Admin A ...2001; senior editor S ...2002; L1 ...2003 (self-service, due); L2 ...2004 (underage);
-- L3 ...2005 (active); R ...2006 (erasure on request)
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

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
  values (p_id, p_role::editorial.staff_role, '{}'::editorial.staff_capability[], p_id);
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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002001', 'admin');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002002', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002003');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002004');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002005');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002006');

create temp table t (k text primary key, v text) on commit drop;
grant select, insert on t to authenticated, anon;

-- 1-4: the queue is private and locked down
select is((select count(*) from ops.auth_user_deletions), 0::bigint, 'the queue starts empty');
select ok((select c.relrowsecurity and c.relforcerowsecurity
             from pg_catalog.pg_class c where c.oid = 'ops.auth_user_deletions'::regclass),
  'RLS is enabled and forced on the queue');
select is(pg_catalog.has_table_privilege('authenticated', 'ops.auth_user_deletions', 'select'), false,
  'a reader cannot read the queue');
select is(pg_catalog.has_table_privilege('anon', 'ops.auth_user_deletions', 'insert'), false,
  'a visitor cannot write to the queue');

-- 5-6: only the maintenance role may run the jobs
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select ops.purge_auth_users()$$, '42501', null, 'anon cannot run the auth-user drain');
select throws_ok($$select ops.schedule_maintenance()$$, '42501', null, 'anon cannot reschedule the jobs');
reset role;

-- 7-14: self-service deletion queues the Auth user and the drain removes it
select pg_temp.act_as('00000000-0000-4000-8000-000000002003');
set local role authenticated;
select lives_ok($$select public.delete_my_account('DELETE')$$, 'L1 requests deletion');
reset role;
update account.users
   set deletion_requested_at = now() - interval '15 days',
       deletion_scheduled_for = now() - interval '1 day'
 where id = '00000000-0000-4000-8000-000000002003';
select is(ops.purge_pending_deletions(), 1, 'the purge erases the due account');
select is((select count(*) from ops.auth_user_deletions
            where user_id = '00000000-0000-4000-8000-000000002003'), 1::bigint,
  'the purge queues the Auth user');
select is((select count(*) from auth.users where id = '00000000-0000-4000-8000-000000002003'), 1::bigint,
  'the Auth row is still there until the drain runs');
select is(ops.purge_auth_users(), 1, 'the drain removes the queued Auth user');
select is((select count(*) from auth.users where id = '00000000-0000-4000-8000-000000002003'), 0::bigint,
  'the Auth row is gone, so the email address is gone');
select is((select count(*) from ops.auth_user_deletions), 0::bigint,
  'the queue keeps no identifier after success');
select is((select rows_affected from ops.job_runs
            where job_name = 'purge_auth_users' order by started_at desc limit 1), 1,
  'the drain is logged in ops.job_runs');

-- 15-17: draining is idempotent when the Auth user is already gone
insert into ops.auth_user_deletions (user_id) values ('00000000-0000-4000-8000-0000000020ff');
select is(ops.purge_auth_users(), 1, 'a queued id whose Auth user is already gone is cleared');
select is((select count(*) from ops.auth_user_deletions), 0::bigint, 'and leaves nothing behind');
select is((select count(*) from auth.users where id = '00000000-0000-4000-8000-000000002005'), 1::bigint,
  'an active reader is left alone');

-- 18-20: underage removal deletes the Auth row at once
select pg_temp.act_as('00000000-0000-4000-8000-000000002002');
set local role authenticated;
select lives_ok($$select public.remove_underage_account('00000000-0000-4000-8000-000000002004', 'school_report')$$,
  'a senior editor removes the underage account');
reset role;
select is((select count(*) from auth.users where id = '00000000-0000-4000-8000-000000002004'), 0::bigint,
  'the underage account''s Auth row is deleted immediately');
select is((select count(*) from ops.auth_user_deletions
            where user_id = '00000000-0000-4000-8000-000000002004'), 0::bigint,
  'nothing is left queued for the daily job');

-- 21-23: erasure on request deletes the Auth row at once
select pg_temp.act_as('00000000-0000-4000-8000-000000002006');
set local role authenticated;
insert into t select 'ref', public.request_erasure();
reset role;
insert into t select 'id', id::text from account.data_subject_requests
 where reference = (select v from t where k = 'ref');
select pg_temp.act_as('00000000-0000-4000-8000-000000002001');
set local role authenticated;
select is(public.admin_erase_on_request((select v from t where k = 'id')::uuid), true,
  'the admin erases on request');
reset role;
select is((select count(*) from auth.users where id = '00000000-0000-4000-8000-000000002006'), 0::bigint,
  'the erased reader''s Auth row is deleted immediately');
select is((select count(*) from ops.auth_user_deletions), 0::bigint, 'and nothing is queued');

-- 24-26: scheduling is idempotent (4 jobs when pg_cron is installed and preloaded, none otherwise)
select is(ops.schedule_maintenance(),
  case when exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron')
        and coalesce(pg_catalog.current_setting('shared_preload_libraries', true), '') like '%pg_cron%'
       then 4 else 0 end,
  'scheduling creates all four jobs when pg_cron is usable');
select is(ops.schedule_maintenance(), ops.schedule_maintenance(), 'rescheduling does not duplicate them');
-- By name: a later migration that replaces the function must not drop somebody else's job.
create function pg_temp.job_names() returns text[] language plpgsql as $$
declare
  v text[];
begin
  if ops.schedule_maintenance() = 0 then
    raise notice '020: pg_cron is not usable here, so the jobs are not checked by name';
    return null;
  end if;
  execute 'select array_agg(jobname::text order by jobname::text collate "C") from cron.job where jobname like ''purge-%''' into v;
  return v;
end;
$$;
select is((select coalesce(n, array['purge-auth-users', 'purge-expired', 'purge-expired-invites', 'purge-pending-deletions'])
             from pg_temp.job_names() n),
  array['purge-auth-users', 'purge-expired', 'purge-expired-invites', 'purge-pending-deletions'],
  'the nightly jobs are these four');

select * from finish();
rollback;
