-- Core badges: awarded only from confirmed levels, recorded with the evidence they rest on, never
-- revoked, never written by a client, private to the reader. Catalogue visible to visitors.
-- Readers: A ...2101, B ...2102.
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

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000002101');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002102');

create temp table t (k text primary key, v jsonb) on commit drop;
grant select, insert, update on t to authenticated, anon, scoring_service;
grant usage on schema extensions to scoring_service;
insert into t select 'rule_p', to_jsonb(id) from content.scoring_rule_versions where version = 'placeholder-v0';

-- 1-6: the public catalogue
select pg_temp.act_as(null);
set local role anon;
select is(jsonb_array_length(public.academy_catalogue() -> 'badges'), 8, 'visitors see the eight core badges');
select is(public.academy_catalogue() -> 'levels' -> 1 ->> 'name', 'Apply', 'the four levels are published');
select is(jsonb_array_length(public.academy_catalogue() -> 'badges' -> 5 -> 'competencies'), 2,
  'Dual-Use Awareness rests on two competencies');
select is((select b -> 'lens' from jsonb_array_elements(public.academy_catalogue() -> 'badges') b
            where b ->> 'code' = 'human_oversight'), 'null'::jsonb, 'Human Oversight unlocks no lens');
select throws_ok($$select public.my_achievements()$$, '42501', null, 'visitors cannot read a reader record');
reset role;

-- 7-8: readers read badges only through the catalogue
select pg_temp.act_as('00000000-0000-4000-8000-000000002101');
set local role authenticated;
select throws_ok($$select count(*) from content.badges$$, '42501', null, 'a reader cannot read content.badges');
reset role;

-- 9: confirmed evidence is written before awarding (the app writes it through apply_progression)
insert into learning.competency_evidence
  (user_id, competency_code, level_no, source_kind, source_id, is_held_out, scoring_rule_version_id, status, confirmed_at)
select '00000000-0000-4000-8000-000000002101', c.code, 2, 'rubric_score', gen_random_uuid(), false,
       (select id from content.scoring_rule_versions where version = 'quiz-held-out-v1'), 'confirmed', now()
  from (values ('evidence_assessment'), ('scientific_understanding'), ('critical_thinking')) c(code);

set local role scoring_service;
select learning.apply_progression('00000000-0000-4000-8000-000000002101',
  ((select v from t where k = 'rule_p') #>> '{}')::uuid,
  '{"levels": {"scientific_understanding": 2, "evidence_assessment": 2, "critical_thinking": 2,
    "safety_awareness": 0, "responsible_decision_making": 0}, "newly_awarded": []}');
insert into t select 'award1', learning.award_badges('00000000-0000-4000-8000-000000002101');
reset role;
select is((select confirmed_level_no from learning.user_progress
            where user_id = '00000000-0000-4000-8000-000000002101' and competency_code = 'evidence_assessment'),
  2::smallint, 'confirmed levels are written before awarding');

-- 10-14: badges follow confirmed levels; each records the evidence it rests on
select is((select jsonb_agg(x ->> 'code' order by x ->> 'code') from jsonb_array_elements((select v from t where k = 'award1')) x),
  '["autonomy_human_control", "evidence_claims", "futures_thinking", "sensing_perception"]'::jsonb,
  'the four badges the confirmed levels support are awarded');
select is((select count(*) from learning.user_badges
            where user_id = '00000000-0000-4000-8000-000000002101'), 4::bigint, 'four awards are stored');
select is((select count(*) from learning.user_badges ub
            where ub.user_id = '00000000-0000-4000-8000-000000002101'
              and not exists (select 1 from pg_catalog.unnest(ub.evidence_ids) x(id)
                                join learning.competency_evidence e on e.id = x.id
                               where e.status <> 'confirmed'
                                  or e.user_id <> '00000000-0000-4000-8000-000000002101')),
  4::bigint, 'every award records confirmed evidence for its reader');
select is((select count(*) from learning.user_unlocks
            where user_id = '00000000-0000-4000-8000-000000002101'), 4::bigint, 'the badges unlock four lenses');
select is((select count(*) from learning.user_unlocks u
             join content.learning_lenses l on l.id = u.learning_lens_id
            where u.user_id = '00000000-0000-4000-8000-000000002101' and l.code = 'governance'),
  0::bigint, 'a badge that is not earned unlocks nothing');

-- 15-18: idempotent; the reader's own view
set local role scoring_service;
select is(learning.award_badges('00000000-0000-4000-8000-000000002101'), '[]'::jsonb, 're-awarding adds nothing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002101');
set local role authenticated;
select is((select b ->> 'met' from jsonb_array_elements(public.my_achievements() -> 'badges') b
            where b ->> 'code' = 'evidence_claims'), 'true', 'the reader sees the badge they earned');
select is((select b ->> 'met' from jsonb_array_elements(public.my_achievements() -> 'badges') b
            where b ->> 'code' = 'safety_resilience'), 'false', 'the reader sees a badge they have not earned');
select is((select b -> 'competencies' -> 0 ->> 'confirmed_level_no'
             from jsonb_array_elements(public.my_achievements() -> 'badges') b
            where b ->> 'code' = 'futures_thinking'), '2', 'the reader sees the level behind a badge');
-- PRF-02: the evidence behind a badge, without questions or answers
select is((select b -> 'evidence' -> 0 ->> 'competency_name'
             from jsonb_array_elements(public.my_achievements() -> 'badges') b
            where b ->> 'code' = 'evidence_claims'), 'Evidence assessment', 'an earned badge names the evidence behind it');
