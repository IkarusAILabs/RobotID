-- RobotID Phase 4, increment 3: assessed checks, competency evidence, levels and ranks
-- (immersive_redesign.md §5 row 4; ACA-02, ACA-03, ACA-04, ACA-05, PRF-01; ADR-010; CPF rules 3 and 7).
--
-- * An assessed check (quiz purpose 'retrieval_check') tests one competency at one level with
--   questions drawn from a held-out bank. The bank is imported by a senior editor from the private
--   content repository: held-out questions are never in the public code and never shown in practice.
-- * Passing a check creates provisional evidence with a re-check due 7 days later (rule
--   quiz-held-out-v1). Passing the re-check, on questions the reader has not seen where possible,
--   confirms it. Failing never removes anything (CPF rule 7).
-- * Only confirmed held-out evidence counts towards a level. Levels and ranks are computed in
--   @platform/scoring by the score-attempt Edge Function and written by learning.apply_progression,
--   which refuses a level the confirmed evidence does not support and never lowers anything.
-- * Thresholds (pass ratio, ranks) are placeholders pending calibration by the learning-design lead.
-- Deviations: no learning.retrieval_schedule table (the re-check date lives on the evidence row);
-- no partial points yet (always 0); badges and special achievements come later.

create type learning.evidence_source_kind as enum
  ('quiz_answer', 'rubric_score', 'case_item_score', 'contribute_artefact', 'recheck');
create type learning.evidence_status as enum ('provisional', 'confirmed', 'superseded');

-- ---------------------------------------------------------------------------
-- Lookups (§7.10). Reference data the schema depends on; matches @platform/content-schema.
-- ---------------------------------------------------------------------------
create table content.competencies (
  code            text primary key check (code ~ '^[a-z][a-z_]{2,40}$'),
  short_code      text not null unique,
  name            text not null,
  weight_percent  numeric(5, 2) not null check (weight_percent > 0 and weight_percent <= 100),
  display_order   smallint not null unique
);
alter table content.competencies enable row level security;
alter table content.competencies force row level security;
insert into content.competencies (code, short_code, name, weight_percent, display_order) values
  ('scientific_understanding',    'SU',  'Scientific understanding',    25, 1),
  ('evidence_assessment',         'EA',  'Evidence assessment',         20, 2),
  ('critical_thinking',           'CT',  'Critical thinking',           20, 3),
  ('safety_awareness',            'SA',  'Safety awareness',            20, 4),
  ('responsible_decision_making', 'RDM', 'Responsible decision-making', 15, 5);

create table content.progression_levels (
  code      text primary key check (code ~ '^[a-z][a-z_]{2,40}$'),
  level_no  smallint not null unique check (level_no between 1 and 5),
  name      text not null
);
alter table content.progression_levels enable row level security;
alter table content.progression_levels force row level security;
insert into content.progression_levels (code, level_no, name) values
  ('robotics_explorer',     1, 'Robotics Explorer'),
  ('robotics_analyst',      2, 'Robotics Analyst'),
  ('safety_specialist',     3, 'Safety Specialist'),
  ('systems_strategist',    4, 'Systems Strategist'),
  ('responsible_ai_leader', 5, 'Responsible AI Leader');

insert into content.scoring_rule_versions (rule_family, version, package_version, rules_json) values
  ('quiz_keyed', 'quiz-held-out-v1', '0.2.0',
   '{"correctness": "exact_set_match", "pass_ratio": 0.8, "recheck_days": 7, "calibration": "pending"}'::jsonb),
  ('progression', 'placeholder-v0', '0.2.0',
   '{"thresholds": "PLACEHOLDER_RANK_THRESHOLDS", "calibration": "pending"}'::jsonb);

-- ---------------------------------------------------------------------------
-- Quizzes: assessed checks alongside practice
-- ---------------------------------------------------------------------------
alter table content.quizzes drop constraint ck_quizzes__practice_only;
alter table content.quizzes alter column lesson_path drop not null;
alter table content.quizzes alter column source_hash drop not null;
alter table content.quizzes
  add column description     text null check (description is null or pg_catalog.char_length(description) between 1 and 1000),
  add column competency_code text null references content.competencies(code),
  add column level_no        smallint null check (level_no between 1 and 3),
  add column draw_count      smallint null check (draw_count between 3 and 20),
  add column attempt_limit   smallint null check (attempt_limit between 1 and 10),
  add column attempt_period  interval null check (attempt_period between interval '1 hour' and interval '7 days');
-- Contribute (level 4) is reached only through a human-reviewed artefact (CPF rule 6), never a quiz.
alter table content.quizzes add constraint ck_quizzes__purpose_shape check (
  (purpose = 'practice' and lesson_path is not null and source_hash is not null and competency_code is null
     and level_no is null and draw_count is null and attempt_limit is null and attempt_period is null)
  or (purpose = 'retrieval_check' and source_hash is null and competency_code is not null and level_no is not null
     and draw_count is not null and attempt_limit is not null and attempt_period is not null));

alter table content.questions add column is_held_out boolean not null default false;

