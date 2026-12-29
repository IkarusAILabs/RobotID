-- STU-09, fourth slice: a finished concept is submitted, reviewed and approved
-- (product_backlog.md STU-09; database_design.md §10.5, common checks 1-5).
--
--   draft -> editorial review -> policy review with the written uplift test -> second approval
--         -> external review (first concepts, and any of high sensitivity) -> approved
--
-- Any reviewer can send it back to draft with a reason. Nobody who wrote a part of it reviews it,
-- and the second approver did no earlier review of the same version. Every decision is a row in
-- editorial.reviews, bound to a hash of everything the reviewer read.
--
-- Not here: publishing. A concept also needs a labelled main image, and concept images are STU-10.
-- They will be part of the hash, so a concept approved before then is reviewed again with its image.

insert into editorial.policy_parameters (key, value_json, rationale, source_ref) values
  ('external_review_first_n_concepts', '6'::jsonb,
   'The first concepts published need an external review whatever their sensitivity: all six of the first release, '
   'unless the editorial lead sets a lower number.', 'database_design.md §20 D16')
on conflict (key) do nothing;

-- ===========================================================================
-- 1. What a review is about, and who may do it
-- ===========================================================================
create function editorial.concept_content_hash(p_concept_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.jsonb_build_object(
           'code_name', s.code_name, 'premise', s.premise, 'hazard', s.hazard_sensitivity, 'level', s.development_level,
           'elements', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      e.id, e.element_type, e.body, e.tier_code, e.trl_band, e.perspective, e.source_snapshot_id,
                      e.quote_verbatim, e.is_forward_looking_target,
                      (select pg_catalog.jsonb_agg(x.basis_element_id order by x.basis_element_id)
                         from content.concept_element_extrapolations x where x.he_element_id = e.id)) order by e.id)
               from content.concept_elements e where e.concept_id = s.id),
           'perspectives', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      p.perspective, p.sections_json, p.companion_section, p.who_benefits, p.who_bears_risk,
                      p.content_note) order by p.perspective)
               from content.concept_perspectives p where p.concept_id = s.id),
           'safeguards', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      m.id, m.safeguard_type, m.response, m.actor, m.reference, m.exists_today) order by m.id)
               from content.futures_mitigations m
               join content.concept_perspectives p on p.id = m.concept_perspective_id
              where p.concept_id = s.id),
           'panels', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      n.id, n.topic, n.body, n.what_would_have_to_be_true, n.cited_element_ids) order by n.id)
               from content.concept_panels n where n.concept_id = s.id))::text, 'UTF8')), 'hex')
    from content.speculative_concepts s
   where s.id = p_concept_id;
$$;

-- The proposer, whoever wrote or last changed a part, and whoever submitted this version.
create function editorial.concept_is_contributor(p_concept_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from content.speculative_concepts s
                  where s.id = p_concept_id and s.created_by = p_user_id)
      or exists (select 1 from content.concept_elements e
                  where e.concept_id = p_concept_id and p_user_id in (e.created_by, e.updated_by))
      or exists (select 1 from content.concept_perspectives p
                  where p.concept_id = p_concept_id and p_user_id in (p.created_by, p.updated_by))
      or exists (select 1 from content.futures_mitigations m
                   join content.concept_perspectives p on p.id = m.concept_perspective_id
                  where p.concept_id = p_concept_id and p_user_id in (m.created_by, m.updated_by))
      or exists (select 1 from content.concept_panels n
                  where n.concept_id = p_concept_id and p_user_id in (n.created_by, n.updated_by))
      or exists (select 1 from editorial.reviews r
                  where r.target_kind = 'speculative_concept' and r.target_id = p_concept_id
                    and r.review_stage = 'automated_checks' and r.reviewer_id = p_user_id
                    and r.target_version_hash = editorial.concept_content_hash(p_concept_id));
$$;

create function editorial.concept_reviewed_by(p_concept_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from editorial.reviews r
                  where r.target_kind = 'speculative_concept' and r.target_id = p_concept_id
                    and r.review_stage in ('editorial', 'policy', 'uplift_test') and r.reviewer_id = p_user_id
                    and not r.checklist_json ? 'taken_back_from'  -- taking it back is not a review
                    and r.target_version_hash = editorial.concept_content_hash(p_concept_id));
$$;

