-- Sign-up consents and the anonymous path (AUTH-01, AUTH-03; database_design.md §7.1, §10.1; #DL163)
-- L1 ...901 (email, reminders on, analytics objected), L2 ...902 (email, terms only),
-- AN ...903 (anonymous, later converted), NOACC ...9ff (JWT subject without an account)
begin;
create extension if not exists pgtap with schema extensions;

select plan(43);

-- Test helpers (session-temporary; run as the migration/test role, never under `set role`).
create or replace function pg_temp.screen()
returns uuid
language sql
as $$
  select r.age_screen_id
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
$$;

-- Simulates GoTrue's insert for signInWithOtp / signInAnonymously.
create or replace function pg_temp.sign_up(p_id uuid, p_email text, p_anonymous boolean, p_meta jsonb)
returns void
language plpgsql
as $$
begin
  insert into auth.users (id, email, is_anonymous, raw_user_meta_data)
  values (p_id, p_email, p_anonymous, p_meta);
end;
$$;

-- Email sign-up with a fresh passed screen and the given consents object.
create or replace function pg_temp.sign_up_email(p_id uuid, p_consents jsonb)
returns void
language plpgsql
as $$
declare
  v_meta jsonb := jsonb_build_object('age_screen_id', pg_temp.screen());
begin
  if p_consents is not null then
    v_meta := v_meta || jsonb_build_object('consents', p_consents);
  end if;
  perform pg_temp.sign_up(p_id, replace(p_id::text, '-', '') || '@example.test', false, v_meta);
end;
$$;

-- aal1: a learner session signed in with an email code only.
create or replace function pg_temp.act_as(p_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', 'aal1')::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);

-- ---------------------------------------------------------------------------
-- Email sign-up: terms_and_privacy required (1–9)
-- ---------------------------------------------------------------------------
select lives_ok(
  $$select pg_temp.sign_up_email('00000000-0000-4000-8000-000000000901',
      '{"terms_and_privacy": true, "retrieval_reminders": true, "analytics": false}')$$,
  'email sign-up with terms_and_privacy = true succeeds');
select is((select count(*) from account.users where id = '00000000-0000-4000-8000-000000000901'
              and not is_anonymous_session),
  1::bigint, 'the account row exists and is not anonymous');
select is((select count(*) from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000901'
              and consent_kind in ('terms_18_plus', 'privacy_notice')
              and granted and source = 'sign_up' and version = 'test-terms-v1'),
  2::bigint, 'terms_18_plus and privacy_notice are recorded with the screen''s terms version');
select ok((select granted from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000901' and consent_kind = 'retrieval_reminders'),
  'the reminders opt-in is recorded');
select ok((select retrieval_reminders_opt_in from account.user_profiles
            where user_id = '00000000-0000-4000-8000-000000000901'),
  'user_profiles.retrieval_reminders_opt_in follows the sign-up choice');
select is((select granted from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000901' and consent_kind = 'analytics'),
  false, 'an analytics objection at sign-up is recorded as granted = false (#DL163)');
select ok((select analytics_opt_out from account.user_profiles
            where user_id = '00000000-0000-4000-8000-000000000901'),
  'user_profiles.analytics_opt_out is set by the objection');
select is((select count(*) from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000901' and consent_kind = 'learning_gain_study'),
  0::bigint, 'an omitted optional consent is not recorded');

select lives_ok(
  $$select pg_temp.sign_up_email('00000000-0000-4000-8000-000000000902', '{"terms_and_privacy": true}')$$,
  'email sign-up with only terms_and_privacy succeeds');

-- 10–11: analytics is opt-out: no objection by default
select is((select analytics_opt_out from account.user_profiles
            where user_id = '00000000-0000-4000-8000-000000000902'),
  false, 'analytics_opt_out defaults to false when analytics is omitted');
select is((select count(*) from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000902'
              and consent_kind in ('analytics', 'retrieval_reminders')),
  0::bigint, 'no analytics or reminders row when omitted');

-- 12–17: refusals
create temp table t_screen as select pg_temp.screen() as id;
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000911', 'noconsent-009@example.test', false,
      jsonb_build_object('age_screen_id', (select id from t_screen)))$$,
  '%consent_required%', 'email sign-up without consents is refused');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000912', 'noterms-009@example.test', false,
      jsonb_build_object('age_screen_id', (select id from t_screen),
                         'consents', '{"terms_and_privacy": false}'::jsonb))$$,
  '%consent_required%', 'email sign-up with terms_and_privacy = false is refused');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000913', 'noterms2-009@example.test', false,
      jsonb_build_object('age_screen_id', (select id from t_screen),
                         'consents', '{"analytics": true}'::jsonb))$$,
  '%consent_required%', 'email sign-up whose consents omit terms_and_privacy is refused');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000914', 'unknown-009@example.test', false,
      jsonb_build_object('age_screen_id', (select id from t_screen),
                         'consents', '{"terms_and_privacy": true, "marketing": true}'::jsonb))$$,
  '%consents_invalid%', 'an unknown consent key is refused');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000915', 'notbool-009@example.test', false,
      jsonb_build_object('age_screen_id', (select id from t_screen),
                         'consents', '{"terms_and_privacy": "yes"}'::jsonb))$$,
  '%consents_invalid%', 'a non-boolean consent value is refused');
