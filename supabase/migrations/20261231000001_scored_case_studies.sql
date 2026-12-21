-- RobotID EP-23, first slice: scored case studies
-- (CSE-01, CSE-03, CSE-05, CSE-06; ADR-009, ADR-010; CPF "The case-study rubric scores reasoning").
--
-- * A case is a published, versioned definition (what readers see) plus a scoring key (server only).
--   Both are imported by a senior editor from the private content repository. A changed case gets a
--   new version; versions never change, so an attempt can always be replayed.
-- * A reader's responses are replayed by the score-attempt Edge Function with @platform/case-engine
--   and scored per rubric criterion with @platform/scoring. The score never depends on which option
--   was chosen, only on the reasons selected.
-- * A scored case counts towards ranks that ask for one. It does not raise a competency level: how
--   rubric levels map to competency levels is not calibrated (no competency_evidence is written).
-- Deviations from database_design.md §7.9 and §7.11: the definition and key are jsonb documents on
-- one immutable version row instead of nine tables; responses are stored on the attempt; free text
-- (CSE-04), confidence ratings, content-note skip routes (CSE-08) and dn_seven_stage come later.

insert into content.scoring_rule_versions (rule_family, version, package_version, rules_json) values
  ('case_structured', 'case-rubric-v1', '0.3.0',
   '{"method": "acceptable_sets", "writes_competency_evidence": false, "calibration": "pending"}'::jsonb);

create table content.case_studies (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  title          text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) between 3 and 200),
  summary        text not null check (pg_catalog.char_length(pg_catalog.btrim(summary)) between 3 and 1000),
  learner_role   text not null check (pg_catalog.char_length(pg_catalog.btrim(learner_role)) between 3 and 1000),
  decision_type  text not null check (decision_type in
                   ('oversight', 'safety', 'governance', 'procurement', 'incident_response', 'communication')),
  -- Real incidents need an incident reference and a legal review, which this slice does not record.
  source_basis   text not null default 'fictionalised' check (source_basis = 'fictionalised'),
  minutes        smallint not null check (minutes between 1 and 120),
  content_note   text null check (content_note is null or pg_catalog.char_length(content_note) between 3 and 1000),
  debrief_json   jsonb not null check (pg_catalog.jsonb_typeof(debrief_json) = 'array'),
  links_json     jsonb not null default '[]'::jsonb check (pg_catalog.jsonb_typeof(links_json) = 'array'),
  status         text not null default 'published' check (status in ('published', 'withdrawn')),
  updated_at     timestamptz not null default now(),
  updated_by     uuid null references account.users(id) on delete set null
);
alter table content.case_studies enable row level security;
alter table content.case_studies force row level security;

create table content.case_study_versions (
  id               uuid primary key default gen_random_uuid(),
  case_study_id    uuid not null references content.case_studies(id),
  version          integer not null check (version >= 1),
  -- {template, startStageId, stages}: what the browser gets (@platform/case-engine).
  definition_json  jsonb not null check (pg_catalog.jsonb_typeof(definition_json -> 'stages') = 'array'),
  -- [{criterion, stageId, candidateItemIds, acceptableItemIds, levelRules}]: never leaves the server.
  scoring_key_json jsonb not null check (pg_catalog.jsonb_typeof(scoring_key_json) = 'array'),
  created_at       timestamptz not null default now(),
  constraint uq_case_study_versions__case_version unique (case_study_id, version)
);
alter table content.case_study_versions enable row level security;
alter table content.case_study_versions force row level security;
create trigger tg_case_study_versions__append_only
  before update on content.case_study_versions
  for each row execute function util.append_only();
-- No grants and no policies on the two content tables: readers get the public part through
-- content.case_study, and the scoring key only ever reaches scoring_service.

create table learning.case_study_attempts (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references account.users(id) on delete cascade,
  case_study_version_id    uuid not null references content.case_study_versions(id),
  scoring_rule_version_id  uuid not null references content.scoring_rule_versions(id),
  -- Ordered stage responses: the step log. Choices only, never free text.
  responses_json           jsonb not null check (pg_catalog.jsonb_typeof(responses_json) = 'array'),
  status                   text not null default 'submitted' check (status in ('submitted', 'scored')),
  submitted_at             timestamptz not null default now(),
  scored_at                timestamptz null,
  constraint ck_case_study_attempts__scored_at check ((status = 'scored') = (scored_at is not null))
);
create index ix_case_study_attempts__user on learning.case_study_attempts (user_id, submitted_at);
alter table learning.case_study_attempts enable row level security;
alter table learning.case_study_attempts force row level security;

