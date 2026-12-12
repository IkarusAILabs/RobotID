-- account.submit_dp_complaint: 30-day acknowledgement and one-month response deadlines
-- (#DL164; DUAA s.103 / DPA 2018 s.164A; database_design.md §7.1, §10.1)
-- Learner L ...801
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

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
select pg_temp.mk_user('00000000-0000-4000-8000-000000000801');

-- 1–3: anon (no account needed)
select pg_temp.act_as(null);
set local role anon;
select lives_ok($$select public.submit_dp_complaint('Test complaint marker-anon-008', 'someone@example.test')$$,
  'anon can submit a data-protection complaint');
select throws_ok($$select public.submit_dp_complaint('   ')$$, '22023', null, 'an empty complaint is rejected');
select throws_ok($$select public.submit_dp_complaint('Test complaint', 'not-an-email')$$, '22023', null,
  'an invalid contact email is rejected');
-- 13 (asked here while anon): the log itself is not readable by anon
select throws_ok('select count(*) from account.data_subject_requests', '42501', null,
  'anon cannot read data-subject requests');
reset role;

-- 4–5: a signed-in learner
select pg_temp.act_as('00000000-0000-4000-8000-000000000801');
set local role authenticated;
select lives_ok($$select public.submit_dp_complaint('Test complaint marker-learner-008')$$,
  'a learner can submit a complaint');
select is((select count(*) from account.data_subject_requests), 1::bigint,
  'the learner sees only their own request');
reset role;

-- 6–10: deadlines and linkage
select is((select acknowledge_by - requested_at from account.data_subject_requests
            where details = 'Test complaint marker-anon-008'),
  interval '30 days', 'acknowledgement is due 30 days after receipt');
select is((select due_by from account.data_subject_requests where details = 'Test complaint marker-anon-008'),
  (select requested_at + interval '1 month' from account.data_subject_requests
    where details = 'Test complaint marker-anon-008'),
  'the response is due one month after receipt');
select ok((select user_id is null and kind = 'complaint' and channel = 'web_form' and status = 'received'
                  and contact_email = 'someone@example.test' and reference like 'DP-%'
             from account.data_subject_requests where details = 'Test complaint marker-anon-008'),
  'an anonymous complaint is logged with a reference and no account link');
select is((select user_id from account.data_subject_requests where details = 'Test complaint marker-learner-008'),
  '00000000-0000-4000-8000-000000000801'::uuid, 'a learner''s complaint is linked to their account');
select ok((select acknowledge_by is not null and due_by is not null
             from account.data_subject_requests where details = 'Test complaint marker-learner-008'),
  'a learner''s complaint carries both deadlines');

-- 11–12: structural rules on the log
select throws_ok(
  $$insert into account.data_subject_requests (kind, channel, details) values ('erasure', 'web_form', 'free text')$$,
  '23514', null, 'free text is only stored for complaints');
select throws_ok(
  $$insert into account.data_subject_requests (kind, channel, details) values ('complaint', 'email', 'no deadline')$$,
  '23514', null, 'a complaint always carries an acknowledgement deadline');

select * from finish();
rollback;
