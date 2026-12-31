-- Scored case studies: senior-editor import with versions, keys never readable, submissions pinned to
-- the current version, one score per reached criterion, ranks fed but no competency evidence, privacy.
-- Staff: E ...2801 editor; S ...2803 senior editor. Readers: A ...2802, B ...2804
begin;
create extension if not exists pgtap with schema extensions;

select plan(41);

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
create or replace function pg_temp.stage(p_id text, p_no int, p_next text, p_first text)
returns jsonb
language sql
as $$
  select jsonb_build_object('id', p_id, 'stageNo', p_no, 'stageType', 'standard_decision', 'isDecisionPoint', true,
    'title', 'Decision ' || p_no,
    'options', jsonb_build_array(
      jsonb_build_object('id', p_id || '-o1', 'text', 'One', 'consequenceText', 'Then.', 'tradeOffRevealed', null,
                         'nextStageId', p_first, 'isGatherOrEscalate', false, 'criteria', '[]'::jsonb),
      jsonb_build_object('id', p_id || '-o2', 'text', 'Two', 'consequenceText', 'Then.', 'tradeOffRevealed', null,
                         'nextStageId', p_next, 'isGatherOrEscalate', true, 'criteria', '[]'::jsonb)),
    'items', jsonb_build_array(jsonb_build_object('id', p_id || '-a', 'kind', 'reason', 'label', 'Good'),
                               jsonb_build_object('id', p_id || '-x', 'kind', 'reason', 'label', 'Weak')),
    'criteria', '["R1"]'::jsonb, 'nextStageId', null);
$$;
create or replace function pg_temp.answer(p_stage text, p_option text)
returns jsonb
language sql
as $$
  select jsonb_build_object('stageId', p_stage, 'optionId', p_stage || '-' || p_option,
                            'selectedItemIds', jsonb_build_array(p_stage || '-a'));
$$;
create or replace function pg_temp.score(p_stage text, p_level int)
returns jsonb
language sql
as $$
  select jsonb_build_object('criterion', 'R1', 'stage_id', p_stage, 'level', p_level, 'cap', 'none',
                            'acceptable_selected', 1, 'unacceptable_selected', 0);
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000002801');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002803');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002802');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002804');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000002801', 'editor', '{}', '00000000-0000-4000-8000-000000002801'),
  ('00000000-0000-4000-8000-000000002803', 'senior_editor', '{}', '00000000-0000-4000-8000-000000002803');

create temp table t (k text primary key, v jsonb) on commit drop;
grant select, insert, update on t to authenticated, anon, scoring_service;
-- pgTAP lives in `extensions`; rolled back with the test.
grant usage on schema extensions to scoring_service;
insert into t
select 'import', jsonb_build_object('cases', jsonb_build_array(jsonb_build_object(
  'slug', 'test-case-028', 'title', 'Test case', 'summary', 'A test.', 'learner_role', 'You are testing.',
  'decision_type', 'safety', 'minutes', 5, 'debrief', '["Remember this."]'::jsonb, 'links', '[]'::jsonb,
  'definition', jsonb_build_object('template', 'standard', 'startStageId', 's1', 'stages', jsonb_build_array(
    pg_temp.stage('s1', 1, 's2', 's3'), pg_temp.stage('s2', 2, 's3', 's3'), pg_temp.stage('s3', 3, null, null))),
  'scoring', (select jsonb_agg(jsonb_build_object('criterion', 'R1', 'stageId', s,
                'candidateItemIds', jsonb_build_array(s || '-a', s || '-x'),
                'acceptableItemIds', jsonb_build_array(s || '-a'),
                'levelRules', '[{"level": 2, "minAcceptableSelected": 1}]'::jsonb) order by s)
              from unnest(array['s1', 's2', 's3']) s))));

-- 1-6: import
select pg_temp.act_as('00000000-0000-4000-8000-000000002801');
set local role authenticated;
select throws_ok($$select public.studio_import_case_studies((select v from t where k = 'import'))$$, '42501', null,
  'an editor cannot publish case studies');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002803');
set local role authenticated;
select is(public.studio_import_case_studies((select v from t where k = 'import')), 1, 'a senior editor publishes a case');
select public.studio_import_case_studies((select v from t where k = 'import'));
select is((select (c ->> 'version')::int from jsonb_array_elements(public.studio_case_studies()) c
            where c ->> 'slug' = 'test-case-028'), 1, 'importing an unchanged case keeps its version');
select throws_ok($$select public.studio_import_case_studies(jsonb_set((select v from t where k = 'import'),
    '{cases,0,definition,stages,0,acceptableItemIds}', '["s1-a"]'))$$, '22023', null,
  'scoring data in the public definition is refused');
