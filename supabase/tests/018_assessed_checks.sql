-- Assessed checks: held-out banks, provisional evidence and the 7-day re-check, levels backed by
-- confirmed evidence only, ranks in order and never lowered, attempt limits, privacy.
-- Staff: E ...1801 editor; S ...1803 senior editor. Readers: A ...1802, B ...1804
begin;
create extension if not exists pgtap with schema extensions;

select plan(32);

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

-- Answers choosing option key p_key for every served question.
create or replace function pg_temp.answers(p_start jsonb, p_key text)
returns jsonb
language sql
as $$
  select jsonb_agg(jsonb_build_object(
           'question_id', q ->> 'question_id',
           'selected_option_ids', jsonb_build_array(
             (select o ->> 'option_id' from jsonb_array_elements(q -> 'options') o where o ->> 'option_key' = p_key))))
    from jsonb_array_elements(p_start -> 'questions') q;
$$;

-- The result the scoring package would produce, with an explicit pass flag.
create or replace function pg_temp.result(p_bundle jsonb, p_passed boolean)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'answers', jsonb_agg(jsonb_build_object(
      'question_id', a ->> 'question_id',
      'is_correct', (select array_agg(x order by x) from jsonb_array_elements_text(a -> 'selected_option_ids') x)
                  = (select array_agg(x order by x) from jsonb_array_elements_text(a -> 'correct_option_ids') x))),
    'outcome', jsonb_build_object('passed', p_passed))
  from jsonb_array_elements(p_bundle -> 'answers') a;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000001801');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001803');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001802');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001804');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000001801', 'editor', '{}', '00000000-0000-4000-8000-000000001801'),
  ('00000000-0000-4000-8000-000000001803', 'senior_editor', '{}', '00000000-0000-4000-8000-000000001803');

create temp table t (k text primary key, v jsonb) on commit drop;
grant select, insert, update on t to authenticated, anon, scoring_service;
-- pgTAP lives in `extensions`; rolled back with the test.
grant usage on schema extensions to scoring_service;
insert into t
select 'import', jsonb_build_object('checks', jsonb_build_array(jsonb_build_object(
  'slug', 'test-check-018', 'title', 'Evidence: recognise', 'competency', 'evidence_assessment', 'level', 1,
  'draw_count', 3, 'attempt_limit', 3, 'attempt_period_hours', 24,
  'questions', (select jsonb_agg(jsonb_build_object(
                  'item_key', 'h' || n, 'stem', 'Held-out question ' || n || '?', 'explanation', 'Because.',
                  'options', jsonb_build_array(
                    jsonb_build_object('option_key', 'a', 'text', 'Right ' || n, 'is_correct', true),
                    jsonb_build_object('option_key', 'b', 'text', 'Wrong ' || n, 'is_correct', false))))
                from generate_series(1, 6) n))));
insert into t select 'rule_p', to_jsonb(id) from content.scoring_rule_versions where version = 'placeholder-v0';

-- 1-3: only a senior editor publishes; banks must be big enough
select pg_temp.act_as('00000000-0000-4000-8000-000000001801');
set local role authenticated;
select throws_ok($$select public.studio_import_assessed_checks((select v from t where k = 'import'))$$, '42501', null,
  'an editor cannot publish assessed checks');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001803');
set local role authenticated;
select is(public.studio_import_assessed_checks((select v from t where k = 'import')), 1, 'a senior editor publishes a check');
select throws_ok($$select public.studio_import_assessed_checks(jsonb_set((select v from t where k = 'import'),
    '{checks,0,draw_count}', '4'))$$, '22023', null, 'a bank smaller than twice the draw is refused');
reset role;

-- 4-7: listing, state, start without keys
select pg_temp.act_as(null);
set local role anon;
select is((select public.assessed_checks() -> 0 -> 'state'), 'null'::jsonb, 'visitors see the check without any state');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001802');
set local role authenticated;
select is(public.assessed_checks() -> 0 -> 'state' ->> 'status', 'available', 'a reader can take the check');
insert into t select 'start1', public.start_assessed_attempt('test-check-018');
select is(jsonb_array_length((select v from t where k = 'start1') -> 'questions'), 3, 'three questions are drawn');
select ok((select v::text from t where k = 'start1') not like '%is_correct%', 'drawn questions carry no keys');
select throws_ok($$select count(*) from content.questions$$, '42501', null, 'a reader cannot read the bank directly');
select is(public.submit_quiz_attempt(((select v from t where k = 'start1') ->> 'attempt_id')::uuid,
  pg_temp.answers((select v from t where k = 'start1'), 'a')) ->> 'status', 'submitted', 'the reader submits');
