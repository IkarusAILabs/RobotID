-- DNM-13: a concept does not outlive its evidence (product_backlog.md DNM-13, STU-13).
--
-- The Studio marks a concept for another review when
--   * a newer copy of a source it quotes no longer contains the quote, or
--   * a claim about a robot that rests on the same source is retired from its published profile.
-- Someone who did not write the concept then says why it still holds, or takes it back to draft.
-- Readers keep the published copy meanwhile; a senior editor can withdraw it at any time.
--
-- Concept elements quote their source themselves and have no claim_id, so the source is the link.
-- Drafts that were never published are left out: their quotes are still being chosen.

create table content.concept_evidence_flags (
  id               uuid primary key default gen_random_uuid(),
  concept_id       uuid not null references content.speculative_concepts(id) on delete cascade,
  source_id        uuid not null references staging.sources(id) on delete restrict,
  claim_id         uuid null references content.claims(id) on delete cascade,
  raised_at        timestamptz not null default now(),
  resolved_at      timestamptz null,
  resolved_by      uuid null references account.users(id) on delete set null,
  resolution_note  text null check (char_length(btrim(resolution_note)) between 10 and 1000),
  constraint ck_concept_evidence_flags__resolved_with_note check ((resolved_at is null) = (resolution_note is null))
);
comment on table content.concept_evidence_flags is
  'Changes in the evidence behind a concept. claim_id is the retired claim; null: a quote is not in the newest copy of the source.';
create unique index uq_concept_evidence_flags__open on content.concept_evidence_flags (concept_id, source_id, claim_id)
  nulls not distinct where resolved_at is null;
create index ix_concept_evidence_flags__source on content.concept_evidence_flags (source_id);
create index ix_concept_evidence_flags__claim on content.concept_evidence_flags (claim_id);
create index ix_concept_evidence_flags__resolved_by on content.concept_evidence_flags (resolved_by);

create trigger tg_concept_evidence_flags__change_event
  after insert or update or delete on content.concept_evidence_flags
  for each row execute function util.record_change_event();

-- Staff read; only the functions below write.
alter table content.concept_evidence_flags enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.concept_evidence_flags force row level security;
  end if;
end
$$;
grant select on content.concept_evidence_flags to authenticated;
create policy concept_evidence_flags_select_staff on content.concept_evidence_flags
  for select to authenticated using ((select util.has_staff_role('editor')));

-- ===========================================================================
-- 1. Raising a flag
-- ===========================================================================
create function editorial.flag_concept_evidence(p_concept_ids uuid[], p_source_id uuid, p_claim_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  for v_id in
    select s.id from content.speculative_concepts s
     where s.id = any (p_concept_ids)
       and (s.published_version_id is not null
            or s.status in ('editorial_review', 'policy_review', 'second_approval', 'external_review', 'approved'))
     order by s.id
       for update
  loop
    insert into content.concept_evidence_flags (concept_id, source_id, claim_id)
    values (v_id, p_source_id, p_claim_id)
    on conflict do nothing;
    update content.speculative_concepts s set status = 'due_for_review' where s.id = v_id and s.status = 'published';
  end loop;
end;
$$;

create function content.source_snapshots_flag_concepts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform editorial.flag_concept_evidence(
    (select pg_catalog.array_agg(distinct e.concept_id)
       from content.concept_elements e
       join staging.source_snapshots ss on ss.id = e.source_snapshot_id
      where ss.source_id = new.source_id
        and pg_catalog.strpos(new.normalised_text, e.quote_verbatim) = 0),
    new.source_id, null);
  return null;
end;
$$;
create trigger tg_source_snapshots__flag_concepts
  after insert on staging.source_snapshots
  for each row when (new.normalised_text is not null)
  execute function content.source_snapshots_flag_concepts();

create function content.claims_flag_concepts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source uuid;
begin
  for v_source in
    select distinct ss.source_id
      from content.claim_references cr
      join staging.source_snapshots ss on ss.id = cr.snapshot_id
     where cr.claim_id = new.id
  loop
    perform editorial.flag_concept_evidence(
      (select pg_catalog.array_agg(distinct e.concept_id)
         from content.concept_elements e
         join staging.source_snapshots ss on ss.id = e.source_snapshot_id
        where ss.source_id = v_source),
      v_source, new.id);
  end loop;
  return null;
end;
$$;
create trigger tg_claims__flag_concepts
  after update of status on content.claims
  for each row when (new.status = 'superseded' and old.status is distinct from new.status)
  execute function content.claims_flag_concepts();

-- ===========================================================================
-- 2. Nothing is published on evidence that nobody looked at again
-- ===========================================================================
create function content.concepts_evidence_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from content.concept_evidence_flags f where f.concept_id = new.id and f.resolved_at is null) then
    raise exception 'concept_evidence_open: check the changed evidence first' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_speculative_concepts__evidence_guard
  before update of status on content.speculative_concepts
  for each row when (new.status = 'published')
  execute function content.concepts_evidence_guard();

-- ===========================================================================
-- 3. What the Studio shows, and the answer to a flag
-- ===========================================================================
create function editorial.concept_evidence(p_concept_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id', f.id, 'source_title', coalesce(src.title, src.url), 'source_url', src.url,
           'raised_on', f.raised_at::date, 'resolved_on', f.resolved_at::date, 'note', f.resolution_note,
           'claim', (select pg_catalog.jsonb_build_object('robot', n.canonical_name, 'entity_id', n.id,
                              'property', c.property, 'value', c.value_raw_text, 'reason', c.deprecation_reason)
                       from content.claims c join content.entities n on n.id = c.entity_id where c.id = f.claim_id),
           'elements', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('body', e.body, 'quote', e.quote_verbatim)
                      order by e.sort_order, e.created_at, e.id)
               from content.concept_elements e
               join staging.source_snapshots ss on ss.id = e.source_snapshot_id
              where e.concept_id = f.concept_id and ss.source_id = f.source_id), '[]'::jsonb))
         order by (f.resolved_at is not null), f.raised_at desc, f.id), '[]'::jsonb)
    from content.concept_evidence_flags f
    join staging.sources src on src.id = f.source_id
   where f.concept_id = p_concept_id;