-- ---------------------------------------------------------------------------
-- learning.competency_evidence, user_progress, user_ranks (§7.11)
-- ---------------------------------------------------------------------------
create table learning.competency_evidence (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references account.users(id) on delete cascade,
  competency_code          text not null references content.competencies(code),
  level_no                 smallint not null check (level_no between 1 and 4),
  source_kind              learning.evidence_source_kind not null,
  source_id                uuid not null,
  is_held_out              boolean not null,
  scoring_rule_version_id  uuid not null references content.scoring_rule_versions(id),
  status                   learning.evidence_status not null default 'provisional',
  recheck_due_at           timestamptz null,
  confirmed_at             timestamptz null,
  created_at               timestamptz not null default now(),
  constraint ck_competency_evidence__confirmed_at check (status <> 'confirmed' or confirmed_at is not null),
  -- Practice never creates evidence (CPF rule 3).
  constraint ck_competency_evidence__not_practice check (is_held_out or source_kind in ('rubric_score', 'contribute_artefact')),
  -- Contribute only through a reviewed artefact (CPF rule 6).
  constraint ck_competency_evidence__contribute check (level_no < 4 or source_kind = 'contribute_artefact')
);
create unique index uq_competency_evidence__live
  on learning.competency_evidence (user_id, competency_code, level_no) where status <> 'superseded';
alter table learning.competency_evidence enable row level security;
alter table learning.competency_evidence force row level security;

alter table learning.quiz_attempts
  add column recheck_of uuid null references learning.competency_evidence(id) on delete set null;

create table learning.user_progress (
  user_id             uuid not null references account.users(id) on delete cascade,
  competency_code     text not null references content.competencies(code),
  confirmed_level_no  smallint not null default 0 check (confirmed_level_no between 0 and 4),
  partial_points      smallint not null default 0 check (partial_points between 0 and 24),
  dimension_score     smallint generated always as (confirmed_level_no * 25 + partial_points) stored,
  computed_at         timestamptz not null default now(),
  rule_version_id     uuid not null references content.scoring_rule_versions(id),
  primary key (user_id, competency_code),
  constraint ck_user_progress__contribute_full check (confirmed_level_no < 4 or partial_points = 0)
);
alter table learning.user_progress enable row level security;
alter table learning.user_progress force row level security;

create or replace function learning.user_progress_no_downgrade()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.confirmed_level_no < old.confirmed_level_no then
    raise exception 'no_downgrade: confirmed levels never decrease' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger tg_user_progress__no_downgrade
  before update on learning.user_progress
  for each row execute function learning.user_progress_no_downgrade();

create table learning.user_ranks (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references account.users(id) on delete cascade,
  rank_code              text not null references content.progression_levels(code),
  awarded_at             timestamptz not null default now(),
  rule_version_id        uuid not null references content.scoring_rule_versions(id),
  evidence_summary_json  jsonb not null default '{}'::jsonb,
  constraint uq_user_ranks__user_rank unique (user_id, rank_code)
);
alter table learning.user_ranks enable row level security;
alter table learning.user_ranks force row level security;
-- Ranks persist (CPF rule 7). DELETE stays possible for the erasure cascade.
create trigger tg_user_ranks__append_only
  before update on learning.user_ranks
  for each row execute function util.append_only();

create policy competency_evidence_select_own on learning.competency_evidence
  for select to authenticated using (user_id = (select auth.uid()));
create policy user_progress_select_own on learning.user_progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy user_ranks_select_own on learning.user_ranks
  for select to authenticated using (user_id = (select auth.uid()));
grant select on learning.competency_evidence, learning.user_progress, learning.user_ranks to authenticated;

-- ---------------------------------------------------------------------------
-- Reader functions
-- ---------------------------------------------------------------------------

-- Where a reader stands on one assessed check.
-- status: confirmed | attempt_limit | recheck_waiting | recheck_due | available
create or replace function learning.check_state(p_user_id uuid, p_quiz_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_quiz   content.quizzes%rowtype;
  v_ev     learning.competency_evidence%rowtype;
  v_used   integer;
  v_oldest timestamptz;
  v_status text;
begin
  select * into v_quiz from content.quizzes q where q.id = p_quiz_id;
  select * into v_ev from learning.competency_evidence e
   where e.user_id = p_user_id and e.competency_code = v_quiz.competency_code
     and e.level_no = v_quiz.level_no and e.status <> 'superseded';
  -- Every started attempt counts, so restarting cannot be used to see more questions.
  select pg_catalog.count(*), pg_catalog.min(a.started_at) into v_used, v_oldest
    from learning.quiz_attempts a
   where a.user_id = p_user_id and a.quiz_id = p_quiz_id
     and a.started_at > pg_catalog.now() - v_quiz.attempt_period;

  v_status := case
    when v_ev.status = 'confirmed' then 'confirmed'
    when v_used >= v_quiz.attempt_limit then 'attempt_limit'
    when v_ev.status = 'provisional' and v_ev.recheck_due_at > pg_catalog.now() then 'recheck_waiting'
    when v_ev.status = 'provisional' then 'recheck_due'
    else 'available' end;

  return pg_catalog.jsonb_build_object(
    'status', v_status,
    'recheck_due_at', case when v_ev.status = 'provisional' then v_ev.recheck_due_at end,
    'confirmed_at', v_ev.confirmed_at,
    'attempts_left', pg_catalog.greatest(v_quiz.attempt_limit - v_used, 0),
    'next_attempt_at', case when v_used >= v_quiz.attempt_limit then v_oldest + v_quiz.attempt_period end);
end;
$$;

-- Published assessed checks for anyone; with the caller's state when signed in.
create or replace function learning.assessed_checks()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_learner boolean := auth.uid() is not null and util.is_active_learner();
begin
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'slug', q.slug, 'title', q.title, 'description', q.description,
             'competency', q.competency_code, 'level_no', q.level_no, 'question_count', q.draw_count,
             'attempt_limit', q.attempt_limit,
             'attempt_period_hours', (extract(epoch from q.attempt_period) / 3600)::integer,
             'state', case when v_learner then learning.check_state(v_uid, q.id) end)
           order by c.display_order, q.level_no, q.slug)
      from content.quizzes q
      join content.competencies c on c.code = q.competency_code
     where q.purpose = 'retrieval_check' and q.status = 'published'), '[]'::jsonb);
