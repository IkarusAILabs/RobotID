-- RobotID Phase 4 (immersive_redesign.md §5), increment 1: practice quizzes scored server-side.
--
-- * Lesson checks ("Check what you remember") become practice quizzes. A senior editor publishes
--   them from the Studio; answer keys stay in content.question_options, which no client role can
--   read (database_design.md §9.2: practice items are served without `is_correct`).
-- * A signed-in reader may save their answers. learning.start_practice_attempt and
--   learning.submit_quiz_attempt record what was served and answered; no score is accepted from
--   the client.
-- * Scoring runs in the `score-attempt` Edge Function (ADR-010) as the scoring_service role, the
--   only role that may read answer keys (learning.get_scoring_bundle) and write results
--   (learning.apply_score_result).
-- * Practice gives feedback only and never creates competency evidence (CPF rule 3), so this
--   increment adds no evidence, progress, rank or badge tables. Held-out item banks, evidence and
--   progression arrive with the Academy item banks (EP-20, EP-21).
-- * Readers see only their own record (learning.my_practice_record); staff see no learner rows.

create type content.quiz_purpose as enum ('practice', 'retrieval_check', 'pre_test', 'post_test');

-- ---------------------------------------------------------------------------
-- content.scoring_rule_versions (§7.10): which rule version scored an attempt
-- ---------------------------------------------------------------------------
create table content.scoring_rule_versions (
  id               uuid primary key default gen_random_uuid(),
  rule_family      text not null check (rule_family in ('quiz_keyed', 'case_structured', 'dn_challenge',
                                                          'progression', 'badge', 'special_achievement')),
  version          text not null check (version ~ '^[a-z0-9][a-z0-9.-]{0,39}$'),
  package_version  text not null check (package_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  rules_json       jsonb not null default '{}'::jsonb check (pg_catalog.jsonb_typeof(rules_json) = 'object'),
  effective_from   timestamptz not null default now(),
  retired_at       timestamptz null,
  created_at       timestamptz not null default now(),
  constraint uq_scoring_rule_versions__family_version unique (rule_family, version)
);
alter table content.scoring_rule_versions enable row level security;
alter table content.scoring_rule_versions force row level security;

-- Reference data the schema depends on (the FK from every quiz); matches
-- packages/scoring QUIZ_KEYED_RULE and SCORING_PACKAGE_VERSION.
insert into content.scoring_rule_versions (rule_family, version, package_version, rules_json) values
  ('quiz_keyed', 'quiz-keyed-v1', '0.1.0',
   '{"correctness": "exact_set_match", "practice_creates_evidence": false}'::jsonb);

-- ---------------------------------------------------------------------------
-- content.quizzes, content.questions, content.question_options (§7.10)
-- ---------------------------------------------------------------------------
create table content.quizzes (
  id                       uuid primary key default gen_random_uuid(),
  slug                     text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  title                    text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) between 3 and 200),
  purpose                  content.quiz_purpose not null default 'practice',
  -- The page the check belongs to, e.g. /ready/work/path/demo-or-deployment.
  lesson_path              text not null check (lesson_path ~ '^/[a-z0-9/-]{1,200}$'),
  -- sha256 of the question set as published on the site; saving is refused when the page
  -- and the published check differ (apps/web/lib/learning/practice.ts).
  source_hash              text not null check (source_hash ~ '^[0-9a-f]{64}$'),
  scoring_rule_version_id  uuid not null references content.scoring_rule_versions(id),
  status                   text not null default 'published' check (status in ('published', 'withdrawn')),
  updated_at               timestamptz not null default now(),
  updated_by               uuid null references account.users(id) on delete set null,
  -- Held-out quizzes need item banks and draw specs (§7.10); not in this increment.
  constraint ck_quizzes__practice_only check (purpose = 'practice')
);
alter table content.quizzes enable row level security;
alter table content.quizzes force row level security;

