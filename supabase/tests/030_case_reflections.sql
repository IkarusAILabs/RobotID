-- Case reflections (CSE-04): one private note per reader and case; changed, deleted and exported by
-- its author; out of reach of other readers, staff and scoring.
-- Readers: A ...3002, B ...3004
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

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
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', 'aal2')::text end,
    true);
end;
$$;

-- A three-stage case with one scored criterion on each stage; option o1 of s1 skips to s3.
select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000003002');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003004');
insert into content.case_studies (slug, title, summary, learner_role, decision_type, minutes, debrief_json, links_json)
values ('test-case-030', 'Test case', 'A test.', 'You are testing.', 'safety', 5, '["Remember this."]', '[]');

-- 1: signed out
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.save_case_reflection('test-case-030', 'Hello')$$, '42501', null, 'a visitor cannot save a note');
reset role;

-- 2-7: the author
select pg_temp.act_as('00000000-0000-4000-8000-000000003002');
set local role authenticated;
select ok(public.my_case_reflection('test-case-030') is null, 'there is no note at first');
select ok(public.save_case_reflection('test-case-030', E'  First thought.\n'), 'a note is saved');
select ok(public.save_case_reflection('test-case-030', 'Second thought.'), 'and can be changed');
select is(public.my_case_reflection('test-case-030'), 'Second thought.', 'the author reads the latest text');
select throws_ok($$select public.save_case_reflection('test-case-030', repeat('x', 4001))$$, '22023', null, 'long notes are refused');
select is(public.export_my_data() -> 'case_reflections' -> 0 ->> 'text', 'Second thought.', 'the export has the note');
select throws_ok($$select count(*) from learning.case_reflections$$, '42501', null, 'the table cannot be read directly');
reset role;

-- 9: another reader
select pg_temp.act_as('00000000-0000-4000-8000-000000003004');
set local role authenticated;
select ok(public.my_case_reflection('test-case-030') is null
          and public.export_my_data() -> 'case_reflections' = '[]'::jsonb, 'another reader sees nothing');
reset role;

-- 10-11: scoring cannot read it; it goes with the account
select ok(not has_table_privilege('scoring_service', 'learning.case_reflections', 'select'), 'scoring has no access to notes');
select is((select c.confdeltype::text from pg_catalog.pg_constraint c
            where c.conrelid = 'learning.case_reflections'::regclass and c.confrelid = 'account.users'::regclass),
  'c', 'notes are deleted with the account');

-- 12-14: a withdrawn case takes no new notes, but the old one can be deleted
update content.case_studies set status = 'withdrawn' where slug = 'test-case-030';
select pg_temp.act_as('00000000-0000-4000-8000-000000003002');
set local role authenticated;
select throws_ok($$select public.save_case_reflection('test-case-030', 'Third')$$, 'P0002', null, 'no new note on a withdrawn case');
select ok(not public.save_case_reflection('test-case-030', ''), 'an empty note is a deletion');
-- A separate statement: a stable function does not see changes made by its own statement.
select ok(public.my_case_reflection('test-case-030') is null, 'and the note is gone');
reset role;

select * from finish();
rollback;