end;
$$;

-- Starts an assessed check: questions drawn from the held-out bank, unseen ones first, without
-- keys. A due re-check is recorded on the attempt.
create or replace function learning.start_assessed_attempt(p_quiz_slug text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := learning.assert_learner();
  v_quiz    content.quizzes%rowtype;
  v_state   jsonb;
  v_recheck uuid;
  v_items   uuid[];
  v_attempt uuid;
begin
  select * into v_quiz from content.quizzes q
   where q.slug = pg_catalog.btrim(coalesce(p_quiz_slug, ''))
     and q.purpose = 'retrieval_check' and q.status = 'published';
  if not found then
    raise exception 'quiz_not_found: this check is not published' using errcode = 'P0002';
  end if;

  -- Serialise starts per reader and check, so limits cannot be raced.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text || v_quiz.id::text, 0));
  v_state := learning.check_state(v_uid, v_quiz.id);
  case v_state ->> 'status'
    when 'confirmed' then
      raise exception 'already_confirmed: this level is already confirmed' using errcode = '22023';
    when 'attempt_limit' then
      raise exception 'attempt_limit: no attempts left until %', v_state ->> 'next_attempt_at' using errcode = '53400';
    when 'recheck_waiting' then
      raise exception 'recheck_not_due: the re-check opens at %', v_state ->> 'recheck_due_at' using errcode = '22023';
    when 'recheck_due' then
      select e.id into v_recheck from learning.competency_evidence e
       where e.user_id = v_uid and e.competency_code = v_quiz.competency_code
         and e.level_no = v_quiz.level_no and e.status = 'provisional';
    else
      v_recheck := null;
  end case;

  select pg_catalog.array_agg(x.id) into v_items
    from (select q.id
            from content.questions q
           where q.quiz_id = v_quiz.id and q.retired_at is null and q.is_held_out
           order by exists (select 1 from learning.quiz_answers a
                             where a.user_id = v_uid and a.question_id = q.id), pg_catalog.random()
           limit v_quiz.draw_count) x;
  if coalesce(pg_catalog.cardinality(v_items), 0) < v_quiz.draw_count then
    raise exception 'quiz_not_found: this check does not have enough questions' using errcode = 'P0002';
  end if;

  update learning.quiz_attempts a set status = 'void'
   where a.user_id = v_uid and a.quiz_id = v_quiz.id and a.status = 'in_progress';
  insert into learning.quiz_attempts (user_id, quiz_id, purpose, served_item_ids, scoring_rule_version_id, recheck_of)
  values (v_uid, v_quiz.id, v_quiz.purpose, v_items, v_quiz.scoring_rule_version_id, v_recheck)
  returning id into v_attempt;

  return pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt, 'quiz_slug', v_quiz.slug, 'is_recheck', v_recheck is not null,
    'questions', content.quiz_items_public(v_items));
end;
$$;

-- Practice record: practice quizzes only.
create or replace function learning.my_practice_record()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := learning.assert_learner();
begin
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'quiz_slug', x.slug, 'title', x.title, 'lesson_path', x.lesson_path,
             'last_practised_at', x.scored_at,
             'correct', (x.score_summary_json ->> 'correct')::integer,
             'total', (x.score_summary_json ->> 'total')::integer)
           order by x.slug)
      from (select distinct on (q.id) q.slug, q.title, q.lesson_path, a.scored_at, a.score_summary_json
              from learning.quiz_attempts a
              join content.quizzes q on q.id = a.quiz_id
             where a.user_id = v_uid and a.status = 'scored' and a.purpose = 'practice'
             order by q.id, a.scored_at desc) x), '[]'::jsonb);
end;
$$;

-- The reader's own levels, pending re-checks and ranks (PRF-01). Private.
create or replace function learning.my_progress()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := learning.assert_learner();
begin
  return pg_catalog.jsonb_build_object(
    'competencies', (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', c.code, 'name', c.name,
               'confirmed_level_no', coalesce(p.confirmed_level_no, 0),
               'pending', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'level_no', e.level_no, 'recheck_due_at', e.recheck_due_at) order by e.level_no)
                   from learning.competency_evidence e
                  where e.user_id = v_uid and e.competency_code = c.code and e.status = 'provisional'), '[]'::jsonb))
             order by c.display_order)
        from content.competencies c
        left join learning.user_progress p on p.user_id = v_uid and p.competency_code = c.code),
    'ranks', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', r.rank_code, 'level_no', l.level_no, 'name', l.name, 'awarded_at', r.awarded_at)
             order by l.level_no)
        from learning.user_ranks r
        join content.progression_levels l on l.code = r.rank_code
       where r.user_id = v_uid), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Scoring service (ADR-010): bundle, result, progression