$$;

-- The concept still holds. The last answer puts it back to published.
create function public.studio_settle_concept_evidence(p_flag_id uuid, p_note text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := editorial.assert_editor();
  v_note    text := pg_catalog.btrim(coalesce(p_note, ''));
  v_concept uuid;
begin
  if pg_catalog.char_length(v_note) not between 10 and 1000 then
    raise exception 'concept_reason_required: say why, in 10 to 1000 characters' using errcode = '22023';
  end if;
  select f.concept_id into v_concept from content.concept_evidence_flags f where f.id = p_flag_id;
  if not found then
    raise exception 'concept_evidence_settled: it is not there' using errcode = 'P0001';
  end if;
  perform 1 from content.speculative_concepts s where s.id = v_concept for update;
  if editorial.concept_is_contributor(v_concept, v_actor) then
    raise exception 'concept_own_evidence: someone who did not write the concept checks it' using errcode = '42501';
  end if;
  update content.concept_evidence_flags f
     set resolved_at = pg_catalog.now(), resolved_by = v_actor, resolution_note = v_note
   where f.id = p_flag_id and f.resolved_at is null;
  if not found then
    raise exception 'concept_evidence_settled: someone already did' using errcode = 'P0001';
  end if;
  update content.speculative_concepts s set status = 'published'
   where s.id = v_concept and s.status = 'due_for_review'
     and not exists (select 1 from content.concept_evidence_flags f where f.concept_id = s.id and f.resolved_at is null);
end;
$$;

-- As in 20270116000001, with the changes in the evidence.
create or replace function public.studio_concept_review(p_id uuid)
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
             'version', v_hash, 'slug', s.slug,
             'published_version', (select v.version_no from editorial.profile_versions v where v.id = s.published_version_id),
             'versions', (select count(*) from editorial.profile_versions v
                           where v.content_kind = 'speculative_concept' and v.content_id = s.id),
             'published_on', (select v.created_at::date from editorial.profile_versions v where v.id = s.published_version_id), 'missing', editorial.concept_missing_count(s.id),
             'contributor', editorial.concept_is_contributor(s.id, v_actor),
             'reviewed_before', editorial.concept_reviewed_by(s.id, v_actor),
             'can_policy', util.has_capability(v_actor, 'policy_review'),
             'is_senior', coalesce(util.staff_role_of(v_actor) = 'senior_editor', false),
             'requires_external', editorial.concept_requires_external(s.id),
             'evidence', editorial.concept_evidence(s.id),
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

-- As in 20270116000001, also from due for review.
create or replace function public.studio_reopen_concept(p_id uuid, p_reason text)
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
  if v_status not in ('editorial_review', 'policy_review', 'second_approval', 'external_review', 'approved', 'published', 'due_for_review', 'withdrawn') then
    raise exception 'concept_moved_on: it is %', v_status using errcode = 'P0001';
  end if;
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('speculative_concept', p_id, editorial.concept_content_hash(p_id), 'editorial', 'changes_requested',
          'staff', v_actor, pg_catalog.jsonb_build_object('taken_back_from', v_status), v_reason);
  update content.speculative_concepts s set status = 'draft' where s.id = p_id;
end;
$$;

-- As in 20270110000001, with the number of changes to check.
create or replace function public.studio_concepts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  return pg_catalog.jsonb_build_object(
    'can_decide', util.has_capability(v_actor, 'creation_approval'),
    'concepts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', s.id, 'code_name', s.code_name, 'premise', s.premise, 'rationale', s.proposal_rationale,
               'hazard', s.hazard_sensitivity, 'status', s.status, 'proposed_on', s.created_at::date,
               'evidence_open', (select count(*) from content.concept_evidence_flags f
                                  where f.concept_id = s.id and f.resolved_at is null),
               'mine', coalesce(v_actor in (s.created_by, s.updated_by), false),
               'version', editorial.concept_version_hash(s.code_name, s.premise, s.proposal_rationale),
               'decisions', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'id', r.id, 'decision', r.decision, 'notes', r.notes,
                          'decided_on', r.decided_at::date, 'by_me', r.reviewer_id = v_actor)
                        order by r.decided_at desc, r.id)
                   from editorial.reviews r
                  where r.target_kind = 'speculative_concept' and r.target_id = s.id
                    and r.review_stage = 'creation_approval'), '[]'::jsonb))
             order by (s.status <> 'proposal'), s.created_at desc, s.id)
        from content.speculative_concepts s), '[]'::jsonb));
end;
$$;

revoke all on function editorial.flag_concept_evidence(uuid[], uuid, uuid) from public, anon, authenticated;
revoke all on function content.source_snapshots_flag_concepts() from public, anon, authenticated;
revoke all on function content.claims_flag_concepts() from public, anon, authenticated;
revoke all on function content.concepts_evidence_guard() from public, anon, authenticated;
revoke all on function editorial.concept_evidence(uuid) from public, anon, authenticated;
revoke all on function public.studio_settle_concept_evidence(uuid, text) from public, anon, authenticated;
grant execute on function public.studio_settle_concept_evidence(uuid, text) to authenticated;
