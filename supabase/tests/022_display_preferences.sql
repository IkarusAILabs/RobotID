-- PRF-03: display, motion and content-note preferences. Defaults are off; a reader changes only their own row;
-- visitors cannot call it; bad values are refused. Readers: A ...2201, B ...2202.
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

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
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', 'aal1')::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000002201');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002202');

-- 1: defaults are off
select results_eq(
  $$select reduced_motion, prefer_2d, text_size from account.user_profiles
     where user_id = '00000000-0000-4000-8000-000000002201'$$,
  $$values (false, false, 'default'::text)$$,
  'new readers start with motion on, 3D allowed and default text size');

-- 2: visitors cannot call it
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select * from public.set_my_preferences(true, true, 'large')$$, '42501', null,
  'visitors cannot set preferences');
reset role;

-- 3-7: a reader sets their own preferences
select pg_temp.act_as('00000000-0000-4000-8000-000000002201');
set local role authenticated;
select results_eq($$select * from public.set_my_preferences(true, true, 'x_large')$$,
  $$values (true, true, 'x_large'::text, true)$$, 'the stored values are returned; content notes start on');
select results_eq($$select reduced_motion, prefer_2d, text_size from public.my_settings$$,
  $$values (true, true, 'x_large'::text)$$, 'my_settings shows the new values');
select throws_ok($$select * from public.set_my_preferences(true, true, 'huge')$$, '22023', null,
  'an unknown text size is refused');
select throws_ok($$select * from public.set_my_preferences(null, true, 'large')$$, '22023', null,
  'a missing preference is refused');
select pass('readers write preferences only through public.set_my_preferences');
reset role;

-- 8-10: content notes; leaving the choice out keeps it (a page opened before the setting existed)
select pg_temp.act_as('00000000-0000-4000-8000-000000002201');
set local role authenticated;
select is((select show_content_notes from public.set_my_preferences(true, true, 'x_large', false)), false,
  'a reader can fold content notes');
select is((select show_content_notes from public.set_my_preferences(true, true, 'x_large')), false,
  'saving without the choice keeps it');
select is((select show_content_notes from public.my_settings), false, 'my_settings shows the choice');
reset role;

-- 11-13: the other reader is untouched
select is((select show_content_notes from account.user_profiles
            where user_id = '00000000-0000-4000-8000-000000002202'), true, 'another reader still gets notes in full');
select results_eq(
  $$select reduced_motion, prefer_2d, text_size from account.user_profiles
     where user_id = '00000000-0000-4000-8000-000000002202'$$,
  $$values (false, false, 'default'::text)$$,
  'another reader''s preferences are unchanged');
select is((select count(*) from account.user_profiles where reduced_motion), 1::bigint,
  'only one profile changed');

select * from finish();
rollback;
