-- STU-08: a speculative concept starts as a proposal, and nothing can be drafted before the
-- editorial lead approves it (product_backlog.md STU-08; database_design.md §7.8; DL72).
--
-- This slice holds the proposal and the decision only. The concept's text, elements,
-- perspectives and assets arrive with the concept editor (STU-09, STU-10), together with the
-- columns of §7.8 left out here. Nothing about a concept is public yet.
--
-- Difference from the design: `proposal_rationale` keeps the proposer's reasons, which the
-- design passes to propose_concept without a place to store them.

create type content.concept_development_level as enum ('brief', 'profile', 'fully_developed_interactive');
create type content.hazard_sensitivity as enum ('standard', 'elevated', 'high');
grant usage on type content.concept_development_level, content.hazard_sensitivity to authenticated;

create table content.speculative_concepts (
  id                          uuid primary key default gen_random_uuid(),
  slug                        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  code_name                   text not null unique check (code_name ~ '^[A-Z0-9][A-Z0-9 -]{1,58}[A-Z0-9]$'),
  premise                     text not null check (
    premise ~ '^FICTIONAL' and char_length(premise) <= 2000
    and array_length(regexp_split_to_array(btrim(premise), '\s+'), 1) <= 150),
  proposal_rationale          text not null check (char_length(btrim(proposal_rationale)) between 10 and 1000),
  development_level           content.concept_development_level not null default 'brief',
  hazard_sensitivity          content.hazard_sensitivity not null,
  creation_approval_review_id uuid null references editorial.reviews(id) on delete restrict,
  status                      content.workflow_status not null default 'proposal',
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  created_by                  uuid null references account.users(id) on delete set null,
  updated_by                  uuid null references account.users(id) on delete set null,
  -- No concept leaves the proposal stage without a logged human approval.
  constraint ck_concepts__creation_approved check (
    status in ('proposal', 'creation_approval', 'rejected') or creation_approval_review_id is not null)
);
comment on table content.speculative_concepts is
  'Fictional concepts (Dreams & Nightmares), from proposal on. Never an evidence profile and never linked to an entity.';
create index ix_speculative_concepts__approval on content.speculative_concepts (creation_approval_review_id);

create trigger tg_speculative_concepts__audit
  before insert or update on content.speculative_concepts
  for each row execute function util.set_audit_columns();
create trigger tg_speculative_concepts__change_event
  after insert or update or delete on content.speculative_concepts
  for each row execute function util.record_change_event();

-- Staff read it; nobody writes it except through the functions below.
alter table content.speculative_concepts enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.speculative_concepts force row level security;
  end if;
end
$$;
grant select on content.speculative_concepts to authenticated;
create policy speculative_concepts_select_staff on content.speculative_concepts
  for select to authenticated using ((select util.has_staff_role('editor')));

-- ===========================================================================
-- 1. The approval on a concept is a real one, and it stays
-- ===========================================================================
create function content.concepts_approval_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.creation_approval_review_id is not distinct from old.creation_approval_review_id then
      return new;
    end if;
    if old.creation_approval_review_id is not null then
      raise exception 'concept_approval_final: the creation approval cannot change' using errcode = 'P0001';
    end if;
  end if;
  if new.creation_approval_review_id is not null and not exists (
    select 1 from editorial.reviews r
     where r.id = new.creation_approval_review_id
       and r.target_kind = 'speculative_concept' and r.target_id = new.id
       and r.review_stage = 'creation_approval' and r.decision = 'accept' and r.reviewer_kind = 'staff'
       and r.reviewer_id is distinct from new.created_by) then
    raise exception 'concept_approval_invalid: not a creation approval of this concept' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_speculative_concepts__approval_guard
  before insert or update on content.speculative_concepts
  for each row execute function content.concepts_approval_guard();

-- ===========================================================================
-- 2. Every concept is flagged as fiction and for two approvals, and that cannot be undone
-- ===========================================================================
create function content.concepts_default_flags()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
  select 'speculative_concept', new.id, f, 'Set for every concept.'
    from unnest(array['fictional_concept', 'second_approval_required']::content.policy_flag[]) as t(f);
  return null;
