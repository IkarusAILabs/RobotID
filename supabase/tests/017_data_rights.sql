-- Data rights: export contains the caller's own data only, no answer keys, is logged and
-- rate-limited; complaint rate limits. Readers: A ...1702, B ...1704; senior editor S ...1703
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

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000001702');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001704');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001703');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
values ('00000000-0000-4000-8000-000000001703', 'senior_editor', '{}', '00000000-0000-4000-8000-000000001703');

create temp table t (k text primary key, v jsonb) on commit drop;
grant select, insert on t to authenticated, anon, scoring_service;

-- A published check, one scored practice attempt by A (scored as the Edge Function would).
select pg_temp.act_as('00000000-0000-4000-8000-000000001703');
set local role authenticated;
select public.studio_import_practice_quizzes($j${"quizzes": [{
  "slug": "test-quiz-017", "title": "Export check", "lesson_path": "/ready/work/path/test-017",
  "source_hash": "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
  "questions": [{"item_key": "q1", "stem": "Which is right?", "explanation": "Because.",
    "options": [{"option_key": "a", "text": "Secret right answer", "is_correct": true},
                {"option_key": "b", "text": "Chosen wrong answer", "is_correct": false}]}]}]}$j$);
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001702');
set local role authenticated;
insert into t select 'start', public.start_practice_attempt('test-quiz-017', repeat('c', 64));
select public.submit_quiz_attempt(((select v from t where k = 'start') ->> 'attempt_id')::uuid,
  jsonb_build_array(jsonb_build_object(
    'question_id', (select v from t where k = 'start') -> 'questions' -> 0 ->> 'question_id',
    'selected_option_ids', jsonb_build_array(
      (select v from t where k = 'start') -> 'questions' -> 0 -> 'options' -> 1 ->> 'option_id'))));
select public.submit_dp_complaint('A complaint from reader A', null);
reset role;
insert into t select 'rule', to_jsonb(id) from content.scoring_rule_versions where version = 'quiz-keyed-v1';
set local role scoring_service;
select learning.apply_score_result('quiz', ((select v from t where k = 'start') ->> 'attempt_id')::uuid,
  ((select v from t where k = 'rule') #>> '{}')::uuid,
  jsonb_build_object('answers', jsonb_build_array(jsonb_build_object(
    'question_id', (select v from t where k = 'start') -> 'questions' -> 0 ->> 'question_id', 'is_correct', false))));
reset role;
-- B also has data, which must not appear in A's export.
select pg_temp.act_as('00000000-0000-4000-8000-000000001704');
set local role authenticated;
select public.submit_dp_complaint('A complaint from reader B', null);
reset role;

-- 1: anon cannot export
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.export_my_data()$$, '42501', null, 'anon cannot export');
reset role;

-- 2-9: A's export
select pg_temp.act_as('00000000-0000-4000-8000-000000001702');
set local role authenticated;
insert into t select 'export', public.export_my_data();
select is((select v -> 'account' ->> 'id' from t where k = 'export'), '00000000-0000-4000-8000-000000001702',
  'the export is for the caller');
select is((select v -> 'account' ->> 'email' from t where k = 'export'),
  replace('00000000-0000-4000-8000-000000001702', '-', '') || '@example.test',
  'the export includes the account email');
select is((select jsonb_array_length(v -> 'practice_attempts') from t where k = 'export'), 1,
  'the export includes the practice attempt');
select is((select v -> 'practice_attempts' -> 0 -> 'answers' -> 0 -> 'your_answer' ->> 0 from t where k = 'export'),
  'Chosen wrong answer', 'the export shows the answer the reader chose');
select ok((select v::text from t where k = 'export') not like '%Secret right answer%',
  'the export never reveals an answer key');
select ok((select v::text from t where k = 'export') like '%A complaint from reader A%', 'the export includes own complaints');
select ok((select v::text from t where k = 'export') not like '%reader B%', 'the export holds no other reader''s data');
select ok((select jsonb_array_length(v -> 'consents') from t where k = 'export') >= 1, 'the export includes consent records');

-- 10-11: logged and rate-limited
select throws_ok($$select public.export_my_data()$$, '53400', null, 'a second export within the hour is refused');
reset role;
select is((select count(*) from account.data_subject_requests
            where user_id = '00000000-0000-4000-8000-000000001702' and kind = 'export' and status = 'closed'),
  1::bigint, 'the export is logged as a closed data-subject request');

-- 12-14: complaint limits
select pg_temp.act_as('00000000-0000-4000-8000-000000001704');
set local role authenticated;
select public.submit_dp_complaint('Complaint ' || n, null) from generate_series(2, 5) n;
select throws_ok($$select public.submit_dp_complaint('One too many', null)$$, '53400', null,
  'a sixth complaint in a day from one account is refused');
reset role;
insert into account.data_subject_requests (kind, channel, status, requested_at, acknowledge_by, due_by, details)
select 'complaint', 'web_form', 'received', now(), now() + interval '30 days', now() + interval '1 month', 'filler'
  from generate_series(1, 60);
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.submit_dp_complaint('From a visitor', null)$$, '53400', null,
  'visitor complaints are capped per hour across the site');
reset role;
select ok(has_function_privilege('anon', 'public.submit_dp_complaint(text, text)', 'execute'),
  'visitors can still reach the complaint function');

select * from finish();
rollback;
