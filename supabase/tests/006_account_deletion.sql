-- Self-service deletion: 14-day grace window capped within one month, cancel by signing in,
-- daily purge erases only due rows (#DL123, #DL165; database_design.md §10.1, §10.6)
-- L1 ...601 (pending, not due), L2 ...602 (pending, made due), L3 ...603 (active), STAFF ...604
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- Test helpers (session-temporary; run as the migration/test role, never under `set role`).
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

create or replace function pg_temp.mk_staff(p_id uuid, p_role text, p_caps text[] default '{}')
returns void
language plpgsql
as $$
begin
  perform pg_temp.mk_user(p_id);
  insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
  values (p_id, p_role::editorial.staff_role, p_caps::editorial.staff_capability[], p_id);
end;
$$;

-- Sets the JWT claims for the rest of the transaction (null = anon). Call before `set local role`.
-- Sessions are MFA-verified (aal = aal2) so staff privileges apply (AUTH-07); aal1 is tested in 010.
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
select pg_temp.mk_user('00000000-0000-4000-8000-000000000601');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000602');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000603');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000604', 'senior_editor');

-- 1–2: request deletion
select pg_temp.act_as('00000000-0000-4000-8000-000000000601');
set local role authenticated;
select throws_ok($$select public.delete_my_account('yes')$$, '22023', null,
  'deletion needs the confirmation text DELETE');
select lives_ok($$select public.delete_my_account('DELETE')$$, 'a learner can request deletion');
reset role;

-- 3–6: pending state and deadlines
select is((select status::text from account.users where id = '00000000-0000-4000-8000-000000000601'),
  'pending_deletion', 'the account is pending_deletion');
select ok((select deletion_scheduled_for <= deletion_requested_at + interval '1 month'
                  and deletion_scheduled_for > now()
             from account.users where id = '00000000-0000-4000-8000-000000000601'),
  'erasure is scheduled in the future and within one month of the request');
select is((select deletion_scheduled_for - deletion_requested_at
             from account.users where id = '00000000-0000-4000-8000-000000000601'),
  interval '14 days', 'the grace window is 14 days');
select is((select count(*)
             from account.data_subject_requests d
             join account.users u on u.id = d.user_id
            where d.user_id = '00000000-0000-4000-8000-000000000601'
              and d.kind = 'erasure' and d.channel = 'self_service'
              and d.due_by = u.deletion_scheduled_for),
  1::bigint, 'an erasure request is logged with due_by = scheduled erasure');

-- 7–9: signing in cancels
select pg_temp.act_as('00000000-0000-4000-8000-000000000601');
set local role authenticated;
select is((select public.cancel_pending_deletion()), true, 'cancel_pending_deletion cancels the request');
reset role;
select ok((select status = 'active' and deletion_requested_at is null and deletion_scheduled_for is null
             from account.users where id = '00000000-0000-4000-8000-000000000601'),
  'the account is active again with both deletion columns cleared');
select pg_temp.act_as('00000000-0000-4000-8000-000000000601');
set local role authenticated;
select is((select public.cancel_pending_deletion()), false, 'cancelling when nothing is pending returns false');

-- 10–11: L1 and L2 both request deletion
select lives_ok($$select public.delete_my_account('DELETE')$$, 'L1 requests deletion again');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000000602');
set local role authenticated;
select lives_ok($$select public.delete_my_account('DELETE')$$, 'L2 requests deletion');
reset role;

-- Make L2's window end (as if 15 days had passed); remember what should disappear.
select set_config('request.jwt.claims', '', true);
update account.users
   set deletion_requested_at = now() - interval '15 days',
       deletion_scheduled_for = now() - interval '1 day'
 where id = '00000000-0000-4000-8000-000000000602';
create temp table t_l2 as
  select u.age_screen_id,
         (select d.id from account.data_subject_requests d
           where d.user_id = u.id and d.kind = 'erasure' and d.completed_at is null) as dsr_id
    from account.users u where u.id = '00000000-0000-4000-8000-000000000602';

-- 12–18: the purge erases only due rows
select is(ops.purge_pending_deletions(), 1, 'purge erases exactly the one due account');
select is((select count(*) from account.users where id = '00000000-0000-4000-8000-000000000602'), 0::bigint,
  'L2 (due) is erased');
select is((select count(*) from account.users
            where id in ('00000000-0000-4000-8000-000000000601', '00000000-0000-4000-8000-000000000603')),
  2::bigint, 'L1 (not yet due) and L3 (active) survive');
select is((select status::text from account.users where id = '00000000-0000-4000-8000-000000000601'),
  'pending_deletion', 'L1 is still pending');
select is((select count(*) from account.age_screen_records where id in (select age_screen_id from t_l2)), 0::bigint,
  'L2''s age-screen record is erased with the account');
select is((select count(*) from account.data_subject_requests
            where id in (select dsr_id from t_l2)
              and user_id is null and completed_at is not null and status = 'closed'),
  1::bigint, 'L2''s erasure request is closed and no longer linked to a person');
select is((select count(*) from ops.job_runs
            where job_name = 'purge_pending_deletions' and status = 'succeeded' and rows_affected = 1),
  1::bigint, 'the purge run is logged in ops.job_runs');

-- 19–20: the one-month bound is structural
select throws_ok(
  $$update editorial.policy_parameters set value_json = '40'::jsonb where key = 'account_deletion_grace_days'$$,
  '23514', null, 'the grace-days parameter cannot exceed the one-month bound');
select throws_ok(
  $$update account.users set deletion_scheduled_for = deletion_requested_at + interval '40 days'
     where id = '00000000-0000-4000-8000-000000000601'$$,
  '23514', null, 'a scheduled erasure cannot be set beyond one month');

-- 21: staff are offboarded by admins, not by self-service deletion
select pg_temp.act_as('00000000-0000-4000-8000-000000000604');
set local role authenticated;
select throws_ok($$select public.delete_my_account('DELETE')$$, '42501', null,
  'staff cannot self-delete');
reset role;

-- 22: anon cannot call it at all
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.delete_my_account('DELETE')$$, '42501', null,
  'anon cannot call delete_my_account');
reset role;

select * from finish();
rollback;