-- ---------------------------------------------------------------------------
create or replace function learning.get_scoring_bundle(p_kind text, p_attempt_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_attempt learning.quiz_attempts%rowtype;
  v_rule    content.scoring_rule_versions%rowtype;
  v_quiz    content.quizzes%rowtype;
begin
  if p_kind is distinct from 'quiz' then
    raise exception 'unsupported_kind: only quiz attempts are scored in this version' using errcode = '22023';
  end if;
  select * into v_attempt from learning.quiz_attempts a
   where a.id = p_attempt_id and a.user_id = p_user_id;
  if not found then
    raise exception 'attempt_not_found: no such attempt for this account' using errcode = 'P0002';
  end if;
  if v_attempt.status not in ('submitted', 'scored') then
    raise exception 'attempt_not_submitted: the attempt has no answers yet' using errcode = '22023';
  end if;
  if exists (select 1 from learning.quiz_answers ans
               join content.questions q on q.id = ans.question_id
              where ans.attempt_id = v_attempt.id and q.item_version <> ans.item_version) then
    raise exception 'item_changed: a question changed after it was answered' using errcode = '22023';
  end if;
  select * into v_rule from content.scoring_rule_versions r where r.id = v_attempt.scoring_rule_version_id;
  select * into v_quiz from content.quizzes q where q.id = v_attempt.quiz_id;

  return pg_catalog.jsonb_build_object(
    'kind', 'quiz',
    'attempt_id', v_attempt.id,
    'purpose', v_attempt.purpose,
    'status', v_attempt.status,
    'competency', v_quiz.competency_code,
    'level_no', v_quiz.level_no,
    'is_recheck', v_attempt.recheck_of is not null,
    'rule', pg_catalog.jsonb_build_object(
      'id', v_rule.id, 'family', v_rule.rule_family, 'version', v_rule.version, 'rules', v_rule.rules_json),
    'answers', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'question_id', ans.question_id,
               'item_version', ans.item_version,
               'selected_option_ids', pg_catalog.to_jsonb(ans.selected_option_ids),
               'correct_option_ids', coalesce((
                 select pg_catalog.jsonb_agg(o.id order by o.id)
                   from content.question_options o
                  where o.question_id = ans.question_id and o.is_correct), '[]'::jsonb))
             order by ans.question_id)
        from learning.quiz_answers ans
       where ans.attempt_id = v_attempt.id), '[]'::jsonb));
end;
$$;

-- p_result = {"answers": [{question_id, is_correct}], "outcome": {"passed": bool}} (outcome for
-- assessed checks only). Assessed checks: a pass creates provisional evidence with a re-check
-- date, or confirms the evidence a due re-check was for. The database refuses a pass that the
-- stored answers and the pinned pass ratio do not support. Re-applying is a no-op.
create or replace function learning.apply_score_result(
  p_kind text, p_attempt_id uuid, p_rule_version_id uuid, p_result jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt  learning.quiz_attempts%rowtype;
  v_quiz     content.quizzes%rowtype;
  v_rules    jsonb;
  v_entry    jsonb;
  v_n        integer;
  v_summary  jsonb;
  v_passed   boolean;
  v_due      timestamptz;
  v_confirmed boolean := false;
begin
  if p_kind is distinct from 'quiz' then
    raise exception 'unsupported_kind: only quiz attempts are scored in this version' using errcode = '22023';
  end if;
  select * into v_attempt from learning.quiz_attempts a where a.id = p_attempt_id for update;
  if not found then
    raise exception 'attempt_not_found: no such attempt' using errcode = 'P0002';
  end if;
  if v_attempt.scoring_rule_version_id is distinct from p_rule_version_id then
    raise exception 'rule_version_mismatch: the attempt is pinned to another rule version' using errcode = '22023';
  end if;
  if v_attempt.status = 'scored' then
    return v_attempt.score_summary_json || pg_catalog.jsonb_build_object('attempt_id', v_attempt.id);
  end if;
  if v_attempt.status <> 'submitted' then
    raise exception 'attempt_not_submitted: the attempt has no answers yet' using errcode = '22023';
  end if;
  select * into v_quiz from content.quizzes q where q.id = v_attempt.quiz_id;
  select r.rules_json into v_rules from content.scoring_rule_versions r where r.id = v_attempt.scoring_rule_version_id;

  select pg_catalog.count(*) into v_n from learning.quiz_answers ans where ans.attempt_id = v_attempt.id;
  if p_result is null or pg_catalog.jsonb_typeof(p_result -> 'answers') is distinct from 'array'
     or pg_catalog.jsonb_array_length(p_result -> 'answers') <> v_n then
    raise exception 'invalid_result: one result per stored answer is required' using errcode = '22023';
  end if;
  if v_attempt.purpose = 'retrieval_check'
     and pg_catalog.jsonb_typeof(p_result -> 'outcome' -> 'passed') is distinct from 'boolean' then
    raise exception 'invalid_result: an assessed check needs outcome.passed' using errcode = '22023';
  end if;
  for v_entry in select x from pg_catalog.jsonb_array_elements(p_result -> 'answers') x loop
    if pg_catalog.jsonb_typeof(v_entry -> 'is_correct') is distinct from 'boolean' then
      raise exception 'invalid_result: is_correct must be true or false' using errcode = '22023';
    end if;
    update learning.quiz_answers ans
       set is_correct = (v_entry ->> 'is_correct')::boolean, scored_at = pg_catalog.now()
     where ans.attempt_id = v_attempt.id
       and ans.question_id = (v_entry ->> 'question_id')::uuid
       and ans.is_correct is null;
    if not found then
      raise exception 'invalid_result: a result does not match a stored answer' using errcode = '22023';
    end if;
  end loop;

  select pg_catalog.jsonb_build_object(
           'correct', pg_catalog.count(*) filter (where ans.is_correct),
           'total', pg_catalog.count(*))
    into v_summary
    from learning.quiz_answers ans
   where ans.attempt_id = v_attempt.id;

  if v_attempt.purpose = 'retrieval_check' then
    v_passed := (p_result -> 'outcome' ->> 'passed')::boolean;
    if v_passed and (v_summary ->> 'correct')::numeric < (v_summary ->> 'total')::numeric * (v_rules ->> 'pass_ratio')::numeric then
      raise exception 'invalid_result: the answers do not reach the pass mark' using errcode = '22023';
    end if;
    if v_passed and v_attempt.recheck_of is not null then
      update learning.competency_evidence e
         set status = 'confirmed', confirmed_at = pg_catalog.now()
       where e.id = v_attempt.recheck_of and e.status = 'provisional' and e.recheck_due_at <= pg_catalog.now();
      v_confirmed := found;
    elsif v_passed and not exists (
        select 1 from learning.competency_evidence e
         where e.user_id = v_attempt.user_id and e.competency_code = v_quiz.competency_code
           and e.level_no = v_quiz.level_no and e.status <> 'superseded') then
      v_due := pg_catalog.now() + pg_catalog.make_interval(days => coalesce((v_rules ->> 'recheck_days')::integer, 7));
      insert into learning.competency_evidence
        (user_id, competency_code, level_no, source_kind, source_id, is_held_out, scoring_rule_version_id,
         status, recheck_due_at)
      values
        (v_attempt.user_id, v_quiz.competency_code, v_quiz.level_no, 'quiz_answer', v_attempt.id, true,
         v_attempt.scoring_rule_version_id, 'provisional', v_due);
    end if;
    v_summary := v_summary || pg_catalog.jsonb_build_object(
      'passed', v_passed, 'is_recheck', v_attempt.recheck_of is not null, 'confirmed', v_confirmed,
      'recheck_due_at', v_due);
  end if;

  update learning.quiz_attempts a
     set status = 'scored', scored_at = pg_catalog.now(), score_summary_json = v_summary
   where a.id = v_attempt.id;

  return v_summary || pg_catalog.jsonb_build_object('attempt_id', v_attempt.id);
exception
  when invalid_text_representation then
    raise exception 'invalid_result: question ids must be UUIDs' using errcode = '22023';
end;
$$;

-- Everything the progression rules need for one reader.
create or replace function learning.get_progression_bundle(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_rule content.scoring_rule_versions%rowtype;
begin
  if not exists (select 1 from account.users u where u.id = p_user_id) then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  select * into v_rule from content.scoring_rule_versions r
   where r.rule_family = 'progression' and r.retired_at is null
   order by r.effective_from desc limit 1;
  return pg_catalog.jsonb_build_object(
    'user_id', p_user_id,
    'rule', pg_catalog.jsonb_build_object('id', v_rule.id, 'version', v_rule.version, 'rules', v_rule.rules_json),
    -- Entry rank: the account exists and the reader has saved at least one check.
    'orientation_started', exists (select 1 from learning.quiz_attempts a
                                    where a.user_id = p_user_id and a.status = 'scored'),
    'previous_rank_level_no', coalesce((
      select pg_catalog.max(l.level_no) from learning.user_ranks r
        join content.progression_levels l on l.code = r.rank_code
       where r.user_id = p_user_id), 0),
    'previous_levels', coalesce((
      select pg_catalog.jsonb_object_agg(p.competency_code, p.confirmed_level_no)
        from learning.user_progress p where p.user_id = p_user_id), '{}'::jsonb),
    'evidence', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'competency', e.competency_code, 'level_no', e.level_no, 'source_kind', e.source_kind,
               'is_held_out', e.is_held_out, 'status', e.status) order by e.created_at)
        from learning.competency_evidence e
       where e.user_id = p_user_id and e.status <> 'superseded'), '[]'::jsonb));
