-- SEC-11: the age screen and consent changes are limited. Other limits are tested with their
-- features: reports 014, practice 016, export and complaints 017, assessed checks 018, cases 028.
-- Readers: A ...4401, B ...4402
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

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

create or replace function pg_temp.act_as(p_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', 'aal1')::text, true);
end;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000004401');
select pg_temp.mk_user('00000000-0000-4000-8000-000000004402');

-- 1-3: consent changes, per reader, through both functions
select pg_temp.act_as('00000000-0000-4000-8000-000000004401');
set local role authenticated;
select lives_ok($$select public.record_consent('analytics', g % 2 = 0) from generate_series(1, 60) g$$,
  'sixty changes in an hour are recorded');
select throws_ok($$select public.record_consent('analytics', true)$$, '53400', null, 'the next one is refused');
select throws_ok($$select public.set_analytics_opt_out(true)$$, '53400', null, 'also through the opt-out function');
reset role;

-- 4-5: another reader is not affected, and the history holds what was accepted
select pg_temp.act_as('00000000-0000-4000-8000-000000004402');
set local role authenticated;
select lives_ok($$select public.set_analytics_opt_out(true)$$, 'another reader can still change theirs');
reset role;
select is((select count(*) from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000004401' and source = 'settings'), 60::bigint,
  'refused changes leave no record');

-- 6-9: age screens, for the whole site
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into account.age_screen_records (outcome, screen_version, terms_version, screened_at)
select 'not_passed', 'test-screen-v1', 'test-terms-v1', now() - interval '2 hours' from generate_series(1, 1000);
set local role anon;
select is((select outcome from public.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1')),
  'passed', 'screens from earlier hours do not count');
reset role;
insert into account.age_screen_records (outcome, screen_version, terms_version)
select 'not_passed', 'test-screen-v1', 'test-terms-v1' from generate_series(1, 1000);
create temp table n on commit drop as select count(*) as c from account.age_screen_records;
set local role anon;
select throws_ok($$select * from public.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1')$$,
  '53400', 'rate_limited: too many age screens in the last hour', 'over the limit it is refused, without repeating the date');
select throws_ok($$select * from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null)$$,
  '42501', null, 'visitors cannot go round the limit');
reset role;
select is((select count(*) from account.age_screen_records), (select c from n), 'and nothing is recorded');

select * from finish();
rollback;
