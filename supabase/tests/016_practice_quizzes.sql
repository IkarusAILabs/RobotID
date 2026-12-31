-- Practice quizzes: who publishes, keys never reach readers, answers are scored only by the
-- scoring service, and each reader sees only their own record.
-- Staff: E ...1601 editor; S ...1603 senior editor. Readers: A ...1602, B ...1604
begin;
create extension if not exists pgtap with schema extensions;

select plan(29);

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
  values (p_id, p_role::editorial.staff_role, '{}', p_id);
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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001601', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001603', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001602');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001604');

create temp table t (k text primary key, v jsonb) on commit drop;
grant select, insert on t to authenticated, anon, scoring_service;
insert into t values ('import', $j${"quizzes": [{
  "slug": "test-quiz-016", "title": "Test check", "lesson_path": "/ready/work/path/test-016",
  "source_hash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "questions": [
    {"item_key": "q1", "stem": "First question?", "explanation": "Because.",
     "options": [{"option_key": "a", "text": "Right one", "is_correct": true},
                 {"option_key": "b", "text": "Wrong one", "is_correct": false}]},
    {"item_key": "q2", "stem": "Second question?", "explanation": "Because, too.",
     "options": [{"option_key": "a", "text": "Wrong", "is_correct": false},
                 {"option_key": "b", "text": "Right", "is_correct": true},
                 {"option_key": "c", "text": "Also wrong", "is_correct": false}]}
  ]}]}$j$);

-- 1: anon cannot start an attempt
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.start_practice_attempt('test-quiz-016', 'x')$$, '42501', null,
  'anon cannot start a practice attempt');
reset role;

-- 2-6: keys are hidden; only a senior editor publishes
select pg_temp.act_as('00000000-0000-4000-8000-000000001602');
set local role authenticated;
select throws_ok($$select count(*) from content.question_options$$, '42501', null,
  'a reader cannot read answer keys directly');
select throws_ok($$select public.studio_import_practice_quizzes((select v from t where k = 'import'))$$, '42501', null,
  'a reader cannot publish checks');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001601');
set local role authenticated;
select throws_ok($$select public.studio_import_practice_quizzes((select v from t where k = 'import'))$$, '42501', null,
  'an editor cannot publish checks');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001603');
set local role authenticated;
select is(public.studio_import_practice_quizzes((select v from t where k = 'import')), 1,
  'a senior editor publishes one check');
select throws_ok($$select public.studio_import_practice_quizzes(jsonb_set((select v from t where k = 'import'),
    '{quizzes,0,questions,0,options,0,is_correct}', 'false'))$$, '22023', null,
  'a question without a correct option is refused');
reset role;

-- 7-9: a reader starts an attempt and gets questions without keys
select pg_temp.act_as('00000000-0000-4000-8000-000000001602');
set local role authenticated;
select throws_ok($$select public.start_practice_attempt('test-quiz-016', repeat('b', 64))$$, '22023', null,
  'answers to a page that differs from the published check are refused');
insert into t select 'start', public.start_practice_attempt('test-quiz-016', repeat('a', 64));
select is(jsonb_array_length((select v from t where k = 'start') -> 'questions'), 2, 'the attempt serves both questions');
select ok((select v::text from t where k = 'start') not like '%is_correct%', 'served questions carry no answer keys');
reset role;

-- Option "a" for both questions: right for q1, wrong for q2.
insert into t
select 'answers', jsonb_agg(jsonb_build_object(
         'question_id', q ->> 'question_id',
         'selected_option_ids', jsonb_build_array(
           (select o ->> 'option_id' from jsonb_array_elements(q -> 'options') o where o ->> 'option_key' = 'a'))))
  from jsonb_array_elements((select v from t where k = 'start') -> 'questions') q;
insert into t
select 'bad_answers', jsonb_build_array(
         jsonb_build_object('question_id', s -> 'questions' -> 0 ->> 'question_id',
                            'selected_option_ids', jsonb_build_array(s -> 'questions' -> 1 -> 'options' -> 0 ->> 'option_id')),
         jsonb_build_object('question_id', s -> 'questions' -> 1 ->> 'question_id',
                            'selected_option_ids', jsonb_build_array(s -> 'questions' -> 1 -> 'options' -> 0 ->> 'option_id')))
  from (select v as s from t where k = 'start') x;