end;
$$;

-- Writes levels and new ranks computed by @platform/scoring.
-- p_result = {"levels": {competency: 0..4}, "newly_awarded": [rank codes, in order]}.
-- Guards: every competency present; no level above the confirmed held-out (or rubric / artefact)
-- evidence; never lower than before; new ranks consecutive above the current one.
create or replace function learning.apply_progression(p_user_id uuid, p_rule_version_id uuid, p_result jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_c       record;
  v_level   integer;
  v_max     integer;
  v_current integer;
  v_code    text;
  v_no      integer;
begin
  if not exists (select 1 from content.scoring_rule_versions r
                  where r.id = p_rule_version_id and r.rule_family = 'progression') then
    raise exception 'invalid_result: not a progression rule version' using errcode = '22023';
  end if;
  if not exists (select 1 from account.users u where u.id = p_user_id) then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if p_result is null or pg_catalog.jsonb_typeof(p_result -> 'levels') is distinct from 'object'
     or pg_catalog.jsonb_typeof(p_result -> 'newly_awarded') is distinct from 'array' then
    raise exception 'invalid_result: expected levels and newly_awarded' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('progression:' || p_user_id::text, 0));

  for v_c in select c.code from content.competencies c loop
    if pg_catalog.jsonb_typeof(p_result -> 'levels' -> v_c.code) is distinct from 'number' then
      raise exception 'invalid_result: a level is missing for %', v_c.code using errcode = '22023';
    end if;
    v_level := (p_result -> 'levels' ->> v_c.code)::integer;
    select coalesce(pg_catalog.max(e.level_no), 0) into v_max
      from learning.competency_evidence e
     where e.user_id = p_user_id and e.competency_code = v_c.code and e.status = 'confirmed'
       and (e.is_held_out or e.source_kind in ('rubric_score', 'contribute_artefact'));
    if v_level < 0 or v_level > v_max then
      raise exception 'invalid_result: level % for % is not supported by confirmed evidence', v_level, v_c.code
        using errcode = '22023';
    end if;
    insert into learning.user_progress (user_id, competency_code, confirmed_level_no, computed_at, rule_version_id)
    values (p_user_id, v_c.code, v_level, pg_catalog.now(), p_rule_version_id)
    on conflict (user_id, competency_code) do update
      set confirmed_level_no = pg_catalog.greatest(learning.user_progress.confirmed_level_no, excluded.confirmed_level_no),
          computed_at = excluded.computed_at, rule_version_id = excluded.rule_version_id;
  end loop;

  select coalesce(pg_catalog.max(l.level_no), 0) into v_current
    from learning.user_ranks r join content.progression_levels l on l.code = r.rank_code
   where r.user_id = p_user_id;
  for v_code in select x from pg_catalog.jsonb_array_elements_text(p_result -> 'newly_awarded') x loop
    select l.level_no into v_no from content.progression_levels l where l.code = v_code;
    if v_no is null or v_no <> v_current + 1 then
      raise exception 'invalid_result: ranks must be awarded in order' using errcode = '22023';
    end if;
    insert into learning.user_ranks (user_id, rank_code, rule_version_id, evidence_summary_json)
    values (p_user_id, v_code, p_rule_version_id, pg_catalog.jsonb_build_object('levels', p_result -> 'levels'));
    v_current := v_no;
  end loop;

  return pg_catalog.jsonb_build_object('rank_level_no', v_current);