select ok((select a.user_id is null and a.claimed_at is null
             from account.age_screen_records a where a.id = (select id from t_screen)),
  'refused sign-ups leave the age screen unclaimed and create no account');

-- ---------------------------------------------------------------------------
-- Anonymous sign-in (signInAnonymously with data.age_screen_id) (18–24)
-- ---------------------------------------------------------------------------
select lives_ok(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000903', null, true,
      jsonb_build_object('age_screen_id', pg_temp.screen()))$$,
  'anonymous sign-in with a passed age screen and no consents succeeds');
select ok((select is_anonymous_session from account.users where id = '00000000-0000-4000-8000-000000000903'),
  'the account is marked as an anonymous session');
select is((select array_agg(consent_kind order by consent_kind) from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000903'),
  array['terms_18_plus'], 'the anonymous account records the 18+ terms of its age screen only');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000916', null, true, '{}'::jsonb)$$,
  '%age_screen_required%', 'anonymous sign-in without an age screen is refused');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000917', null, true,
      jsonb_build_object('age_screen_id', pg_temp.screen(),
                         'consents', '{"terms_and_privacy": false}'::jsonb))$$,
  '%consent_required%', 'anonymous sign-in that declines the terms is refused');

-- Linking an email (GoTrue flips is_anonymous) keeps account.users in step.
update auth.users set is_anonymous = false, email = 'converted-009@example.test'
 where id = '00000000-0000-4000-8000-000000000903';
select is((select is_anonymous_session from account.users where id = '00000000-0000-4000-8000-000000000903'),
  false, 'converting to a permanent account clears is_anonymous_session');

select pg_temp.act_as('00000000-0000-4000-8000-000000000903');
set local role authenticated;
select lives_ok($$select public.record_consent('terms_and_privacy', true)$$,
  'the converted user records terms and privacy consent');
reset role;

-- ---------------------------------------------------------------------------
-- record_consent / set_analytics_opt_out: own row only (25–36)
-- ---------------------------------------------------------------------------
select is((select count(*) from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000903'
              and consent_kind = 'privacy_notice' and source = 'settings'),
  1::bigint, 'the converted user''s privacy_notice row is recorded from settings');

select pg_temp.act_as('00000000-0000-4000-8000-000000000901');
set local role authenticated;
select isnt(public.record_consent('learning_gain_study', true), null,
  'a learner records a consent and gets the row id');