end;
$$;
create trigger tg_speculative_concepts__default_flags
  after insert on content.speculative_concepts
  for each row execute function content.concepts_default_flags();

create or replace function content.policy_flag_target_exists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.target_kind = 'entity'
     and not exists (select 1 from content.entities e where e.id = new.target_id) then
    raise exception 'policy flag target entity % does not exist', new.target_id using errcode = '23503';
  elsif new.target_kind = 'claim'
     and not exists (select 1 from content.claims c where c.id = new.target_id) then
    raise exception 'policy flag target claim % does not exist', new.target_id using errcode = '23503';
  elsif new.target_kind = 'asset_3d'
     and not exists (select 1 from content.assets_3d a where a.id = new.target_id) then
    raise exception 'policy flag target asset_3d % does not exist', new.target_id using errcode = '23503';
  elsif new.target_kind = 'speculative_concept'
     and not exists (select 1 from content.speculative_concepts s where s.id = new.target_id) then
    raise exception 'policy flag target concept % does not exist', new.target_id using errcode = '23503';
  end if;
  return new;
end;
$$;

create or replace function content.policy_flag_clear_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.target_kind = 'speculative_concept' and old.flag in ('fictional_concept', 'second_approval_required')
     and new.cleared_at is not null then
    raise exception 'concept_flag_permanent: % stays on every concept', old.flag using errcode = 'P0001';
  end if;
  if old.cleared_at is null and new.cleared_at is not null
     and auth.uid() is not null
     and not util.has_staff_role('senior_editor') then
    raise exception 'clearing % requires a senior editor', old.flag using errcode = '42501';
  end if;
  if old.cleared_at is not null and new.cleared_at is null then
    raise exception 'a cleared policy flag stays cleared; set a new flag' using errcode = 'P0001';
  end if;
  if new.flag is distinct from old.flag or new.target_kind is distinct from old.target_kind
     or new.target_id is distinct from old.target_id then
    raise exception 'policy flags are not re-targeted; clear and set a new flag' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- 3. The version a decision is about
-- ===========================================================================
create function editorial.concept_version_hash(p_code_name text, p_premise text, p_rationale text)
returns text
language sql
stable
set search_path = ''
as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
           pg_catalog.jsonb_build_array(p_code_name, p_premise, p_rationale)::text, 'UTF8')), 'hex');
$$;

-- ===========================================================================
-- 4. Proposing, and revising a proposal that waits or was rejected
--    p_fields: code_name, premise, hazard, rationale
-- ===========================================================================
create function public.studio_propose_concept(p_fields jsonb, p_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name    text := pg_catalog.upper(pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_fields ->> 'code_name', '')), '\s+', ' ', 'g'));
  v_premise text := pg_catalog.btrim(coalesce(p_fields ->> 'premise', ''));
  v_why     text := pg_catalog.btrim(coalesce(p_fields ->> 'rationale', ''));
  v_hazard  text := coalesce(p_fields ->> 'hazard', '');
  v_slug    text;
  v_status  content.workflow_status;
  v_id      uuid;