create table content.questions (
  id             uuid primary key default gen_random_uuid(),
  quiz_id        uuid not null references content.quizzes(id),
  item_key       text not null check (item_key ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  stem           text not null check (pg_catalog.char_length(pg_catalog.btrim(stem)) between 3 and 1000),
  explanation    text not null check (pg_catalog.char_length(pg_catalog.btrim(explanation)) between 3 and 2000),
  item_version   integer not null default 1 check (item_version >= 1),
  display_order  smallint not null default 0,
  retired_at     timestamptz null,
  constraint uq_questions__quiz_item unique (quiz_id, item_key)
);
alter table content.questions enable row level security;
alter table content.questions force row level security;

create table content.question_options (
  id             uuid primary key default gen_random_uuid(),
  question_id    uuid not null references content.questions(id) on delete cascade,
  option_key     text not null check (option_key ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  option_text    text not null check (pg_catalog.char_length(pg_catalog.btrim(option_text)) between 1 and 500),
  is_correct     boolean not null,
  display_order  smallint not null default 0,
  constraint uq_question_options__question_key unique (question_id, option_key)
);
alter table content.question_options enable row level security;
alter table content.question_options force row level security;
-- No grants and no policies on the four content tables: readers get questions without keys
-- through learning.start_practice_attempt, editors through content.studio_practice_quizzes.

-- ---------------------------------------------------------------------------
-- learning.quiz_attempts, learning.quiz_answers (§7.11)
-- ---------------------------------------------------------------------------
create table learning.quiz_attempts (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references account.users(id) on delete cascade,
  quiz_id                  uuid not null references content.quizzes(id),
  purpose                  content.quiz_purpose not null,
  served_item_ids          uuid[] not null check (pg_catalog.cardinality(served_item_ids) between 1 and 50),
  scoring_rule_version_id  uuid not null references content.scoring_rule_versions(id),
  status                   text not null default 'in_progress'
                             check (status in ('in_progress', 'submitted', 'scored', 'void')),
  started_at               timestamptz not null default now(),
  submitted_at             timestamptz null,
  scored_at                timestamptz null,
  score_summary_json       jsonb null,
  constraint ck_quiz_attempts__submitted check (status not in ('submitted', 'scored') or submitted_at is not null),
  constraint ck_quiz_attempts__scored check (
    (status = 'scored') = (scored_at is not null and score_summary_json is not null))
);
create index ix_quiz_attempts__user_quiz on learning.quiz_attempts (user_id, quiz_id, started_at desc);
alter table learning.quiz_attempts enable row level security;
alter table learning.quiz_attempts force row level security;

create table learning.quiz_answers (
  id                   uuid primary key default gen_random_uuid(),
  attempt_id           uuid not null references learning.quiz_attempts(id) on delete cascade,
  -- Denormalised for RLS (as rubric_scores, §7.11).
  user_id              uuid not null references account.users(id) on delete cascade,
  question_id          uuid not null references content.questions(id),
  item_version         integer not null,
  selected_option_ids  uuid[] not null check (pg_catalog.cardinality(selected_option_ids) between 1 and 10),
  is_correct           boolean null,
  scored_at            timestamptz null,
  constraint uq_quiz_answers__attempt_question unique (attempt_id, question_id),
  constraint ck_quiz_answers__scored check ((is_correct is null) = (scored_at is null))
);
create index ix_quiz_answers__user on learning.quiz_answers (user_id);
alter table learning.quiz_answers enable row level security;
alter table learning.quiz_answers force row level security;

-- S(O) only; no INSERT/UPDATE/DELETE for any client role (§9.2). Writes go through the
-- definer functions below.
create policy quiz_attempts_select_own on learning.quiz_attempts
  for select to authenticated using (user_id = (select auth.uid()));
create policy quiz_answers_select_own on learning.quiz_answers
  for select to authenticated using (user_id = (select auth.uid()));
grant select on learning.quiz_attempts, learning.quiz_answers to authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function learning.assert_learner()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not util.is_active_learner() then
    raise exception 'not_signed_in: saving practice needs an active, signed-in account' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

-- Questions and options of a quiz without answer keys, in display order.
create or replace function content.quiz_items_public(p_question_ids uuid[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'question_id', q.id,
           'item_key', q.item_key,
           'stem', q.stem,
           'options', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                                 'option_id', o.id, 'option_key', o.option_key, 'text', o.option_text)
                               order by o.display_order, o.option_key), '[]'::jsonb)
                         from content.question_options o
                        where o.question_id = q.id))
         order by q.display_order, q.item_key), '[]'::jsonb)
    from content.questions q
   where q.id = any (p_question_ids);
$$;

-- ---------------------------------------------------------------------------
-- Reader functions (§10.2)
-- ---------------------------------------------------------------------------