select is(public.set_analytics_opt_out(false), false, 'a learner withdraws the analytics objection');
select throws_ok($$select public.record_consent('terms_and_privacy', false)$$, '22023', null,
  'the terms cannot be withdrawn through record_consent');
select throws_ok($$select public.record_consent('marketing', true)$$, '22023', null,
  'unknown consent keys are rejected');
select throws_ok(
  $$insert into account.consent_records (user_id, consent_kind, version, granted, source)
     values ('00000000-0000-4000-8000-000000000902', 'analytics', 'x', false, 'settings')$$,
  '42501', null, 'learners cannot write consent rows directly');
select is((select count(*) from account.consent_records
            where user_id <> '00000000-0000-4000-8000-000000000901'),
  0::bigint, 'a learner reads only own consent rows');
reset role;

select ok((select analytics_opt_out = false and retrieval_reminders_opt_in
             from account.user_profiles where user_id = '00000000-0000-4000-8000-000000000901'),
  'the learner''s own profile now has analytics enabled');
select is((select granted from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000901' and consent_kind = 'analytics'
              and source = 'settings'),
  true, 'a new analytics row from settings withdraws the objection (append-only history)');
select is((select count(*) from account.consent_records
            where user_id = '00000000-0000-4000-8000-000000000902' and source = 'settings'),
  0::bigint, 'another learner''s consent rows are untouched');

-- No account, no anon
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-0000000009ff","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;
select throws_ok($$select public.set_analytics_opt_out(true)$$, 'P0002', null,
  'a session without an account row cannot record consents');
reset role;

select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.record_consent('analytics', false)$$, '42501', null,
  'anon cannot call record_consent');
reset role;

-- ---------------------------------------------------------------------------
-- The age screen itself (37–43): the 18th birthday, impossible dates, and ids that do not open an account
-- ---------------------------------------------------------------------------
set local role anon;
select is((select outcome from public.record_age_screen(
             ((now() at time zone 'Europe/London')::date - interval '18 years')::date, 'v1', 't1')),
  'passed', 'eighteen today passes');
select is((select outcome from public.record_age_screen(
             ((now() at time zone 'Europe/London')::date - interval '18 years')::date + 1, 'v1', 't1')),
  'not_passed', 'eighteen tomorrow does not');
select is((select array_agg(distinct r.outcome)
             from unnest(array[null, date '2999-01-01', date '1850-01-01']) d,
                  lateral public.record_age_screen(d, 'v1', 't1') r),
  array['not_passed'], 'no date, a future date and an impossible age never pass');
reset role;

insert into account.age_screen_records (id, outcome, screen_version, terms_version, screened_at) values
  ('00000000-0000-4000-8000-000000000990', 'passed', 'v1', 't1', now() - interval '31 minutes'),
  ('00000000-0000-4000-8000-000000000991', 'passed', 'v1', 't1', now() - interval '29 minutes');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000921', 'late-009@example.test', false,
      '{"age_screen_id": "00000000-0000-4000-8000-000000000990", "consents": {"terms_and_privacy": true}}')$$,
  '%age_screen_invalid%', 'a screen passed more than 30 minutes ago is refused');
select lives_ok(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000922', 'intime-009@example.test', false,
      '{"age_screen_id": "00000000-0000-4000-8000-000000000991", "consents": {"terms_and_privacy": true}}')$$,
  'one passed within 30 minutes is accepted');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000923', 'unknown-id-009@example.test', false,
      '{"age_screen_id": "00000000-0000-4000-8000-0000000009ff", "consents": {"terms_and_privacy": true}}')$$,
  '%age_screen_invalid%', 'an id that was never issued is refused');
select throws_like(
  $$select pg_temp.sign_up('00000000-0000-4000-8000-000000000924', 'bad-id-009@example.test', false,
      '{"age_screen_id": "not-an-id", "consents": {"terms_and_privacy": true}}')$$,
  '%age_screen_required%', 'a malformed id counts as none');

select * from finish();
rollback;