create table learning.rubric_scores (
  id                    uuid primary key default gen_random_uuid(),
  attempt_id            uuid not null references learning.case_study_attempts(id) on delete cascade,
  user_id               uuid not null references account.users(id) on delete cascade,
  criterion_code        text not null check (criterion_code in ('R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7')),
  stage_id              text not null check (pg_catalog.char_length(stage_id) between 1 and 200),
  level_no              smallint not null check (level_no between 1 and 4),
  cap_applied           text not null default 'none' check (cap_applied in
                          ('none', 'r7_one_sided', 'r7_speculative_as_certain', 'r6_fear_only', 'r6_benefit_only')),
  acceptable_selected   smallint not null check (acceptable_selected >= 0),
  unacceptable_selected smallint not null check (unacceptable_selected >= 0),
  scored_at             timestamptz not null default now(),
  constraint uq_rubric_scores__attempt_criterion_stage unique (attempt_id, criterion_code, stage_id),
  constraint ck_rubric_scores__cap check (cap_applied = 'none' or level_no <= 2)
);
alter table learning.rubric_scores enable row level security;
alter table learning.rubric_scores force row level security;

create policy case_study_attempts_select_own on learning.case_study_attempts
  for select to authenticated using (user_id = (select auth.uid()));
create policy rubric_scores_select_own on learning.rubric_scores
  for select to authenticated using (user_id = (select auth.uid()));
grant select on learning.case_study_attempts, learning.rubric_scores to authenticated;

-- ---------------------------------------------------------------------------
-- Reader functions
-- ---------------------------------------------------------------------------

-- The scores of an attempt, as readers see them.
create or replace function learning.case_attempt_summary(p_attempt_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'attempt_id', a.id,
    'scored_at', a.scored_at,
    'scores', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'criterion', s.criterion_code, 'stage_id', s.stage_id, 'level', s.level_no)
             order by s.criterion_code, s.stage_id)
        from learning.rubric_scores s where s.attempt_id = a.id), '[]'::jsonb))
    from learning.case_study_attempts a
   where a.id = p_attempt_id;
$$;

-- Published cases for anyone; whether the caller has a scored attempt when signed in.
create or replace function learning.case_studies()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'slug', c.slug, 'title', c.title, 'summary', c.summary, 'decision_type', c.decision_type,
             'minutes', c.minutes,
             'scored', v_uid is not null and exists (
               select 1 from learning.case_study_attempts a
                 join content.case_study_versions v on v.id = a.case_study_version_id
                where v.case_study_id = c.id and a.user_id = v_uid and a.status = 'scored'))
           order by c.title, c.slug)
      from content.case_studies c
     where c.status = 'published'), '[]'::jsonb);
end;
$$;