end;
$$;

-- ---------------------------------------------------------------------------
-- Studio: question upsert shared by practice and assessed imports
-- ---------------------------------------------------------------------------
create or replace function content.upsert_quiz_questions(p_quiz_id uuid, p_questions jsonb, p_held_out boolean)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_question  jsonb;
  v_option    jsonb;
  v_qid       uuid;
  v_keys      text[] := '{}';
  v_old       jsonb;
  v_new       jsonb;
  v_order     integer := 0;
  v_opt_order bigint;
begin
  for v_question in select x from pg_catalog.jsonb_array_elements(p_questions) x loop
    v_order := v_order + 1;
    if pg_catalog.jsonb_typeof(v_question -> 'options') is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_question -> 'options') not between 2 and 10
       or not exists (select 1 from pg_catalog.jsonb_array_elements(v_question -> 'options') o
                       where o -> 'is_correct' = 'true'::jsonb)
       or exists (select 1 from pg_catalog.jsonb_array_elements(v_question -> 'options') o
                   where pg_catalog.jsonb_typeof(o -> 'is_correct') is distinct from 'boolean') then
      raise exception 'invalid_quiz_import: each question needs 2 to 10 options and at least one correct option'
        using errcode = '22023';
    end if;
    if (v_question ->> 'item_key') = any (v_keys) then
      raise exception 'invalid_quiz_import: question keys must be unique within a quiz' using errcode = '22023';
    end if;
    v_keys := v_keys || (v_question ->> 'item_key');

    v_qid := null;
    v_old := null;
    select q.id, pg_catalog.jsonb_build_object('stem', q.stem, 'explanation', q.explanation, 'options',
             (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                       'option_key', o.option_key, 'text', o.option_text, 'is_correct', o.is_correct)
                     order by o.display_order, o.option_key), '[]'::jsonb)
                from content.question_options o where o.question_id = q.id))
      into v_qid, v_old
      from content.questions q
     where q.quiz_id = p_quiz_id and q.item_key = v_question ->> 'item_key';
    v_new := pg_catalog.jsonb_build_object(
      'stem', pg_catalog.btrim(v_question ->> 'stem'),
      'explanation', pg_catalog.btrim(v_question ->> 'explanation'),
      'options', (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                           'option_key', o ->> 'option_key', 'text', pg_catalog.btrim(o ->> 'text'),
                           'is_correct', (o ->> 'is_correct')::boolean) order by i)
                    from pg_catalog.jsonb_array_elements(v_question -> 'options') with ordinality as y(o, i)));

    if v_qid is null then
      insert into content.questions (quiz_id, item_key, stem, explanation, display_order, is_held_out)
      values (p_quiz_id, v_question ->> 'item_key', v_new ->> 'stem', v_new ->> 'explanation', v_order, p_held_out)
      returning id into v_qid;
    else
      update content.questions q
         set stem = v_new ->> 'stem', explanation = v_new ->> 'explanation', display_order = v_order,
             retired_at = null, is_held_out = p_held_out,
             item_version = q.item_version + case when v_old = v_new then 0 else 1 end
       where q.id = v_qid;
    end if;

    if v_old is distinct from v_new then
      delete from content.question_options o
       where o.question_id = v_qid
         and not (o.option_key = any (select y ->> 'option_key'
                                        from pg_catalog.jsonb_array_elements(v_question -> 'options') y));
      for v_option, v_opt_order in
        select y.o, y.i from pg_catalog.jsonb_array_elements(v_question -> 'options') with ordinality as y(o, i)
      loop
        insert into content.question_options (question_id, option_key, option_text, is_correct, display_order)
        values (v_qid, v_option ->> 'option_key', pg_catalog.btrim(v_option ->> 'text'),
                (v_option ->> 'is_correct')::boolean, v_opt_order)
        on conflict (question_id, option_key) do update
          set option_text = excluded.option_text, is_correct = excluded.is_correct,
              display_order = excluded.display_order;
      end loop;
    end if;
  end loop;

  update content.questions q set retired_at = pg_catalog.now()
   where q.quiz_id = p_quiz_id and q.retired_at is null and not (q.item_key = any (v_keys));
  return v_order;
end;
$$;