begin
  perform editorial.assert_editor();
  if v_name !~ '^[A-Z0-9][A-Z0-9 -]{1,58}[A-Z0-9]$' then
    raise exception 'invalid_concept_name' using errcode = '22023';
  end if;
  if v_premise !~ '^FICTIONAL' or pg_catalog.char_length(v_premise) > 2000
     or pg_catalog.array_length(pg_catalog.regexp_split_to_array(v_premise, '\s+'), 1) not between 5 and 150 then
    raise exception 'invalid_concept_premise: it starts with FICTIONAL and has 5 to 150 words' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_why) not between 10 and 1000 then
    raise exception 'invalid_concept_rationale' using errcode = '22023';
  end if;
  if v_hazard not in ('standard', 'elevated', 'high') then
    raise exception 'invalid_hazard_sensitivity' using errcode = '22023';
  end if;
  v_slug := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.lower(v_name), '[^a-z0-9]+', '-', 'g'), '-');
  if exists (select 1 from content.speculative_concepts s
              where s.slug = v_slug and s.id is distinct from p_id) then
    raise exception 'concept_exists' using errcode = '23505';
  end if;

  if p_id is null then
    insert into content.speculative_concepts (slug, code_name, premise, proposal_rationale, hazard_sensitivity)
    values (v_slug, v_name, v_premise, v_why, v_hazard::content.hazard_sensitivity)
    returning id into v_id;
    return v_id;
  end if;

  select s.status into v_status from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_status not in ('proposal', 'rejected') then
    raise exception 'concept_decided: it is %', v_status using errcode = 'P0001';
  end if;
  update content.speculative_concepts s
     set slug = v_slug, code_name = v_name, premise = v_premise, proposal_rationale = v_why,
         hazard_sensitivity = v_hazard::content.hazard_sensitivity, status = 'proposal'
   where s.id = p_id;
  return p_id;
end;
$$;

-- ===========================================================================
-- 5. The editorial lead's decision, on the version they read
-- ===========================================================================
create function public.studio_decide_concept(
  p_decision text, p_hazard text, p_id uuid, p_notes text, p_version text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := editorial.assert_editor();
  v_concept content.speculative_concepts%rowtype;
  v_notes   text := pg_catalog.btrim(coalesce(p_notes, ''));
  v_hash    text;
  v_review  uuid;
begin
  if not util.has_capability(v_actor, 'creation_approval') then
    raise exception 'not_authorised: only the editorial lead can decide on a concept' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('accept', 'reject') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_hazard is null or p_hazard not in ('standard', 'elevated', 'high') then
    raise exception 'invalid_hazard_sensitivity' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_notes) not between 10 and 1000 then
    raise exception 'concept_reason_required: say why, in 10 to 1000 characters' using errcode = '22023';
  end if;
  select s.* into v_concept from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_concept.status <> 'proposal' then
    raise exception 'concept_decided: it is %', v_concept.status using errcode = 'P0001';
  end if;
  if v_actor in (v_concept.created_by, v_concept.updated_by) then
    raise exception 'self_review: a proposer cannot decide on their own concept' using errcode = 'P0001';
  end if;
  v_hash := editorial.concept_version_hash(v_concept.code_name, v_concept.premise, v_concept.proposal_rationale);
  if p_version is distinct from v_hash then
    raise exception 'concept_changed: read it again before deciding' using errcode = 'P0001';
  end if;

  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('speculative_concept', p_id, v_hash, 'creation_approval', p_decision::content.review_decision,
          'staff', v_actor, pg_catalog.jsonb_build_object('hazard_sensitivity', p_hazard), v_notes)
  returning id into v_review;

  if p_decision = 'accept' then
    update content.speculative_concepts s
       set status = 'draft', creation_approval_review_id = v_review,
           hazard_sensitivity = p_hazard::content.hazard_sensitivity
     where s.id = p_id;
  else
    update content.speculative_concepts s set status = 'rejected' where s.id = p_id;
  end if;
end;
$$;

-- ===========================================================================
-- 6. What the Studio shows
-- ===========================================================================
create function public.studio_concepts()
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

revoke all on function content.concepts_approval_guard() from public, anon, authenticated;
revoke all on function content.concepts_default_flags() from public, anon, authenticated;
revoke all on function editorial.concept_version_hash(text, text, text) from public, anon, authenticated;
revoke all on function public.studio_propose_concept(jsonb, uuid) from public, anon, authenticated;
revoke all on function public.studio_decide_concept(text, text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.studio_concepts() from public, anon, authenticated;
grant execute on function public.studio_propose_concept(jsonb, uuid) to authenticated;
grant execute on function public.studio_decide_concept(text, text, uuid, text, text) to authenticated;
grant execute on function public.studio_concepts() to authenticated;