-- One published case in its latest version, without the scoring key. Null when there is none.
create or replace function learning.case_study(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_case    content.case_studies%rowtype;
  v_version content.case_study_versions%rowtype;
  v_last    uuid;
begin
  select * into v_case from content.case_studies c where c.slug = p_slug and c.status = 'published';
  if not found then
    return null;
  end if;
  select * into v_version from content.case_study_versions v
   where v.case_study_id = v_case.id order by v.version desc limit 1;
  if v_uid is not null then
    select a.id into v_last
      from learning.case_study_attempts a
      join content.case_study_versions v on v.id = a.case_study_version_id
     where v.case_study_id = v_case.id and a.user_id = v_uid and a.status = 'scored'
     order by a.scored_at desc limit 1;
  end if;
  return pg_catalog.jsonb_build_object(
    'slug', v_case.slug, 'title', v_case.title, 'summary', v_case.summary,
    'learner_role', v_case.learner_role, 'decision_type', v_case.decision_type, 'minutes', v_case.minutes,
    'content_note', v_case.content_note, 'debrief', v_case.debrief_json, 'links', v_case.links_json,
    'definition', v_version.definition_json
      || pg_catalog.jsonb_build_object('caseId', v_case.slug, 'version', v_version.version),
    'last_result', case when v_last is not null then learning.case_attempt_summary(v_last) end);
end;
$$;

-- Stores a finished path for scoring. Only the known fields are kept, so nothing else a browser
-- sends is stored. Whether the path is possible is checked when it is replayed for scoring.
create or replace function learning.submit_case_attempt(p_slug text, p_version integer, p_responses jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := learning.assert_learner();
  v_case_id   uuid;
  v_version   content.case_study_versions%rowtype;
  v_rule      uuid;
  v_entry     jsonb;
  v_responses jsonb := '[]'::jsonb;
  v_attempt   uuid;
begin
  select c.id into v_case_id from content.case_studies c where c.slug = p_slug and c.status = 'published';
  if not found then
    raise exception 'case_not_found: this case is not published' using errcode = 'P0002';
  end if;
  select * into v_version from content.case_study_versions v
   where v.case_study_id = v_case_id order by v.version desc limit 1;
  if v_version.version is distinct from p_version then
    raise exception 'case_changed: the case was updated after it was opened' using errcode = '22023';
  end if;

  if p_responses is null or pg_catalog.jsonb_typeof(p_responses) <> 'array'
     or pg_catalog.jsonb_array_length(p_responses) not between 1 and 10
     or pg_catalog.octet_length(p_responses::text) > 20000 then
    raise exception 'invalid_responses: expected 1 to 10 stage responses' using errcode = '22023';
  end if;
  for v_entry in select x from pg_catalog.jsonb_array_elements(p_responses) x loop
    if pg_catalog.jsonb_typeof(v_entry) is distinct from 'object'
       or pg_catalog.jsonb_typeof(v_entry -> 'stageId') is distinct from 'string'
       or coalesce(pg_catalog.jsonb_typeof(v_entry -> 'optionId'), 'null') not in ('string', 'null')
       or pg_catalog.jsonb_typeof(v_entry -> 'selectedItemIds') is distinct from 'array' then
      raise exception 'invalid_responses: each response needs a stage, an option and selected items' using errcode = '22023';
    end if;
    if exists (select 1 from pg_catalog.jsonb_array_elements(v_entry -> 'selectedItemIds') i
                where pg_catalog.jsonb_typeof(i) <> 'string') then
      raise exception 'invalid_responses: selected items must be ids' using errcode = '22023';
    end if;
    v_responses := v_responses || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
      'stageId', v_entry -> 'stageId', 'optionId', v_entry -> 'optionId',
      'selectedItemIds', v_entry -> 'selectedItemIds',
      'tierAssignments', null, 'ranking', null, 'confidenceRating', null, 'freeText', null));
  end loop;

  -- Trying again is fine; the limit only stops the table from being filled.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('case:' || v_uid::text, 0));
  if (select pg_catalog.count(*) from learning.case_study_attempts a
       where a.user_id = v_uid and a.submitted_at > pg_catalog.now() - interval '24 hours') >= 10 then
    raise exception 'attempt_limit: ten cases can be scored in 24 hours' using errcode = '53400';
  end if;

  select r.id into strict v_rule from content.scoring_rule_versions r
   where r.rule_family = 'case_structured' and r.version = 'case-rubric-v1';
  insert into learning.case_study_attempts (user_id, case_study_version_id, scoring_rule_version_id, responses_json)
  values (v_uid, v_version.id, v_rule, v_responses)
  returning id into v_attempt;
  return pg_catalog.jsonb_build_object('attempt_id', v_attempt, 'status', 'submitted');
end;
$$;