create function editorial.concept_requires_external(p_concept_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select s.hazard_sensitivity = 'high'
      or exists (select 1 from content.content_policy_flags f
                  where f.target_kind = 'speculative_concept' and f.target_id = s.id
                    and f.flag = 'external_review_required' and f.cleared_at is null)
      or (select count(*) from content.speculative_concepts o
           where o.id <> s.id and o.status in ('published', 'due_for_review', 'superseded', 'withdrawn'))
         < coalesce((select (p.value_json #>> '{}')::int from editorial.policy_parameters p
                      where p.key = 'external_review_first_n_concepts'), 6)
    from content.speculative_concepts s
   where s.id = p_concept_id;
$$;

-- Everything the texts still miss, as one number.
create function editorial.concept_missing_count(p_concept_id uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_array_length(editorial.concept_element_gaps(p_concept_id))
       + pg_catalog.jsonb_array_length(editorial.concept_text_gaps(p_concept_id))
       + editorial.concept_panels_missing(p_concept_id);
$$;

-- ===========================================================================
-- 2. What the Studio shows
-- ===========================================================================
create function public.studio_concept_review(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
  v_hash  text := editorial.concept_content_hash(p_id);
begin
  return (
    select pg_catalog.jsonb_build_object(
             'id', s.id, 'code_name', s.code_name, 'status', s.status, 'hazard', s.hazard_sensitivity,
             'version', v_hash, 'missing', editorial.concept_missing_count(s.id),
             'contributor', editorial.concept_is_contributor(s.id, v_actor),
             'reviewed_before', editorial.concept_reviewed_by(s.id, v_actor),
             'can_policy', util.has_capability(v_actor, 'policy_review'),
             'is_senior', coalesce(util.staff_role_of(v_actor) = 'senior_editor', false),
             'requires_external', editorial.concept_requires_external(s.id),
             'reviews', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', r.id, 'stage', r.review_stage, 'decision', r.decision, 'notes', r.notes,
                        'decided_on', r.decided_at::date, 'by_me', coalesce(r.reviewer_id = v_actor, false),
                        'current', r.target_version_hash = v_hash, 'name', r.external_reviewer_name,
                        'role', r.external_reviewer_role, 'document', r.checklist_json ->> 'document')
                      order by r.decided_at desc, r.id)
                 from editorial.reviews r
                where r.target_kind = 'speculative_concept' and r.target_id = s.id
                  and r.review_stage <> 'creation_approval'), '[]'::jsonb))
      from content.speculative_concepts s
     where s.id = p_id);  -- null when not found
end;
$$;

-- ===========================================================================
-- 3. Submitting, reviewing, taking back
-- ===========================================================================
create function public.studio_submit_concept(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_missing int;
begin
  perform editorial.assert_concept_draft(p_id);
  v_missing := editorial.concept_missing_count(p_id);
  if v_missing > 0 then
    raise exception 'concept_incomplete: % parts are missing', v_missing using errcode = 'P0001';
  end if;
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id)
  values ('speculative_concept', p_id, editorial.concept_content_hash(p_id), 'automated_checks', 'pass',
          'staff', auth.uid());
  update content.speculative_concepts s set status = 'editorial_review' where s.id = p_id;
end;
$$;