-- Starts a practice attempt on a published quiz. Refused when the page the reader answered
-- (p_source_hash) is not the version that was published. Earlier unfinished attempts on the same
-- quiz are voided. At most 30 attempts per account per hour (SEC-11).
create or replace function learning.start_practice_attempt(p_quiz_slug text, p_source_hash text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := learning.assert_learner();
  v_quiz    content.quizzes%rowtype;
  v_items   uuid[];
  v_attempt uuid;
begin
  select * into v_quiz from content.quizzes q
   where q.slug = pg_catalog.btrim(coalesce(p_quiz_slug, '')) and q.status = 'published';
  if not found then
    raise exception 'quiz_not_found: this check is not published' using errcode = 'P0002';
  end if;
  if v_quiz.source_hash is distinct from p_source_hash then
    raise exception 'quiz_out_of_date: the page and the published check differ' using errcode = '22023';
  end if;
  if (select pg_catalog.count(*) from learning.quiz_attempts a
       where a.user_id = v_uid and a.started_at > pg_catalog.now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited: too many saved attempts in the last hour' using errcode = '53400';
  end if;

  select pg_catalog.array_agg(q.id order by q.display_order, q.item_key) into v_items
    from content.questions q
   where q.quiz_id = v_quiz.id and q.retired_at is null;
  if v_items is null then
    raise exception 'quiz_not_found: this check has no questions' using errcode = 'P0002';
  end if;

  update learning.quiz_attempts a set status = 'void'
   where a.user_id = v_uid and a.quiz_id = v_quiz.id and a.status = 'in_progress';

  insert into learning.quiz_attempts (user_id, quiz_id, purpose, served_item_ids, scoring_rule_version_id)
  values (v_uid, v_quiz.id, v_quiz.purpose, v_items, v_quiz.scoring_rule_version_id)
  returning id into v_attempt;

  return pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt,
    'quiz_slug', v_quiz.slug,
    'questions', content.quiz_items_public(v_items));
end;
$$;

-- Stores the reader's answers. p_answers = [{question_id, selected_option_ids: [uuid, ...]}],
-- exactly one entry per served question. Scores nothing: the server action then asks the
-- score-attempt Edge Function to score the attempt.
create or replace function learning.submit_quiz_attempt(p_attempt_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := learning.assert_learner();
  v_attempt  learning.quiz_attempts%rowtype;
  v_answer   jsonb;
  v_qid      uuid;
  v_selected uuid[];
  v_seen     uuid[] := '{}';
  v_version  integer;
begin
  select * into v_attempt from learning.quiz_attempts a
   where a.id = p_attempt_id and a.user_id = v_uid
   for update;
  if not found then
    raise exception 'attempt_not_found: no such attempt for this account' using errcode = 'P0002';
  end if;
  if v_attempt.status <> 'in_progress' then
    raise exception 'attempt_closed: this attempt was already submitted' using errcode = '22023';
  end if;
  if p_answers is null or pg_catalog.jsonb_typeof(p_answers) <> 'array'
     or pg_catalog.jsonb_array_length(p_answers) <> pg_catalog.cardinality(v_attempt.served_item_ids) then
    raise exception 'invalid_answers: answer every question once' using errcode = '22023';
  end if;

  for v_answer in select x from pg_catalog.jsonb_array_elements(p_answers) x loop
    if pg_catalog.jsonb_typeof(v_answer) <> 'object'
       or pg_catalog.jsonb_typeof(v_answer -> 'selected_option_ids') is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_answer -> 'selected_option_ids') not between 1 and 10 then
      raise exception 'invalid_answers: each answer needs a question and at least one option' using errcode = '22023';
    end if;
    v_qid := (v_answer ->> 'question_id')::uuid;
    select pg_catalog.array_agg(distinct s::uuid) into v_selected
      from pg_catalog.jsonb_array_elements_text(v_answer -> 'selected_option_ids') s;

    if v_qid is null or not (v_qid = any (v_attempt.served_item_ids)) or v_qid = any (v_seen) then
      raise exception 'invalid_answers: an answer is for a question that was not served' using errcode = '22023';
    end if;
    if exists (select 1 from pg_catalog.unnest(v_selected) s(id)
                where not exists (select 1 from content.question_options o
                                   where o.id = s.id and o.question_id = v_qid)) then
      raise exception 'invalid_answers: an option does not belong to its question' using errcode = '22023';
    end if;
    v_seen := v_seen || v_qid;

    select q.item_version into v_version from content.questions q where q.id = v_qid;
    insert into learning.quiz_answers (attempt_id, user_id, question_id, item_version, selected_option_ids)
    values (v_attempt.id, v_uid, v_qid, v_version, v_selected);
  end loop;

  update learning.quiz_attempts a
     set status = 'submitted', submitted_at = pg_catalog.now()
   where a.id = v_attempt.id;

  return pg_catalog.jsonb_build_object('attempt_id', v_attempt.id, 'status', 'submitted');
exception
  when invalid_text_representation then
    raise exception 'invalid_answers: question and option ids must be UUIDs' using errcode = '22023';
end;
$$;

-- The reader's own latest scored result per practice quiz. Nothing about viewing or reading is
-- recorded anywhere; only answers the reader chose to save appear here.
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
             where a.user_id = v_uid and a.status = 'scored'
             order by q.id, a.scored_at desc) x), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Scoring service functions (§10.3; ADR-010). EXECUTE only for scoring_service.