select throws_ok($$select public.studio_import_case_studies(jsonb_set((select v from t where k = 'import'),
    '{cases,0,decision_type}', '"magic"'))$$, '22023', null, 'an unknown decision type is refused');
select ok(public.studio_case_studies()::text not like '%acceptableItemIds%', 'the Studio list carries no keys');
reset role;

-- 7-12: reading
select pg_temp.act_as(null);
set local role anon;
insert into t select 'read', public.case_study('test-case-028');
select is((select v -> 'definition' ->> 'caseId' from t where k = 'read'), 'test-case-028', 'visitors can open the case');
select ok((select v::text from t where k = 'read') !~ 'acceptableItemIds|levelRules|scoring',
  'the case is sent without its scoring key');
select is((select c -> 'scored' from jsonb_array_elements(public.case_studies()) c where c ->> 'slug' = 'test-case-028'),
  'false'::jsonb, 'visitors have no scored state');
select ok(public.case_study('no-such-case') is null, 'an unknown case is null');
select throws_ok($$select public.submit_case_attempt('test-case-028', 1, '[]')$$, '42501', null, 'visitors cannot submit');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002802');
set local role authenticated;
select throws_ok($$select count(*) from content.case_study_versions$$, '42501', null, 'a reader cannot read the keys directly');

-- 13-17: submitting
select throws_ok($$select public.submit_case_attempt('test-case-028', 2, jsonb_build_array(pg_temp.answer('s1', 'o1')))$$,
  '22023', null, 'a submission for another version is refused');
select throws_ok($$select public.submit_case_attempt('test-case-028', 1, '[{"stageId": "s1", "optionId": 4, "selectedItemIds": []}]')$$,
  '22023', null, 'a malformed response is refused');
insert into t select 'sent', public.submit_case_attempt('test-case-028', 1, jsonb_build_array(
  pg_temp.answer('s1', 'o1') || '{"freeText": "private words", "level": 4}', pg_temp.answer('s3', 'o1')));
select is((select v ->> 'status' from t where k = 'sent'), 'submitted', 'the reader submits a finished path');
select ok((select responses_json::text from learning.case_study_attempts) !~ 'private words|"level"',
  'free text and unknown fields are not stored');
select throws_ok($$select learning.get_case_scoring_bundle(gen_random_uuid(), '00000000-0000-4000-8000-000000002802')$$,
  '42501', null, 'a reader cannot fetch the scoring bundle');
reset role;

-- 18-25: scoring
set local role scoring_service;
select throws_ok($$select learning.get_case_scoring_bundle(((select v from t where k = 'sent') ->> 'attempt_id')::uuid,
    '00000000-0000-4000-8000-000000002804')$$, 'P0002', null, 'an attempt is only scored for its owner');
insert into t select 'bundle', learning.get_case_scoring_bundle(((select v from t where k = 'sent') ->> 'attempt_id')::uuid,
  '00000000-0000-4000-8000-000000002802');
