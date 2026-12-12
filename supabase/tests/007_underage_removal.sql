-- ops.remove_underage_account: immediate erasure, no grace window, no identifiers kept
-- (#DL165; U18 B6; database_design.md §10.1, §7.14)
-- SEN ...701 senior_editor, ED ...702 editor, U1 ...703 (removed), U2 ...704 (untouched)
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000701', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000702', 'editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000703');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000704');
create temp table t_u1 as
  select age_screen_id from account.users where id = '00000000-0000-4000-8000-000000000703';

-- 1–3: who may remove
select pg_temp.act_as('00000000-0000-4000-8000-000000000704');
set local role authenticated;
select throws_ok($$select public.remove_underage_account('00000000-0000-4000-8000-000000000703', 'self_disclosed_under_18')$$,
  '42501', null, 'a learner cannot remove accounts');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000702');
set local role authenticated;
select throws_ok($$select public.remove_underage_account('00000000-0000-4000-8000-000000000703', 'self_disclosed_under_18')$$,
  '42501', null, 'an editor (not senior) cannot remove accounts');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000701');
set local role authenticated;
select throws_ok($$select public.remove_underage_account('00000000-0000-4000-8000-000000000703', 'Bad Reason!')$$,
  '22023', null, 'the reason must be a reason code');

-- 4: immediate removal
select lives_ok($$select public.remove_underage_account('00000000-0000-4000-8000-000000000703', 'self_disclosed_under_18')$$,
  'a senior editor removes an underage account');

-- 11 (asked here while still acting as the senior editor): staff accounts are not removed this way
select throws_ok($$select public.remove_underage_account('00000000-0000-4000-8000-000000000702', 'self_disclosed_under_18')$$,
  '42501', null, 'staff accounts are offboarded by admins, not by this function');
reset role;

-- 5–10: effects, in the same transaction (no pending_deletion stage)
select is((select count(*) from account.users where id = '00000000-0000-4000-8000-000000000703'), 0::bigint,
  'the underage account is erased immediately');
select is((select count(*) from account.age_screen_records where id in (select age_screen_id from t_u1)), 0::bigint,
  'its age-screen record is erased too');
select is((select count(*) from ops.underage_account_removals
            where reason_code = 'self_disclosed_under_18'
              and decided_by = '00000000-0000-4000-8000-000000000701'
              and removed_on = current_date),
  1::bigint, 'the removal is logged');
select hasnt_column('ops', 'underage_account_removals', 'user_id', 'the removal log keeps no user identifier');
select ok((select c.count >= 1 from ops.child_use_signals c
            where c.signal_kind = 'account_removed_underage' and c.signal_on = current_date),
  'the removal is counted in the child-use signals aggregate');
select is((select status::text from account.users where id = '00000000-0000-4000-8000-000000000704'),
  'active', 'other learners are untouched');

select * from finish();
rollback;