-- ---------------------------------------------------------------------------

-- Everything the scoring package needs for one attempt, including answer keys. p_user_id comes
-- from the verified JWT in the Edge Function; an attempt of another account is not found.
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
  -- Keys are read as they stand now, so a question changed since the answer was stored
  -- cannot be scored against the new key.
  if exists (select 1 from learning.quiz_answers ans
               join content.questions q on q.id = ans.question_id
              where ans.attempt_id = v_attempt.id and q.item_version <> ans.item_version) then
    raise exception 'item_changed: a question changed after it was answered' using errcode = '22023';
  end if;
  select * into v_rule from content.scoring_rule_versions r where r.id = v_attempt.scoring_rule_version_id;

  return pg_catalog.jsonb_build_object(
    'kind', 'quiz',
    'attempt_id', v_attempt.id,
    'purpose', v_attempt.purpose,
    'status', v_attempt.status,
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

-- Writes a scoring result: p_result = {"answers": [{question_id, is_correct}]}, one entry per
-- stored answer. Marks the attempt scored and returns {attempt_id, correct, total}. Re-applying
-- with the same rule version is a no-op that returns the stored summary. Practice attempts write
-- no competency evidence (CPF rule 3).
create or replace function learning.apply_score_result(
  p_kind text, p_attempt_id uuid, p_rule_version_id uuid, p_result jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt learning.quiz_attempts%rowtype;
  v_entry   jsonb;
  v_n       integer;
  v_summary jsonb;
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

  select pg_catalog.count(*) into v_n from learning.quiz_answers ans where ans.attempt_id = v_attempt.id;
  if p_result is null or pg_catalog.jsonb_typeof(p_result -> 'answers') is distinct from 'array'
     or pg_catalog.jsonb_array_length(p_result -> 'answers') <> v_n then
    raise exception 'invalid_result: one result per stored answer is required' using errcode = '22023';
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

  update learning.quiz_attempts a
     set status = 'scored', scored_at = pg_catalog.now(), score_summary_json = v_summary
   where a.id = v_attempt.id;

  return v_summary || pg_catalog.jsonb_build_object('attempt_id', v_attempt.id);
exception
  when invalid_text_representation then
    raise exception 'invalid_result: question ids must be UUIDs' using errcode = '22023';
end;
$$;

-- ---------------------------------------------------------------------------
-- Studio functions
-- ---------------------------------------------------------------------------

-- Published checks with their questions and keys, for editors.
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
      from content.quizzes q), '[]'::jsonb);
end;
$$;

-- Publishes practice checks (senior editor or admin). Upserts by slug and item key; a question
-- whose wording, explanation or options change gets a new item_version; questions left out are
-- retired, not deleted, so saved answers keep their question. All or nothing.
-- p_import = {"quizzes": [{slug, title, lesson_path, source_hash,
--             questions: [{item_key, stem, explanation, options: [{option_key, text, is_correct}]}]}]}
create or replace function content.import_practice_quizzes(p_import jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor    uuid := editorial.assert_editor();
  v_rule     uuid;
  v_quiz     jsonb;
  v_question jsonb;
  v_option   jsonb;
  v_quiz_id  uuid;
  v_qid      uuid;
  v_keys     text[];
  v_old      jsonb;
  v_new      jsonb;
  v_order    integer;
  v_opt_order bigint;
  v_n        integer := 0;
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

    insert into content.quizzes (slug, title, purpose, lesson_path, source_hash, scoring_rule_version_id,
                                 status, updated_at, updated_by)
    values (v_quiz ->> 'slug', pg_catalog.btrim(v_quiz ->> 'title'), 'practice', v_quiz ->> 'lesson_path',
            v_quiz ->> 'source_hash', v_rule, 'published', pg_catalog.now(), v_actor)
    on conflict (slug) do update
      set title = excluded.title, lesson_path = excluded.lesson_path, source_hash = excluded.source_hash,
          status = 'published', updated_at = excluded.updated_at, updated_by = excluded.updated_by
    returning id into v_quiz_id;

    v_keys := '{}';
    v_order := 0;
    for v_question in select x from pg_catalog.jsonb_array_elements(v_quiz -> 'questions') x loop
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

      -- The question as it stands now and as imported, for change detection.
      select q.id, pg_catalog.jsonb_build_object('stem', q.stem, 'explanation', q.explanation, 'options',
               (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                         'option_key', o.option_key, 'text', o.option_text, 'is_correct', o.is_correct)
                       order by o.display_order, o.option_key), '[]'::jsonb)
                  from content.question_options o where o.question_id = q.id))
        into v_qid, v_old
        from content.questions q
       where q.quiz_id = v_quiz_id and q.item_key = v_question ->> 'item_key';
      v_new := pg_catalog.jsonb_build_object(
        'stem', pg_catalog.btrim(v_question ->> 'stem'),
        'explanation', pg_catalog.btrim(v_question ->> 'explanation'),
        'options', (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                             'option_key', o ->> 'option_key', 'text', pg_catalog.btrim(o ->> 'text'),
                             'is_correct', (o ->> 'is_correct')::boolean) order by i)
                      from pg_catalog.jsonb_array_elements(v_question -> 'options') with ordinality as y(o, i)));

      if v_qid is null then
        insert into content.questions (quiz_id, item_key, stem, explanation, display_order)
        values (v_quiz_id, v_question ->> 'item_key', v_new ->> 'stem', v_new ->> 'explanation', v_order)
        returning id into v_qid;
      else
        update content.questions q
           set stem = v_new ->> 'stem', explanation = v_new ->> 'explanation', display_order = v_order,
               retired_at = null,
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
     where q.quiz_id = v_quiz_id and q.retired_at is null and not (q.item_key = any (v_keys));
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