-- ---------------------------------------------------------------------------
-- Scoring (scoring_service only)
-- ---------------------------------------------------------------------------
create or replace function learning.get_case_scoring_bundle(p_attempt_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_attempt learning.case_study_attempts%rowtype;
  v_out     jsonb;
begin
  select * into v_attempt from learning.case_study_attempts a
   where a.id = p_attempt_id and a.user_id = p_user_id;
  if not found then
    raise exception 'attempt_not_found: no such attempt for this account' using errcode = 'P0002';
  end if;
  select pg_catalog.jsonb_build_object(
           'kind', 'case', 'attempt_id', v_attempt.id, 'status', v_attempt.status,
           'rule', pg_catalog.jsonb_build_object('id', r.id, 'family', r.rule_family, 'version', r.version),
           'definition', v.definition_json || pg_catalog.jsonb_build_object('caseId', c.slug, 'version', v.version),
           'scoring_key', v.scoring_key_json,
           'responses', v_attempt.responses_json)
    into v_out
    from content.case_study_versions v
    join content.case_studies c on c.id = v.case_study_id
    join content.scoring_rule_versions r on r.id = v_attempt.scoring_rule_version_id
   where v.id = v_attempt.case_study_version_id;
  return v_out;
end;
$$;

-- p_result = {"scores": [{criterion, stage_id, level, cap, acceptable_selected, unacceptable_selected}]}:
-- exactly one score for each scoring key whose stage the reader visited. Re-applying is a no-op.
create or replace function learning.apply_case_score(p_attempt_id uuid, p_rule_version_id uuid, p_result jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt  learning.case_study_attempts%rowtype;
  v_expected text[];
  v_given    text[];
begin
  select * into v_attempt from learning.case_study_attempts a where a.id = p_attempt_id for update;
  if not found then
    raise exception 'attempt_not_found: no such attempt' using errcode = 'P0002';
  end if;
  if v_attempt.scoring_rule_version_id is distinct from p_rule_version_id then
    raise exception 'rule_version_mismatch: the attempt is pinned to another rule version' using errcode = '22023';
  end if;
  if v_attempt.status = 'scored' then
    return learning.case_attempt_summary(v_attempt.id);
  end if;
  if p_result is null or pg_catalog.jsonb_typeof(p_result -> 'scores') is distinct from 'array' then
    raise exception 'invalid_result: expected scores' using errcode = '22023';
  end if;

  select pg_catalog.array_agg((k ->> 'criterion') || ' ' || (k ->> 'stageId') order by k ->> 'criterion', k ->> 'stageId')
    into v_expected
    from content.case_study_versions v, pg_catalog.jsonb_array_elements(v.scoring_key_json) k
   where v.id = v_attempt.case_study_version_id
     and exists (select 1 from pg_catalog.jsonb_array_elements(v_attempt.responses_json) r
                  where r ->> 'stageId' = k ->> 'stageId');
  select pg_catalog.array_agg((s ->> 'criterion') || ' ' || (s ->> 'stage_id') order by s ->> 'criterion', s ->> 'stage_id')
    into v_given
    from pg_catalog.jsonb_array_elements(p_result -> 'scores') s;
  if v_expected is null or v_given is distinct from v_expected then
    raise exception 'invalid_result: one score is required for each criterion on the reader''s path' using errcode = '22023';
  end if;

  insert into learning.rubric_scores (attempt_id, user_id, criterion_code, stage_id, level_no, cap_applied,
                                      acceptable_selected, unacceptable_selected)
  select v_attempt.id, v_attempt.user_id, s ->> 'criterion', s ->> 'stage_id', (s ->> 'level')::smallint,
         s ->> 'cap', (s ->> 'acceptable_selected')::smallint, (s ->> 'unacceptable_selected')::smallint
    from pg_catalog.jsonb_array_elements(p_result -> 'scores') s;
  update learning.case_study_attempts a set status = 'scored', scored_at = pg_catalog.now() where a.id = v_attempt.id;
  return learning.case_attempt_summary(v_attempt.id);
exception
  when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'invalid_result: a level, cap or count is not valid' using errcode = '22023';
end;
$$;

-- As in 20261219000001, plus scored cases: they start the reader's record, and ranks may need them.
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
    -- Entry rank: the account exists and the reader has saved at least one check or scored case.
    'orientation_started', exists (select 1 from learning.quiz_attempts a
                                    where a.user_id = p_user_id and a.status = 'scored')
                        or exists (select 1 from learning.case_study_attempts a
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
       where e.user_id = p_user_id and e.status <> 'superseded'), '[]'::jsonb),
    'scored_cases', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'case_id', c.id, 'theme', c.decision_type,
               'rubric_levels', (select pg_catalog.jsonb_agg(s.level_no order by s.criterion_code, s.stage_id)
                                   from learning.rubric_scores s where s.attempt_id = a.id)) order by a.scored_at)
        from learning.case_study_attempts a
        join content.case_study_versions v on v.id = a.case_study_version_id
        join content.case_studies c on c.id = v.case_study_id
       where a.user_id = p_user_id and a.status = 'scored'), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Studio: import, list, withdraw