reset role;

-- 10-12: scoring: a pass is checked against the answers, then creates provisional evidence
set local role scoring_service;
insert into t select 'bundle1', learning.get_scoring_bundle('quiz', ((select v from t where k = 'start1') ->> 'attempt_id')::uuid,
  '00000000-0000-4000-8000-000000001802');
reset role;
insert into t select 'wrong1', jsonb_set(pg_temp.result((select v from t where k = 'bundle1'), true),
  '{answers}', (select jsonb_agg(jsonb_set(a, '{is_correct}', 'false'))
                  from jsonb_array_elements(pg_temp.result((select v from t where k = 'bundle1'), true) -> 'answers') a));
insert into t select 'result1', pg_temp.result((select v from t where k = 'bundle1'), true);
set local role scoring_service;
select throws_ok($$select learning.apply_score_result('quiz', ((select v from t where k = 'start1') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle1') -> 'rule' ->> 'id')::uuid, (select v from t where k = 'wrong1'))$$,
  '22023', null, 'a pass the answers do not support is refused');
select ok((learning.apply_score_result('quiz', ((select v from t where k = 'start1') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle1') -> 'rule' ->> 'id')::uuid, (select v from t where k = 'result1')) ->> 'recheck_due_at')
  is not null, 'a pass sets a re-check date');
reset role;
select is((select status::text from learning.competency_evidence where user_id = '00000000-0000-4000-8000-000000001802'),
  'provisional', 'a first pass is provisional evidence');

-- 13-14: the re-check waits 7 days
select pg_temp.act_as('00000000-0000-4000-8000-000000001802');
set local role authenticated;
select is(public.assessed_checks() -> 0 -> 'state' ->> 'status', 'recheck_waiting', 'the re-check is not open yet');
select throws_ok($$select public.start_assessed_attempt('test-check-018')$$, '22023', null, 'the re-check cannot start early');
reset role;

-- 15-17: levels need confirmed evidence; ranks come in order
set local role scoring_service;
select throws_ok($$select learning.apply_progression('00000000-0000-4000-8000-000000001802',
    ((select v from t where k = 'rule_p') #>> '{}')::uuid,
    '{"levels": {"scientific_understanding": 0, "evidence_assessment": 1, "critical_thinking": 0,
      "safety_awareness": 0, "responsible_decision_making": 0}, "newly_awarded": []}')$$,
  '22023', null, 'provisional evidence does not support a level');
select throws_ok($$select learning.apply_progression('00000000-0000-4000-8000-000000001802',
    ((select v from t where k = 'rule_p') #>> '{}')::uuid,
    '{"levels": {"scientific_understanding": 0, "evidence_assessment": 0, "critical_thinking": 0,
      "safety_awareness": 0, "responsible_decision_making": 0}, "newly_awarded": ["robotics_analyst"]}')$$,
  '22023', null, 'ranks cannot be skipped');
select is(learning.apply_progression('00000000-0000-4000-8000-000000001802',
    ((select v from t where k = 'rule_p') #>> '{}')::uuid,
    '{"levels": {"scientific_understanding": 0, "evidence_assessment": 0, "critical_thinking": 0,
      "safety_awareness": 0, "responsible_decision_making": 0}, "newly_awarded": ["robotics_explorer"]}') ->> 'rank_level_no',
  '1', 'the entry rank is awarded');
reset role;

-- 18-21: seven days later the re-check confirms the level, on unseen questions
update learning.competency_evidence set recheck_due_at = now() - interval '1 minute'
 where user_id = '00000000-0000-4000-8000-000000001802';
update learning.quiz_attempts set started_at = started_at - interval '2 days'
 where user_id = '00000000-0000-4000-8000-000000001802';
select pg_temp.act_as('00000000-0000-4000-8000-000000001802');
set local role authenticated;
insert into t select 'start2', public.start_assessed_attempt('test-check-018');
select ok(((select v from t where k = 'start2') ->> 'is_recheck')::boolean, 'the due attempt is a re-check');
select is((select count(*) from jsonb_array_elements((select v from t where k = 'start2') -> 'questions') q
            where (q ->> 'question_id') in (select x ->> 'question_id'
                                              from jsonb_array_elements((select v from t where k = 'start1') -> 'questions') x)),
  0::bigint, 'the re-check uses questions the reader has not seen');
select public.submit_quiz_attempt(((select v from t where k = 'start2') ->> 'attempt_id')::uuid,
  pg_temp.answers((select v from t where k = 'start2'), 'a'));
reset role;
set local role scoring_service;
insert into t select 'bundle2', learning.get_scoring_bundle('quiz', ((select v from t where k = 'start2') ->> 'attempt_id')::uuid,
  '00000000-0000-4000-8000-000000001802');
reset role;
insert into t select 'result2', pg_temp.result((select v from t where k = 'bundle2'), true);
set local role scoring_service;
select is(learning.apply_score_result('quiz', ((select v from t where k = 'start2') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle2') -> 'rule' ->> 'id')::uuid, (select v from t where k = 'result2')) ->> 'confirmed',
  'true', 'passing the re-check confirms the evidence');
select is(learning.apply_progression('00000000-0000-4000-8000-000000001802',
    ((select v from t where k = 'rule_p') #>> '{}')::uuid,
    '{"levels": {"scientific_understanding": 0, "evidence_assessment": 1, "critical_thinking": 0,
      "safety_awareness": 0, "responsible_decision_making": 0}, "newly_awarded": []}') ->> 'rank_level_no',
  '1', 'a confirmed level is written');
reset role;

-- 22-23: levels never go down
set local role scoring_service;
select learning.apply_progression('00000000-0000-4000-8000-000000001802',
    ((select v from t where k = 'rule_p') #>> '{}')::uuid,
    '{"levels": {"scientific_understanding": 0, "evidence_assessment": 0, "critical_thinking": 0,
      "safety_awareness": 0, "responsible_decision_making": 0}, "newly_awarded": []}');
reset role;
select is((select confirmed_level_no from learning.user_progress
            where user_id = '00000000-0000-4000-8000-000000001802' and competency_code = 'evidence_assessment'),
  1::smallint, 'a lower computed level does not lower the stored one');
select throws_ok($$update learning.user_progress set confirmed_level_no = 0
    where user_id = '00000000-0000-4000-8000-000000001802' and competency_code = 'evidence_assessment'$$,
  '23514', null, 'the table itself refuses a downgrade');

-- 24-26: the reader's own view
select pg_temp.act_as('00000000-0000-4000-8000-000000001802');
set local role authenticated;
select is((select c ->> 'confirmed_level_no' from jsonb_array_elements(public.my_progress() -> 'competencies') c
            where c ->> 'code' = 'evidence_assessment'), '1', 'the reader sees their confirmed level');
select is(public.my_progress() -> 'ranks' -> 0 ->> 'name', 'Robotics Explorer', 'the reader sees their rank');
select throws_ok($$select public.start_assessed_attempt('test-check-018')$$, '22023', null,
  'a confirmed level cannot be taken again');
reset role;

-- 27-29: privacy and no client writes
select pg_temp.act_as('00000000-0000-4000-8000-000000001804');
set local role authenticated;
select is((select count(*) from learning.competency_evidence), 0::bigint, 'another reader sees no evidence');
select is((select count(*) from learning.quiz_attempts) + (select count(*) from learning.quiz_answers)
          + (select count(*) from learning.user_progress) + (select count(*) from learning.user_ranks), 0::bigint,
  'nor any attempts, answers, progress or milestones');
select throws_ok($$update learning.user_progress set partial_points = 1
    where user_id = '00000000-0000-4000-8000-000000001802'$$, '42501', null, 'and cannot change the first reader''s progress');
select throws_ok($$insert into learning.competency_evidence (user_id, competency_code, level_no, source_kind, source_id,
    is_held_out, scoring_rule_version_id) values (auth.uid(), 'critical_thinking', 1, 'quiz_answer', gen_random_uuid(),
    true, gen_random_uuid())$$, '42501', null, 'a reader cannot write evidence');
-- 30: attempt limit (every start counts, so restarting cannot reveal more questions)
select public.start_assessed_attempt('test-check-018') from generate_series(1, 3);
select throws_ok($$select public.start_assessed_attempt('test-check-018')$$, '53400', null,
  'a fourth start within the period is refused');
reset role;
select ok(pg_has_role('postgres', 'scoring_service', 'member'), 'postgres can still act as scoring_service');

select * from finish();
rollback;