-- ---------------------------------------------------------------------------
-- Public wrappers (the API exposes only `public`)
-- ---------------------------------------------------------------------------
create or replace function public.start_practice_attempt(p_quiz_slug text, p_source_hash text)
returns jsonb language sql volatile security definer set search_path = ''
as $$ select learning.start_practice_attempt(p_quiz_slug, p_source_hash); $$;

create or replace function public.submit_quiz_attempt(p_attempt_id uuid, p_answers jsonb)
returns jsonb language sql volatile security definer set search_path = ''
as $$ select learning.submit_quiz_attempt(p_attempt_id, p_answers); $$;

create or replace function public.my_practice_record()
returns jsonb language sql stable security definer set search_path = ''
as $$ select learning.my_practice_record(); $$;

create or replace function public.studio_practice_quizzes()
returns jsonb language sql stable security definer set search_path = ''
as $$ select content.studio_practice_quizzes(); $$;

create or replace function public.studio_import_practice_quizzes(p_import jsonb)
returns integer language sql volatile security definer set search_path = ''
as $$ select content.import_practice_quizzes(p_import); $$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function learning.assert_learner() from public, anon, authenticated;
revoke all on function content.quiz_items_public(uuid[]) from public, anon, authenticated;
revoke all on function learning.start_practice_attempt(text, text) from public, anon, authenticated;
revoke all on function learning.submit_quiz_attempt(uuid, jsonb) from public, anon, authenticated;
revoke all on function learning.my_practice_record() from public, anon, authenticated;
revoke all on function learning.get_scoring_bundle(text, uuid, uuid) from public, anon, authenticated;
revoke all on function learning.apply_score_result(text, uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function content.studio_practice_quizzes() from public, anon, authenticated;
revoke all on function content.import_practice_quizzes(jsonb) from public, anon, authenticated;
revoke all on function public.start_practice_attempt(text, text) from public, anon, authenticated;
revoke all on function public.submit_quiz_attempt(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.my_practice_record() from public, anon, authenticated;
revoke all on function public.studio_practice_quizzes() from public, anon, authenticated;
revoke all on function public.studio_import_practice_quizzes(jsonb) from public, anon, authenticated;

grant execute on function public.start_practice_attempt(text, text) to authenticated;
grant execute on function public.submit_quiz_attempt(uuid, jsonb) to authenticated;
grant execute on function public.my_practice_record() to authenticated;
grant execute on function public.studio_practice_quizzes() to authenticated;
grant execute on function public.studio_import_practice_quizzes(jsonb) to authenticated;

-- Only the scoring service reads answer keys and writes results (§9.3 note 4).
grant execute on function learning.get_scoring_bundle(text, uuid, uuid) to scoring_service;
grant execute on function learning.apply_score_result(text, uuid, uuid, jsonb) to scoring_service;

-- The score-attempt Edge Function connects with the project's database URL (as `postgres`) and
-- switches to scoring_service for each scoring transaction (SET LOCAL ROLE), so it runs with
-- nothing but the two grants above.
grant scoring_service to postgres;