-- ---------------------------------------------------------------------------

-- p_import = {"cases": [{slug, title, summary, learner_role, decision_type, minutes, content_note?,
--             debrief: [text], links: [{href, label}], definition: {template, startStageId, stages},
--             scoring: [criterion keys]}]}
-- apps/web/lib/cases/case-import.ts checks the whole case first (engine rules, scoring key, review).
create or replace function content.import_case_studies(p_import jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
  v_case  jsonb;
  v_id    uuid;
  v_last  content.case_study_versions%rowtype;
  v_n     integer := 0;
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: publishing case studies needs a senior editor or admin' using errcode = '42501';
  end if;
  if p_import is null or pg_catalog.jsonb_typeof(p_import -> 'cases') is distinct from 'array'
     or pg_catalog.jsonb_array_length(p_import -> 'cases') not between 1 and 30
     or pg_catalog.octet_length(p_import::text) > 2000000 then
    raise exception 'invalid_case_import: expected {"cases": [...]} with 1 to 30 cases' using errcode = '22023';
  end if;

  for v_case in select x from pg_catalog.jsonb_array_elements(p_import -> 'cases') x loop
    if pg_catalog.jsonb_typeof(v_case -> 'definition' -> 'stages') is distinct from 'array'
       or v_case -> 'definition' ->> 'template' is distinct from 'standard'
       or pg_catalog.jsonb_typeof(v_case -> 'scoring') is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_case -> 'scoring') = 0 then
      raise exception 'invalid_case_import: a case needs stages and a scoring key' using errcode = '22023';
    end if;
    -- Belt and braces: scoring data must never be in the part readers get.
    if (v_case -> 'definition')::text ~ '"(acceptableItemIds|levelRules|scoring[A-Za-z_]*|isCorrect)"' then
      raise exception 'invalid_case_import: scoring data must not be in the definition' using errcode = '22023';
    end if;

    insert into content.case_studies (slug, title, summary, learner_role, decision_type, minutes, content_note,
                                      debrief_json, links_json, status, updated_at, updated_by)
    values (v_case ->> 'slug', pg_catalog.btrim(v_case ->> 'title'), pg_catalog.btrim(v_case ->> 'summary'),
            pg_catalog.btrim(v_case ->> 'learner_role'), v_case ->> 'decision_type', (v_case ->> 'minutes')::smallint,
            nullif(pg_catalog.btrim(v_case ->> 'content_note'), ''), v_case -> 'debrief',
            coalesce(v_case -> 'links', '[]'::jsonb), 'published', pg_catalog.now(), v_actor)
    on conflict (slug) do update
      set title = excluded.title, summary = excluded.summary, learner_role = excluded.learner_role,
          decision_type = excluded.decision_type, minutes = excluded.minutes, content_note = excluded.content_note,
          debrief_json = excluded.debrief_json, links_json = excluded.links_json, status = 'published',
          updated_at = excluded.updated_at, updated_by = excluded.updated_by
    returning id into v_id;

    select * into v_last from content.case_study_versions v
     where v.case_study_id = v_id order by v.version desc limit 1;
    if v_last.id is null or v_last.definition_json <> v_case -> 'definition'
       or v_last.scoring_key_json <> v_case -> 'scoring' then
      insert into content.case_study_versions (case_study_id, version, definition_json, scoring_key_json)
      values (v_id, coalesce(v_last.version, 0) + 1, v_case -> 'definition', v_case -> 'scoring');
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
exception
  when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'invalid_case_import: a slug, title, text, decision type or length is not valid' using errcode = '22023';
end;
$$;

create or replace function content.studio_case_studies()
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
             'slug', c.slug, 'title', c.title, 'status', c.status, 'decision_type', c.decision_type,
             'minutes', c.minutes, 'updated_at', c.updated_at,
             'version', (select pg_catalog.max(v.version) from content.case_study_versions v where v.case_study_id = c.id))
           order by c.title, c.slug)
      from content.case_studies c), '[]'::jsonb);