-- 10: another reader cannot submit to the attempt
select pg_temp.act_as('00000000-0000-4000-8000-000000001604');
set local role authenticated;
select throws_ok($$select public.submit_quiz_attempt(((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    (select v from t where k = 'answers'))$$, 'P0002', null, 'another reader cannot submit to the attempt');
reset role;

-- 11-16: the reader submits; no client role can score
select pg_temp.act_as('00000000-0000-4000-8000-000000001602');
set local role authenticated;
select throws_ok($$select public.submit_quiz_attempt(((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    (select v from t where k = 'bad_answers'))$$, '22023', null, 'an option from another question is refused');
select is(public.submit_quiz_attempt(((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    (select v from t where k = 'answers')) ->> 'status', 'submitted', 'the reader submits their answers');
select throws_ok($$select public.submit_quiz_attempt(((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    (select v from t where k = 'answers'))$$, '22023', null, 'a submitted attempt cannot be submitted again');
select throws_ok($$select learning.apply_score_result('quiz', ((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    null, '{"answers": []}')$$, '42501', null, 'a reader cannot write a score');
select throws_ok($$update learning.quiz_answers set is_correct = true, scored_at = now()$$, '42501', null,
  'a reader cannot mark their answers correct');
select throws_ok($$select learning.get_scoring_bundle('quiz', ((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    auth.uid())$$, '42501', null, 'a reader cannot read the scoring bundle');
reset role;

-- 17-21: the scoring service scores the attempt, once
-- (pgTAP lives in `extensions`; this grant is rolled back with the test.)
grant usage on schema extensions to scoring_service;
set local role scoring_service;
select throws_ok($$select learning.get_scoring_bundle('quiz', ((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    '00000000-0000-4000-8000-000000001604')$$, 'P0002', null, 'the attempt is not found for another account');
insert into t
select 'bundle', learning.get_scoring_bundle('quiz', ((select v from t where k = 'start') ->> 'attempt_id')::uuid,
                                             '00000000-0000-4000-8000-000000001602');
select is(jsonb_array_length((select v from t where k = 'bundle') -> 'answers'), 2, 'the bundle holds both answers');
insert into t
select 'result', jsonb_build_object('answers', jsonb_agg(jsonb_build_object(
         'question_id', a ->> 'question_id',
         'is_correct', (select array_agg(x order by x) from jsonb_array_elements_text(a -> 'selected_option_ids') x)
                     = (select array_agg(x order by x) from jsonb_array_elements_text(a -> 'correct_option_ids') x))))
  from jsonb_array_elements((select v from t where k = 'bundle') -> 'answers') a;
select is(learning.apply_score_result('quiz', ((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle') -> 'rule' ->> 'id')::uuid, (select v from t where k = 'result')) - 'attempt_id',
  '{"correct": 1, "total": 2}'::jsonb, 'scoring records one of two right');
select is(learning.apply_score_result('quiz', ((select v from t where k = 'start') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle') -> 'rule' ->> 'id')::uuid, (select v from t where k = 'result')) - 'attempt_id',
  '{"correct": 1, "total": 2}'::jsonb, 'applying the same result again changes nothing');
select throws_ok($$select count(*) from learning.quiz_answers$$, '42501', null,
  'the scoring service cannot read learner tables directly');
reset role;

-- 22-25: each reader sees only their own record
select pg_temp.act_as('00000000-0000-4000-8000-000000001602');
set local role authenticated;
select is(public.my_practice_record() -> 0 ->> 'correct', '1', 'the reader sees their latest result');
select is((select count(*) from learning.quiz_attempts), 1::bigint, 'the reader sees their own attempt');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001604');
set local role authenticated;
select is(public.my_practice_record(), '[]'::jsonb, 'another reader has no record');
select is((select count(*) from learning.quiz_attempts), 0::bigint, 'another reader sees none of the attempts');
reset role;

-- 26-27: republishing a changed question gives it a new version
select pg_temp.act_as('00000000-0000-4000-8000-000000001603');
set local role authenticated;
select public.studio_import_practice_quizzes(jsonb_set((select v from t where k = 'import'),
  '{quizzes,0,questions,0,stem}', '"First question, reworded?"'));
reset role;
select is((select q.item_version from content.questions q join content.quizzes z on z.id = q.quiz_id
            where z.slug = 'test-quiz-016' and q.item_key = 'q1'), 2, 'a changed question gets a new version');
select is((select q.item_version from content.questions q join content.quizzes z on z.id = q.quiz_id
            where z.slug = 'test-quiz-016' and q.item_key = 'q2'), 1, 'an unchanged question keeps its version');

-- 28: the Edge Function's connection role can switch to scoring_service
select ok(pg_has_role('postgres', 'scoring_service', 'member'), 'postgres can act as scoring_service');

-- 29: thirty saved attempts an hour (SEC-11)
select pg_temp.act_as('00000000-0000-4000-8000-000000001604');
set local role authenticated;
do $$
begin
  for i in 1..30 loop
    perform public.start_practice_attempt('test-quiz-016', repeat('a', 64));
  end loop;
end;
$$;
select throws_ok($$select public.start_practice_attempt('test-quiz-016', repeat('a', 64))$$, '53400', null,
  'the thirty-first attempt in an hour is refused');
reset role;

select * from finish();
rollback;