-- Same behaviour as before, now through the shared helper.
create or replace function content.import_practice_quizzes(p_import jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := editorial.assert_editor();
  v_rule    uuid;
  v_quiz    jsonb;
  v_quiz_id uuid;
  v_n       integer := 0;
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: publishing lesson checks needs a senior editor or admin' using errcode = '42501';
  end if;
  if p_import is null or pg_catalog.jsonb_typeof(p_import -> 'quizzes') is distinct from 'array'
     or pg_catalog.jsonb_array_length(p_import -> 'quizzes') not between 1 and 50
     or pg_catalog.octet_length(p_import::text) > 1000000 then
    raise exception 'invalid_quiz_import: expected {"quizzes": [...]} with 1 to 50 quizzes' using errcode = '22023';
  end if;
  select r.id into v_rule from content.scoring_rule_versions r
   where r.rule_family = 'quiz_keyed' and r.version = 'quiz-keyed-v1';

  for v_quiz in select x from pg_catalog.jsonb_array_elements(p_import -> 'quizzes') x loop
    if pg_catalog.jsonb_typeof(v_quiz -> 'questions') is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_quiz -> 'questions') not between 1 and 50 then
      raise exception 'invalid_quiz_import: each quiz needs 1 to 50 questions' using errcode = '22023';
    end if;
    if exists (select 1 from content.quizzes q where q.slug = v_quiz ->> 'slug' and q.purpose <> 'practice') then
      raise exception 'invalid_quiz_import: that slug belongs to an assessed check' using errcode = '22023';
    end if;
    insert into content.quizzes (slug, title, purpose, lesson_path, source_hash, scoring_rule_version_id,
                                 status, updated_at, updated_by)
    values (v_quiz ->> 'slug', pg_catalog.btrim(v_quiz ->> 'title'), 'practice', v_quiz ->> 'lesson_path',
            v_quiz ->> 'source_hash', v_rule, 'published', pg_catalog.now(), v_actor)
    on conflict (slug) do update
      set title = excluded.title, lesson_path = excluded.lesson_path, source_hash = excluded.source_hash,
          status = 'published', updated_at = excluded.updated_at, updated_by = excluded.updated_by
    returning id into v_quiz_id;
    perform content.upsert_quiz_questions(v_quiz_id, v_quiz -> 'questions', false);
    v_n := v_n + 1;
  end loop;
  return v_n;
exception
  when check_violation or not_null_violation then
    raise exception 'invalid_quiz_import: a slug, key, title, path, hash or text is not valid' using errcode = '22023';
  when unique_violation then
    raise exception 'invalid_quiz_import: option keys must be unique within a question' using errcode = '22023';
end;
$$;

-- Assessed checks from the private content repository (senior editor or admin).
-- p_import = {"checks": [{slug, title, description?, competency, level, draw_count,
--             attempt_limit? (3), attempt_period_hours? (24), questions: [...]}]}
-- The bank must hold at least twice draw_count questions, so a re-check can use unseen ones.
create or replace function content.import_assessed_checks(p_import jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := editorial.assert_editor();
  v_rule    uuid;
  v_check   jsonb;
  v_quiz_id uuid;
  v_draw    integer;
  v_n       integer := 0;
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: publishing assessed checks needs a senior editor or admin' using errcode = '42501';
  end if;
  if p_import is null or pg_catalog.jsonb_typeof(p_import -> 'checks') is distinct from 'array'
     or pg_catalog.jsonb_array_length(p_import -> 'checks') not between 1 and 50
     or pg_catalog.octet_length(p_import::text) > 2000000 then
    raise exception 'invalid_quiz_import: expected {"checks": [...]} with 1 to 50 checks' using errcode = '22023';
  end if;
  select r.id into v_rule from content.scoring_rule_versions r
   where r.rule_family = 'quiz_keyed' and r.version = 'quiz-held-out-v1';

  for v_check in select x from pg_catalog.jsonb_array_elements(p_import -> 'checks') x loop
    v_draw := (v_check ->> 'draw_count')::integer;
    if v_draw is null or pg_catalog.jsonb_typeof(v_check -> 'questions') is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_check -> 'questions') < 2 * v_draw
       or pg_catalog.jsonb_array_length(v_check -> 'questions') > 200 then
      raise exception 'invalid_quiz_import: each check needs a bank of at least twice draw_count questions (at most 200)'
        using errcode = '22023';
    end if;
    if exists (select 1 from content.quizzes q where q.slug = v_check ->> 'slug' and q.purpose <> 'retrieval_check') then
      raise exception 'invalid_quiz_import: that slug belongs to a lesson check' using errcode = '22023';
    end if;
    insert into content.quizzes (slug, title, description, purpose, competency_code, level_no, draw_count,
                                 attempt_limit, attempt_period, scoring_rule_version_id, status, updated_at, updated_by)
    values (v_check ->> 'slug', pg_catalog.btrim(v_check ->> 'title'), nullif(pg_catalog.btrim(v_check ->> 'description'), ''),
            'retrieval_check', v_check ->> 'competency', (v_check ->> 'level')::smallint, v_draw,
            coalesce((v_check ->> 'attempt_limit')::smallint, 3),
            pg_catalog.make_interval(hours => coalesce((v_check ->> 'attempt_period_hours')::integer, 24)),
            v_rule, 'published', pg_catalog.now(), v_actor)
    on conflict (slug) do update
      set title = excluded.title, description = excluded.description, competency_code = excluded.competency_code,
          level_no = excluded.level_no, draw_count = excluded.draw_count, attempt_limit = excluded.attempt_limit,
          attempt_period = excluded.attempt_period, status = 'published',
          updated_at = excluded.updated_at, updated_by = excluded.updated_by
    returning id into v_quiz_id;
    perform content.upsert_quiz_questions(v_quiz_id, v_check -> 'questions', true);
    v_n := v_n + 1;
  end loop;
  return v_n;
exception
  when check_violation or not_null_violation or foreign_key_violation then
    raise exception 'invalid_quiz_import: a slug, competency, level, count, key or text is not valid' using errcode = '22023';
  when unique_violation then
    raise exception 'invalid_quiz_import: option keys must be unique within a question' using errcode = '22023';
  when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'invalid_quiz_import: level, draw_count, attempt_limit and attempt_period_hours must be whole numbers'
      using errcode = '22023';
