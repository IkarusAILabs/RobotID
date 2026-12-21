-- RobotID EP-23, second slice: evidence behind a decision, and content notes
-- (CSE-06, CSE-08; design_system.md §5.9).
--
-- * A case can link a decision to a published claim: {stageId, profile, property, note}. The link is
--   resolved when the case is read, from the latest published profile, so a withdrawn or retired
--   claim disappears from the debrief instead of being quoted after we stopped standing behind it.
-- * A case can say what it does not contain and offer a summary to read first. A note on one stage
--   is part of the case definition (contentNote), so it needs nothing here.
-- * Skipping stores nothing, so there is nothing to penalise.
alter table content.case_studies
  add column content_note_excludes text null
    check (content_note_excludes is null or pg_catalog.char_length(content_note_excludes) between 3 and 1000),
  add column content_note_summary text null
    check (content_note_summary is null or pg_catalog.char_length(content_note_summary) between 3 and 2000),
  add column evidence_json jsonb not null default '[]'::jsonb
    check (pg_catalog.jsonb_typeof(evidence_json) = 'array');

-- Evidence links with their published claims, in the order given. A link counts only when exactly one
-- preferred claim of a published profile has that property; anything else is left out.
create or replace function content.case_evidence(p_links jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'stage_id', l.link ->> 'stageId',
           'note', l.link ->> 'note',
           'profile_slug', e.slug,
           'profile_name', e.canonical_name,
           'claim', m.claims -> 0) order by l.ord), '[]'::jsonb)
    from pg_catalog.jsonb_array_elements(p_links) with ordinality as l(link, ord)
    join content.entities e
      on e.slug = l.link ->> 'profile' and e.status = 'published' and e.archived_at is null
    join editorial.profile_versions v on v.id = e.published_version_id
    cross join lateral (
      select pg_catalog.jsonb_agg(c) as claims
        from pg_catalog.jsonb_array_elements(v.snapshot_json -> 'claims') c
       where c ->> 'property' = l.link ->> 'property' and c ->> 'rank' = 'preferred') m
   where pg_catalog.jsonb_array_length(m.claims) = 1;
$$;

-- As in 20261231000001, plus the evidence and the two parts of the content note.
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
    'content_note', v_case.content_note,
    'content_note_excludes', v_case.content_note_excludes, 'content_note_summary', v_case.content_note_summary,
    'evidence', content.case_evidence(v_case.evidence_json), 'debrief', v_case.debrief_json, 'links', v_case.links_json,
    'definition', v_version.definition_json
      || pg_catalog.jsonb_build_object('caseId', v_case.slug, 'version', v_version.version),
    'last_result', case when v_last is not null then learning.case_attempt_summary(v_last) end);
end;
$$;

-- As in 20261231000001, plus: content_note_excludes?, content_note_summary?,
-- evidence?: [{stageId, profile, property, note}].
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
  v_link  jsonb;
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

    -- Every evidence link must name one stage of the case and one published claim (CSE-06).
    if pg_catalog.jsonb_typeof(coalesce(v_case -> 'evidence', '[]'::jsonb)) <> 'array' then
      raise exception 'invalid_case_import: evidence must be a list' using errcode = '22023';
    end if;
    for v_link in select x from pg_catalog.jsonb_array_elements(coalesce(v_case -> 'evidence', '[]'::jsonb)) x loop
      if pg_catalog.char_length(coalesce(v_link ->> 'note', '')) not between 3 and 500
         or not exists (select 1 from pg_catalog.jsonb_array_elements(v_case -> 'definition' -> 'stages') s
                         where s ->> 'id' = v_link ->> 'stageId') then
        raise exception 'invalid_case_import: an evidence link needs a note and a stage of the case' using errcode = '22023';
      end if;
      if pg_catalog.jsonb_array_length(content.case_evidence(pg_catalog.jsonb_build_array(v_link))) <> 1 then
        raise exception 'case_evidence_missing: % %', v_link ->> 'profile', v_link ->> 'property' using errcode = '22023';
      end if;
    end loop;

    insert into content.case_studies (slug, title, summary, learner_role, decision_type, minutes, content_note,
                                      content_note_excludes, content_note_summary, evidence_json,
                                      debrief_json, links_json, status, updated_at, updated_by)
    values (v_case ->> 'slug', pg_catalog.btrim(v_case ->> 'title'), pg_catalog.btrim(v_case ->> 'summary'),
            pg_catalog.btrim(v_case ->> 'learner_role'), v_case ->> 'decision_type', (v_case ->> 'minutes')::smallint,
            nullif(pg_catalog.btrim(v_case ->> 'content_note'), ''),
            nullif(pg_catalog.btrim(v_case ->> 'content_note_excludes'), ''),
            nullif(pg_catalog.btrim(v_case ->> 'content_note_summary'), ''),
            coalesce(v_case -> 'evidence', '[]'::jsonb), v_case -> 'debrief',
            coalesce(v_case -> 'links', '[]'::jsonb), 'published', pg_catalog.now(), v_actor)
    on conflict (slug) do update
      set title = excluded.title, summary = excluded.summary, learner_role = excluded.learner_role,
          decision_type = excluded.decision_type, minutes = excluded.minutes, content_note = excluded.content_note,
          content_note_excludes = excluded.content_note_excludes,
          content_note_summary = excluded.content_note_summary, evidence_json = excluded.evidence_json,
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

revoke all on function content.case_evidence(jsonb) from public, anon, authenticated;
revoke all on function learning.case_study(text) from public, anon, authenticated;
revoke all on function content.import_case_studies(jsonb) from public, anon, authenticated;