-- p_fields: stage (the status the reviewer saw), decision (pass | return), notes, confirmed,
--           answers {uplift, figures, method, brief: no | yes | unsure} for the policy review
create function public.studio_review_concept(p_fields jsonb, p_id uuid, p_version text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := editorial.assert_editor();
  v_concept content.speculative_concepts%rowtype;
  v_pass    boolean := (p_fields ->> 'decision') = 'pass';
  v_notes   text := nullif(pg_catalog.btrim(coalesce(p_fields ->> 'notes', '')), '');
  v_answers jsonb := '{}'::jsonb;
  v_uplift  content.review_decision;
  v_stage   content.review_stage;
  v_result  content.review_decision;
  v_next    content.workflow_status;
  v_hash    text;
  v_key     text;
begin
  if (p_fields ->> 'decision') is null or p_fields ->> 'decision' not in ('pass', 'return') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  select s.* into v_concept from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_concept.status not in ('editorial_review', 'policy_review', 'second_approval')
     or p_fields ->> 'stage' is distinct from v_concept.status::text then
    raise exception 'concept_moved_on: it is %', v_concept.status using errcode = 'P0001';
  end if;
  v_hash := editorial.concept_content_hash(p_id);
  if p_version is distinct from v_hash then
    raise exception 'concept_changed: read it again before deciding' using errcode = 'P0001';
  end if;
  if editorial.concept_is_contributor(p_id, v_actor) then
    raise exception 'self_review: someone who wrote a part of the concept cannot review it' using errcode = 'P0001';
  end if;

  if v_concept.status = 'policy_review' then
    if not util.has_capability(v_actor, 'policy_review') then
      raise exception 'not_authorised: policy reviews need the policy_review capability' using errcode = '42501';
    end if;
    foreach v_key in array array['uplift', 'figures', 'method', 'brief'] loop
      if coalesce(p_fields -> 'answers' ->> v_key, '') not in ('no', 'yes', 'unsure') then
        raise exception 'uplift_answers_required: answer every question of the uplift test' using errcode = '22023';
      end if;
      v_answers := v_answers || pg_catalog.jsonb_build_object(v_key, p_fields -> 'answers' ->> v_key);
    end loop;
    v_uplift := case when exists (select 1 from pg_catalog.jsonb_each_text(v_answers) a where a.value = 'yes') then 'fail'
                     when exists (select 1 from pg_catalog.jsonb_each_text(v_answers) a where a.value = 'unsure') then 'unsure'
                     else 'pass' end::content.review_decision;
    -- One doubtful answer is enough to send it back, whatever the reviewer chose.
    v_pass := v_pass and v_uplift = 'pass';
  elsif v_concept.status = 'second_approval' then
    if util.staff_role_of(v_actor) is distinct from 'senior_editor'::editorial.staff_role then
      raise exception 'not_authorised: second approval needs a senior editor' using errcode = '42501';
    end if;
    if editorial.concept_reviewed_by(p_id, v_actor) then
      raise exception 'self_review: the second approver did no earlier review of this version' using errcode = 'P0001';
    end if;
  end if;

  -- The uplift test is answered in writing, and everyone who sends a concept back says why.
  if (not v_pass or v_concept.status = 'policy_review')
     and coalesce(pg_catalog.char_length(v_notes), 0) not between 10 and 2000 then
    raise exception 'concept_review_notes_required: say why, in 10 to 2000 characters' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_notes) > 2000 then
    raise exception 'concept_review_notes_required: at most 2000 characters' using errcode = '22023';
  end if;
  if v_pass and coalesce(p_fields ->> 'confirmed', '') <> 'true' then
    raise exception 'concept_read_required: confirm that you read every part' using errcode = '22023';
  end if;

  if v_concept.status = 'editorial_review' then
    v_stage := 'editorial';
    v_result := case when v_pass then 'accept' else 'changes_requested' end::content.review_decision;
    v_next := 'policy_review';
  elsif v_concept.status = 'policy_review' then
    v_stage := 'policy';
    v_result := case when v_pass then 'pass' else 'fail' end::content.review_decision;
    v_next := 'second_approval';
    insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                   reviewer_kind, reviewer_id, checklist_json, notes)
    values ('speculative_concept', p_id, v_hash, 'uplift_test', v_uplift, 'staff', v_actor,
            pg_catalog.jsonb_build_object('answers', v_answers), v_notes);
  else
    v_stage := 'second_approval';
    v_result := case when v_pass then 'accept' else 'reject' end::content.review_decision;
    v_next := case when editorial.concept_requires_external(p_id) then 'external_review' else 'approved' end::content.workflow_status;
  end if;
  if not v_pass then
    v_next := 'draft';
  end if;

  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('speculative_concept', p_id, v_hash, v_stage, v_result, 'staff', v_actor,
          pg_catalog.jsonb_build_object('read_every_part', v_pass), v_notes);
  update content.speculative_concepts s set status = v_next where s.id = p_id;
  return v_next::text;
end;
$$;

