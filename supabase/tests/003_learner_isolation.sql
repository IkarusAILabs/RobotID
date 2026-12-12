-- Learner isolation (I8) and the age-screen gate on sign-up (I11)
-- A = ...301, B = ...302
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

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

create or replace function pg_temp.signup_with_failed_screen()
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '2015-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, raw_user_meta_data)
  values ('00000000-0000-4000-8000-000000000399', 'minor-003@example.test',
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000000301');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000302');

-- 1–3: sign-up trigger created account rows with defaults
select is((select count(*) from account.users
            where id in ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000302')),
  2::bigint, 'auth sign-up created account.users rows');
select is((select count(*) from account.user_profiles
            where user_id in ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000302')),
  2::bigint, 'auth sign-up created user_profiles rows');
select is((select count(*) from account.age_screen_records
            where user_id in ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000302')
              and outcome = 'passed' and claimed_at is not null),
  2::bigint, 'each account is linked to a claimed, passed age screen');

-- 4–6: no account without a passed, unused age screen
select throws_ok(
  $$insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000398', 'noscreen-003@example.test')$$,
  'P0001', null, 'sign-up without an age screen is rejected');
select throws_ok('select pg_temp.signup_with_failed_screen()', 'P0001', null,
  'sign-up with a not_passed age screen is rejected');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data)
     select '00000000-0000-4000-8000-000000000397', 'reuse-003@example.test',
            jsonb_build_object('age_screen_id', u.age_screen_id, 'consents', jsonb_build_object('terms_and_privacy', true))
       from account.users u where u.id = '00000000-0000-4000-8000-000000000301'$$,
  'P0001', null, 'an age screen cannot be claimed twice');

-- 7–9: record_age_screen: same shape for both outcomes; failures counted as aggregates only
select is((select r.outcome::text from account.record_age_screen(date '2012-06-01', 'v1', 't1') r),
  'not_passed', 'an under-18 date of birth gives not_passed');
select is((select r.outcome::text from account.record_age_screen(date '1980-06-01', 'v1', 't1') r),
  'passed', 'an adult date of birth gives passed');
select ok((select c.count >= 1 from ops.child_use_signals c
            where c.signal_kind = 'failed_age_screens'
              and c.signal_on = (now() at time zone 'Europe/London')::date),
  'failed screens increment the daily aggregate');

-- ---------------------------------------------------------------------------
-- as learner A
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000301');
set local role authenticated;

select is((select count(*) from account.users), 1::bigint, 'A sees exactly one account row (own)');
select is((select count(*) from account.users where id = '00000000-0000-4000-8000-000000000302'), 0::bigint,
  'A cannot read B''s account row');
select is((select count(*) from account.user_profiles where user_id = '00000000-0000-4000-8000-000000000302'), 0::bigint,
  'A cannot read B''s settings');
select is((select count(*) from account.age_screen_records where user_id = '00000000-0000-4000-8000-000000000302'), 0::bigint,
  'A cannot read B''s age-screen record');
select is((select count(*) from account.age_screen_records), 1::bigint, 'A sees only own age-screen record');
select is((select count(*) from account.consent_records where user_id = '00000000-0000-4000-8000-000000000302'), 0::bigint,
  'A cannot read B''s consent records');
select is((select count(*) from public.my_settings), 1::bigint, 'my_settings returns A''s row only');
select lives_ok(
  $$update account.user_profiles set analytics_opt_out = true where user_id = '00000000-0000-4000-8000-000000000302'$$,
  'A updating B''s settings is silently filtered by RLS');
select lives_ok(
  $$update account.user_profiles set analytics_opt_out = true where user_id = '00000000-0000-4000-8000-000000000301'$$,
  'A may object to analytics in own settings');
select throws_ok(
  $$update account.user_profiles set user_id = '00000000-0000-4000-8000-000000000302' where user_id = '00000000-0000-4000-8000-000000000301'$$,
  '42501', null, 'A cannot change the owner column of a settings row');
select throws_ok(
  $$insert into account.users (id, age_screen_id, terms_version_accepted, terms_accepted_at)
     values ('00000000-0000-4000-8000-000000000302', gen_random_uuid(), 't', now())$$,
  '42501', null, 'learners cannot insert account rows');
select throws_ok(
  $$insert into account.data_subject_requests (kind, channel) values ('export', 'web_form')$$,
  '42501', null, 'learners cannot insert data-subject requests directly');
select is((select count(*) from editorial.staff_roles), 0::bigint, 'learner sees no staff roles');
select throws_ok('select count(*) from ops.job_runs', '42501', null, 'learner cannot read ops');

reset role;

-- 24–26: effects checked as the owner
select is((select analytics_opt_out from account.user_profiles where user_id = '00000000-0000-4000-8000-000000000302'),
  false, 'B''s settings are unchanged');
select is((select analytics_opt_out from account.user_profiles where user_id = '00000000-0000-4000-8000-000000000301'),
  true, 'A''s own setting changed');
select is((select status::text from account.users where id = '00000000-0000-4000-8000-000000000301'),
  'active', 'A''s status is untouched');

-- 27: and the other direction
select pg_temp.act_as('00000000-0000-4000-8000-000000000302');
set local role authenticated;
select is((select count(*) from account.users where id = '00000000-0000-4000-8000-000000000301'), 0::bigint,
  'B cannot read A''s account row');
reset role;

select * from finish();
rollback;