end;
$$;

-- Takes a case off the site. Scored attempts stay in readers' records; importing it again restores it.
create or replace function content.withdraw_case_study(p_slug text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: withdrawing a case study needs a senior editor or admin' using errcode = '42501';
  end if;
  update content.case_studies c
     set status = 'withdrawn', updated_at = pg_catalog.now(), updated_by = v_actor
   where c.slug = p_slug and c.status = 'published';
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- Export: add case attempts and rubric scores (PRF-04)
-- ---------------------------------------------------------------------------
alter function account.export_my_data() rename to export_my_data_with_badges;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_badges();
  v_uid uuid := auth.uid();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'case_studies', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'case', c.slug, 'version', v.version, 'status', a.status, 'submitted_at', a.submitted_at,
               'responses', a.responses_json,
               'scores', learning.case_attempt_summary(a.id) -> 'scores') order by a.submitted_at)
        from learning.case_study_attempts a
        join content.case_study_versions v on v.id = a.case_study_version_id
        join content.case_studies c on c.id = v.case_study_id
       where a.user_id = v_uid), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Public wrappers and grants
-- ---------------------------------------------------------------------------
create or replace function public.case_studies()
returns jsonb language sql stable security definer set search_path = ''
as $$ select learning.case_studies(); $$;

create or replace function public.case_study(p_slug text)
returns jsonb language sql stable security definer set search_path = ''
as $$ select learning.case_study(p_slug); $$;

create or replace function public.submit_case_attempt(p_slug text, p_version integer, p_responses jsonb)
returns jsonb language sql volatile security definer set search_path = ''
as $$ select learning.submit_case_attempt(p_slug, p_version, p_responses); $$;

create or replace function public.studio_case_studies()
returns jsonb language sql stable security definer set search_path = ''
as $$ select content.studio_case_studies(); $$;

create or replace function public.studio_import_case_studies(p_import jsonb)
returns integer language sql volatile security definer set search_path = ''
as $$ select content.import_case_studies(p_import); $$;

create or replace function public.studio_withdraw_case_study(p_slug text)
returns boolean language sql volatile security definer set search_path = ''
as $$ select content.withdraw_case_study(p_slug); $$;

revoke all on function learning.case_attempt_summary(uuid) from public, anon, authenticated;
revoke all on function learning.case_studies() from public, anon, authenticated;
revoke all on function learning.case_study(text) from public, anon, authenticated;
revoke all on function learning.submit_case_attempt(text, integer, jsonb) from public, anon, authenticated;
revoke all on function learning.get_case_scoring_bundle(uuid, uuid) from public, anon, authenticated;
revoke all on function learning.apply_case_score(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function learning.get_progression_bundle(uuid) from public, anon, authenticated;
revoke all on function content.import_case_studies(jsonb) from public, anon, authenticated;
revoke all on function content.studio_case_studies() from public, anon, authenticated;
revoke all on function content.withdraw_case_study(text) from public, anon, authenticated;
revoke all on function account.export_my_data_with_badges() from public, anon, authenticated;
revoke all on function account.export_my_data() from public, anon, authenticated;
revoke all on function public.case_studies() from public, anon, authenticated;
revoke all on function public.case_study(text) from public, anon, authenticated;
revoke all on function public.submit_case_attempt(text, integer, jsonb) from public, anon, authenticated;
revoke all on function public.studio_case_studies() from public, anon, authenticated;
revoke all on function public.studio_import_case_studies(jsonb) from public, anon, authenticated;
revoke all on function public.studio_withdraw_case_study(text) from public, anon, authenticated;

grant execute on function public.case_studies() to anon, authenticated;
grant execute on function public.case_study(text) to anon, authenticated;
grant execute on function public.submit_case_attempt(text, integer, jsonb) to authenticated;
grant execute on function public.studio_case_studies() to authenticated;
grant execute on function public.studio_import_case_studies(jsonb) to authenticated;
grant execute on function public.studio_withdraw_case_study(text) to authenticated;

grant execute on function learning.get_case_scoring_bundle(uuid, uuid) to scoring_service;
grant execute on function learning.apply_case_score(uuid, uuid, jsonb) to scoring_service;
grant execute on function learning.get_progression_bundle(uuid) to scoring_service;