-- p_fields as for studio_record_external_review: name, role, scope, reviewed_on, document, decision, notes
create function public.studio_record_concept_external_review(p_fields jsonb, p_id uuid, p_version text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor    uuid := editorial.assert_editor();
  v_status   content.workflow_status;
  v_next     content.workflow_status;
  v_name     text := pg_catalog.btrim(coalesce(p_fields ->> 'name', ''));
  v_role     text := pg_catalog.btrim(coalesce(p_fields ->> 'role', ''));
  v_scope    text := pg_catalog.btrim(coalesce(p_fields ->> 'scope', ''));
  v_document text := pg_catalog.btrim(coalesce(p_fields ->> 'document', ''));
  v_on       text := coalesce(p_fields ->> 'reviewed_on', '');
  v_decision text := coalesce(p_fields ->> 'decision', '');
  v_notes    text := nullif(pg_catalog.btrim(coalesce(p_fields ->> 'notes', '')), '');
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: only a senior editor can record an external review' using errcode = '42501';
  end if;
  if pg_catalog.char_length(v_name) not between 2 and 200
     or pg_catalog.char_length(v_role) not between 2 and 200
     or pg_catalog.char_length(v_scope) not between 10 and 1000
     or pg_catalog.char_length(v_document) not between 3 and 300
     or v_on !~ '^\d{4}-\d{2}-\d{2}$'
     or v_decision not in ('pass', 'fail')
     or pg_catalog.char_length(coalesce(v_notes, '')) > 2000 then
    raise exception 'invalid_external_review: name, role, scope, date, document and result are needed'
      using errcode = '22023';
  end if;
  if v_on::date > current_date then
    raise exception 'invalid_external_review: the date is in the future' using errcode = '22023';
  end if;
  if v_decision = 'fail' and v_notes is null then
    raise exception 'note_required: say what the reviewer found' using errcode = '22023';
  end if;

  select s.status into v_status from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'external_review' then
    raise exception 'concept_moved_on: it is %', v_status using errcode = 'P0001';
  end if;
  if p_version is distinct from editorial.concept_content_hash(p_id) then
    raise exception 'concept_changed: read it again before deciding' using errcode = 'P0001';
  end if;
  if editorial.concept_is_contributor(p_id, v_actor) then
    raise exception 'self_review: someone who wrote a part of the concept cannot record its review' using errcode = 'P0001';
  end if;

  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, external_reviewer_name, external_reviewer_role, checklist_json, notes)
  values ('speculative_concept', p_id, p_version, 'external', v_decision::content.review_decision, 'external',
          v_name, v_role,
          pg_catalog.jsonb_build_object('scope', v_scope, 'reviewed_on', v_on, 'document', v_document), v_notes);
  v_next := case when v_decision = 'pass' then 'approved' else 'draft' end::content.workflow_status;
  update content.speculative_concepts s set status = v_next where s.id = p_id;
  return v_next::text;
end;
$$;

-- Any editor can take a concept back to draft, from review or once approved, to change it.
create function public.studio_reopen_concept(p_id uuid, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_status content.workflow_status;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  if pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'concept_reason_required: say why, in 10 to 1000 characters' using errcode = '22023';
  end if;
  select s.status into v_status from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_status not in ('editorial_review', 'policy_review', 'second_approval', 'external_review', 'approved') then
    raise exception 'concept_moved_on: it is %', v_status using errcode = 'P0001';
  end if;
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('speculative_concept', p_id, editorial.concept_content_hash(p_id), 'editorial', 'changes_requested',
          'staff', v_actor, pg_catalog.jsonb_build_object('taken_back_from', v_status), v_reason);
  update content.speculative_concepts s set status = 'draft' where s.id = p_id;
end;
$$;

revoke all on function editorial.concept_content_hash(uuid) from public, anon, authenticated;
revoke all on function editorial.concept_is_contributor(uuid, uuid) from public, anon, authenticated;
revoke all on function editorial.concept_reviewed_by(uuid, uuid) from public, anon, authenticated;
revoke all on function editorial.concept_requires_external(uuid) from public, anon, authenticated;
revoke all on function editorial.concept_missing_count(uuid) from public, anon, authenticated;
revoke all on function public.studio_concept_review(uuid) from public, anon, authenticated;
revoke all on function public.studio_submit_concept(uuid) from public, anon, authenticated;
revoke all on function public.studio_review_concept(jsonb, uuid, text) from public, anon, authenticated;
revoke all on function public.studio_record_concept_external_review(jsonb, uuid, text) from public, anon, authenticated;
revoke all on function public.studio_reopen_concept(uuid, text) from public, anon, authenticated;
grant execute on function public.studio_concept_review(uuid) to authenticated;
grant execute on function public.studio_submit_concept(uuid) to authenticated;
grant execute on function public.studio_review_concept(jsonb, uuid, text) to authenticated;
grant execute on function public.studio_record_concept_external_review(jsonb, uuid, text) to authenticated;
grant execute on function public.studio_reopen_concept(uuid, text) to authenticated;