select is((select jsonb_array_length(b -> 'evidence')::text || '/' || (b ->> 'evidence_count')
             from jsonb_array_elements(public.my_achievements() -> 'badges') b
            where b ->> 'code' = 'evidence_claims'), '1/1', 'every piece of recorded evidence is listed');
select is((select jsonb_array_length(b -> 'evidence') from jsonb_array_elements(public.my_achievements() -> 'badges') b
            where b ->> 'code' = 'safety_resilience'), 0, 'a badge not earned lists no evidence');
select is((select jsonb_agg(k order by k)
             from jsonb_array_elements(public.my_achievements() -> 'badges') b,
                  jsonb_object_keys(b -> 'evidence' -> 0) k
            where b ->> 'code' = 'evidence_claims'),
  '["check_slug", "check_title", "competency_name", "confirmed_at", "level_no", "passed_at", "source_kind"]'::jsonb,
  'evidence carries no question, answer or score');
select is((select jsonb_agg(k order by k)
             from jsonb_object_keys(public.my_achievements() -> 'badges' -> 0) k),
  '["code", "competencies", "earned_at", "evidence", "evidence_count", "lens", "level_no", "met", "name"]'::jsonb,
  'a badge has exactly the fields the web app reads (lib/learning/academy.ts)');
select throws_ok($$insert into learning.user_badges
    (user_id, badge_id, competency_level_no, evidence_ids, rule_version_id)
  values (auth.uid(), (select id from content.badges where code = 'evidence_claims'), 2,
    array[(select id from learning.competency_evidence where status = 'confirmed' limit 1)],
    (select id from content.scoring_rule_versions where version = 'badge-confirmed-evidence-v1'))$$,
  '42501', null, 'a reader cannot award a badge');
reset role;

-- 19-22: another reader sees nothing; the table refuses an award with bad evidence or an edit
select pg_temp.act_as('00000000-0000-4000-8000-000000002102');
set local role authenticated;
select is((select count(*) from learning.user_badges), 0::bigint, 'another reader sees no badges');
select is((select count(*) from learning.user_unlocks) + (select count(*) from learning.user_progress), 0::bigint,
  'nor the lenses or levels behind them');
select is((select count(*) from jsonb_array_elements(public.my_achievements() -> 'badges') b
            where (b ->> 'met')::boolean), 0::bigint, 'another reader has earned nothing');
reset role;
select throws_ok($$insert into learning.user_badges
    (user_id, badge_id, competency_level_no, evidence_ids, rule_version_id)
  values ('00000000-0000-4000-8000-000000002102',
    (select id from content.badges where code = 'evidence_claims'), 2,
    array[(select id from learning.competency_evidence
            where user_id = '00000000-0000-4000-8000-000000002101' limit 1)],
    (select id from content.scoring_rule_versions where version = 'badge-confirmed-evidence-v1'))$$,
  '23514', null, 'an award cannot cite another reader''s evidence');
select throws_ok($$update learning.user_badges set competency_level_no = 3
    where user_id = '00000000-0000-4000-8000-000000002101'$$,
  'P0001', null, 'an award cannot be edited');

-- 23-26: more confirmed levels; the final badges arrive and nothing is revoked by a later failure
insert into learning.competency_evidence
  (user_id, competency_code, level_no, source_kind, source_id, is_held_out, scoring_rule_version_id, status, confirmed_at)
select '00000000-0000-4000-8000-000000002101', c.code, 2, 'rubric_score', gen_random_uuid(), false,
       (select id from content.scoring_rule_versions where version = 'quiz-held-out-v1'), 'confirmed', now()
  from (values ('safety_awareness'), ('responsible_decision_making')) c(code);

set local role scoring_service;
select learning.apply_progression('00000000-0000-4000-8000-000000002101',
  ((select v from t where k = 'rule_p') #>> '{}')::uuid,
  '{"levels": {"scientific_understanding": 2, "evidence_assessment": 2, "critical_thinking": 2,
    "safety_awareness": 2, "responsible_decision_making": 2}, "newly_awarded": []}');
insert into t select 'award2', learning.award_badges('00000000-0000-4000-8000-000000002101');
reset role;
select is(jsonb_array_length((select v from t where k = 'award2')), 4, 'four more badges arrive with the missing levels');
select is((select count(*) from learning.user_badges
            where user_id = '00000000-0000-4000-8000-000000002101'), 8::bigint, 'all eight core badges are held');
select is((select count(*) from learning.user_unlocks
            where user_id = '00000000-0000-4000-8000-000000002101'), 7::bigint,
  'seven lenses are unlocked (Human Oversight unlocks none)');

set local role scoring_service;
select learning.apply_progression('00000000-0000-4000-8000-000000002101',
  ((select v from t where k = 'rule_p') #>> '{}')::uuid,
  '{"levels": {"scientific_understanding": 0, "evidence_assessment": 0, "critical_thinking": 0,
    "safety_awareness": 0, "responsible_decision_making": 0}, "newly_awarded": []}');
select is(learning.award_badges('00000000-0000-4000-8000-000000002101'), '[]'::jsonb,
  'a lower computed level awards nothing');
reset role;
select is((select count(*) from learning.user_badges
            where user_id = '00000000-0000-4000-8000-000000002101'), 8::bigint, 'badges are never revoked');

select * from finish();
rollback;