select is(jsonb_array_length((select v -> 'scoring_key' from t where k = 'bundle')), 3, 'the scoring service gets the key');
select throws_ok($$select learning.apply_case_score(((select v from t where k = 'sent') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle') -> 'rule' ->> 'id')::uuid,
    jsonb_build_object('scores', jsonb_build_array(pg_temp.score('s1', 2))))$$, '22023', null,
  'every criterion on the path needs a score');
select throws_ok($$select learning.apply_case_score(((select v from t where k = 'sent') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle') -> 'rule' ->> 'id')::uuid,
    jsonb_build_object('scores', jsonb_build_array(pg_temp.score('s1', 2), pg_temp.score('s2', 2), pg_temp.score('s3', 2))))$$,
  '22023', null, 'a stage the reader did not reach cannot be scored');
select throws_ok($$select learning.apply_case_score(((select v from t where k = 'sent') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle') -> 'rule' ->> 'id')::uuid,
    jsonb_build_object('scores', jsonb_build_array(pg_temp.score('s1', 5), pg_temp.score('s3', 2))))$$,
  '22023', null, 'a level outside 1 to 4 is refused');
insert into t select 'scored', learning.apply_case_score(((select v from t where k = 'sent') ->> 'attempt_id')::uuid,
  ((select v from t where k = 'bundle') -> 'rule' ->> 'id')::uuid,
  jsonb_build_object('scores', jsonb_build_array(pg_temp.score('s1', 2), pg_temp.score('s3', 3))));
select is(jsonb_array_length((select v -> 'scores' from t where k = 'scored')), 2, 'both reached criteria are scored');
select is(learning.apply_case_score(((select v from t where k = 'sent') ->> 'attempt_id')::uuid,
    ((select v from t where k = 'bundle') -> 'rule' ->> 'id')::uuid,
    jsonb_build_object('scores', jsonb_build_array(pg_temp.score('s1', 4), pg_temp.score('s3', 4)))),
  (select v from t where k = 'scored'), 'scoring again changes nothing');
insert into t select 'prog', learning.get_progression_bundle('00000000-0000-4000-8000-000000002802');
select is((select v -> 'scored_cases' -> 0 -> 'rubric_levels' from t where k = 'prog'), '[2, 3]'::jsonb,
  'the progression bundle carries the scored case');
reset role;

-- 26-27: a scored case starts the record but is not competency evidence
select is((select v -> 'orientation_started' from t where k = 'prog'), 'true'::jsonb, 'a scored case starts the record');
select is((select count(*) from learning.competency_evidence where user_id = '00000000-0000-4000-8000-000000002802'), 0::bigint,
  'no competency evidence is written');

-- 28-30: privacy, export
select pg_temp.act_as('00000000-0000-4000-8000-000000002804');
set local role authenticated;
select is((select count(*) from learning.rubric_scores) + (select count(*) from learning.case_study_attempts), 0::bigint,
  'another reader sees nothing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002802');
set local role authenticated;
select is(jsonb_array_length(public.case_study('test-case-028') -> 'last_result' -> 'scores'), 2,
  'the reader sees their last result');
insert into t select 'export', public.export_my_data();
select ok((select jsonb_array_length(v -> 'case_studies') = 1 and v::text !~ 'acceptableItemIds' from t where k = 'export'),
  'the export has the attempt without the key');
reset role;

-- 31-40: a changed case is a new version; versions are immutable; the featured case; withdrawal
select pg_temp.act_as('00000000-0000-4000-8000-000000002803');
set local role authenticated;
select public.studio_import_case_studies(jsonb_set((select v from t where k = 'import'),
  '{cases,0,definition,stages,0,title}', '"Changed"'));
select is((public.case_study('test-case-028') -> 'definition' ->> 'version')::int, 2, 'a changed case gets a new version');
reset role;
select throws_ok($$update content.case_study_versions set version = 9$$, 'P0001', null, 'versions cannot be changed');
select pg_temp.act_as('00000000-0000-4000-8000-000000002801');
set local role authenticated;
select throws_ok($$select public.studio_feature_case_study('test-case-028', true)$$, '42501', null,
  'an editor cannot feature a case');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002803');
set local role authenticated;
select throws_ok($$select public.studio_feature_case_study('no-such-case', true)$$, 'P0002', null,
  'only a published case can be featured');
select public.studio_import_case_studies(jsonb_set((select v from t where k = 'import'),
  '{cases,0,slug}', '"test-case-028b"'));
select public.studio_feature_case_study('test-case-028b', true);
select public.studio_feature_case_study('test-case-028', true);
select is((select count(*) from jsonb_array_elements(public.studio_case_studies()) c where (c ->> 'featured')::boolean),
  1::bigint, 'featuring a case replaces the one before');
reset role;
select pg_temp.act_as(null);
set local role anon;
select is(public.featured_case_study() ->> 'slug', 'test-case-028', 'anyone can read the featured case');
select ok(public.featured_case_study()::text !~ 'stages|scoring|acceptableItemIds', 'without its stages or key');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002803');
set local role authenticated;
select public.studio_withdraw_case_study('test-case-028');
select ok(public.case_study('test-case-028') is null, 'a withdrawn case is off the site');
select ok(public.featured_case_study() is null, 'and is no longer featured');
select public.studio_import_case_studies((select v from t where k = 'import'));
select ok(public.featured_case_study() is null, 'importing it again does not feature it again');
reset role;

-- 41: ten scored cases in 24 hours (SEC-11)
select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000002805');
select pg_temp.act_as('00000000-0000-4000-8000-000000002805');
set local role authenticated;
do $$
begin
  for i in 1..10 loop
    perform public.submit_case_attempt('test-case-028',
      (public.case_study('test-case-028') -> 'definition' ->> 'version')::int,
      jsonb_build_array(pg_temp.answer('s1', 'o1')));
  end loop;
end;
$$;
select throws_ok($$select public.submit_case_attempt('test-case-028',
    (public.case_study('test-case-028') -> 'definition' ->> 'version')::int,
    jsonb_build_array(pg_temp.answer('s1', 'o1')))$$, '53400', null, 'the eleventh case in 24 hours is refused');
reset role;

select * from finish();
rollback;