end;
$$;

create or replace function content.studio_practice_quizzes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'slug', q.slug, 'title', q.title, 'status', q.status, 'lesson_path', q.lesson_path,
             'source_hash', q.source_hash, 'updated_at', q.updated_at,
             'question_count', (select pg_catalog.count(*) from content.questions x
                                 where x.quiz_id = q.id and x.retired_at is null))
           order by q.lesson_path, q.slug)
      from content.quizzes q
     where q.purpose = 'practice'), '[]'::jsonb);
end;
$$;

-- Assessed checks for editors: settings and bank sizes. Questions stay in the private repository.
create or replace function content.studio_assessed_checks()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'slug', q.slug, 'title', q.title, 'status', q.status, 'competency', q.competency_code,
             'level_no', q.level_no, 'draw_count', q.draw_count, 'attempt_limit', q.attempt_limit,
             'attempt_period_hours', (extract(epoch from q.attempt_period) / 3600)::integer,
             'bank_size', (select pg_catalog.count(*) from content.questions x
                            where x.quiz_id = q.id and x.retired_at is null and x.is_held_out),
             'updated_at', q.updated_at)
           order by c.display_order, q.level_no, q.slug)
      from content.quizzes q
      join content.competencies c on c.code = q.competency_code
     where q.purpose = 'retrieval_check'), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Export: add levels, evidence and ranks (PRF-04)
-- ---------------------------------------------------------------------------
alter function account.export_my_data() rename to export_my_data_base;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_base();
  v_uid uuid := auth.uid();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'levels', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'competency', p.competency_code, 'confirmed_level_no', p.confirmed_level_no,
               'computed_at', p.computed_at) order by p.competency_code)
        from learning.user_progress p where p.user_id = v_uid), '[]'::jsonb),
    'competency_evidence', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'competency', e.competency_code, 'level_no', e.level_no, 'status', e.status,
               'created_at', e.created_at, 'recheck_due_at', e.recheck_due_at, 'confirmed_at', e.confirmed_at)
             order by e.created_at)
        from learning.competency_evidence e where e.user_id = v_uid), '[]'::jsonb),
    'ranks', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('rank', r.rank_code, 'awarded_at', r.awarded_at)
             order by r.awarded_at)
        from learning.user_ranks r where r.user_id = v_uid), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Public wrappers and grants
-- ---------------------------------------------------------------------------
create or replace function public.assessed_checks()
returns jsonb language sql stable security definer set search_path = ''
as $$ select learning.assessed_checks(); $$;

create or replace function public.start_assessed_attempt(p_quiz_slug text)
returns jsonb language sql volatile security definer set search_path = ''
as $$ select learning.start_assessed_attempt(p_quiz_slug); $$;

create or replace function public.my_progress()
returns jsonb language sql stable security definer set search_path = ''
as $$ select learning.my_progress(); $$;

create or replace function public.studio_assessed_checks()
returns jsonb language sql stable security definer set search_path = ''
as $$ select content.studio_assessed_checks(); $$;

create or replace function public.studio_import_assessed_checks(p_import jsonb)
returns integer language sql volatile security definer set search_path = ''
as $$ select content.import_assessed_checks(p_import); $$;

revoke all on function learning.user_progress_no_downgrade() from public, anon, authenticated;
revoke all on function learning.check_state(uuid, uuid) from public, anon, authenticated;
revoke all on function learning.assessed_checks() from public, anon, authenticated;
revoke all on function learning.start_assessed_attempt(text) from public, anon, authenticated;
revoke all on function learning.my_practice_record() from public, anon, authenticated;
revoke all on function learning.my_progress() from public, anon, authenticated;
revoke all on function learning.get_scoring_bundle(text, uuid, uuid) from public, anon, authenticated;
revoke all on function learning.apply_score_result(text, uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function learning.get_progression_bundle(uuid) from public, anon, authenticated;
revoke all on function learning.apply_progression(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function content.upsert_quiz_questions(uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function content.import_practice_quizzes(jsonb) from public, anon, authenticated;
revoke all on function content.import_assessed_checks(jsonb) from public, anon, authenticated;
revoke all on function content.studio_practice_quizzes() from public, anon, authenticated;
revoke all on function content.studio_assessed_checks() from public, anon, authenticated;
revoke all on function account.export_my_data_base() from public, anon, authenticated;
revoke all on function account.export_my_data() from public, anon, authenticated;
revoke all on function public.assessed_checks() from public, anon, authenticated;
revoke all on function public.start_assessed_attempt(text) from public, anon, authenticated;
revoke all on function public.my_progress() from public, anon, authenticated;
revoke all on function public.studio_assessed_checks() from public, anon, authenticated;
revoke all on function public.studio_import_assessed_checks(jsonb) from public, anon, authenticated;

grant execute on function public.assessed_checks() to anon, authenticated;
grant execute on function public.start_assessed_attempt(text) to authenticated;
grant execute on function public.my_progress() to authenticated;
grant execute on function public.studio_assessed_checks() to authenticated;
grant execute on function public.studio_import_assessed_checks(jsonb) to authenticated;

grant execute on function learning.get_scoring_bundle(text, uuid, uuid) to scoring_service;
grant execute on function learning.apply_score_result(text, uuid, uuid, jsonb) to scoring_service;
grant execute on function learning.get_progression_bundle(uuid) to scoring_service;
grant execute on function learning.apply_progression(uuid, uuid, jsonb) to scoring_service;
