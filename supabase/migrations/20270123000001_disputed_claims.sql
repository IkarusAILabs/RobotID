-- EVD-07: a claim that someone disputes reads "Allegation, disputed", never as a fact
-- (product_backlog.md EVD-07; database_design.md §7.4 is_allegation_disputed).
--
-- An editor marks the claim and writes what the other side says; both are published with it.
-- While a claim of the next version carries the mark, the profile needs a signed review by
-- someone outside the team (STU-14), and that cannot be dropped. Marking only adds checks, so
-- any editor may do it. Removing the mark takes a check away, so it needs a senior editor who
-- did not write the claim; the external review then stays required until it is dropped with a
-- reason. Every change is logged by tg_claims__change_event.
--
-- The note is qualifiers_json ->> 'dispute_note'. The mark and the qualifiers are already part
-- of the claim's and the profile's version hash and of the snapshot, so a change to either one
-- needs its reviews again.

-- ===========================================================================
-- 1. A disputed claim makes the external review compulsory
-- ===========================================================================
create function editorial.disputed_claim_ids(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(c.id order by c.id), '[]'::jsonb)
    from content.claims c
   where c.entity_id = p_entity_id and c.is_allegation_disputed
     and c.rank <> 'deprecated' and c.status not in ('rejected', 'superseded');
$$;

-- As in 20270108000002, with the disputed claims.
create or replace function editorial.external_review_state(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with h as (
    select editorial.entity_version_hash(p_entity_id) as hash,
           editorial.disputed_claim_ids(p_entity_id) as disputed),
  r as (
    select v.*, v.target_version_hash = h.hash as is_current
      from editorial.reviews v cross join h
     where v.target_kind = 'entity' and v.target_id = p_entity_id
       and v.review_stage = 'external' and v.reviewer_kind = 'external')
  select pg_catalog.jsonb_build_object(
    'requires_external', pg_catalog.jsonb_array_length((select h.disputed from h)) > 0 or exists (
      select 1 from content.content_policy_flags f
       where f.target_kind = 'entity' and f.target_id = p_entity_id
         and f.flag = 'external_review_required' and f.cleared_at is null),
    'disputed_claims', (select h.disputed from h),
    -- A failed review stands until the profile changes: a second opinion cannot outvote it.
    'external_ok', exists (select 1 from r where r.is_current and r.decision = 'pass')
                   and not exists (select 1 from r where r.is_current and r.decision = 'fail'),
    'external_failed', exists (select 1 from r where r.is_current and r.decision = 'fail'),
    'external_reviews', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', r.id, 'name', r.external_reviewer_name, 'role', r.external_reviewer_role,
               'scope', r.checklist_json ->> 'scope', 'reviewed_on', r.checklist_json ->> 'reviewed_on',
               'document', r.checklist_json ->> 'document', 'decision', r.decision, 'current', r.is_current)
             order by r.decided_at desc, r.created_at desc, r.id)
        from r), '[]'::jsonb));
$$;

-- ===========================================================================
-- 2. Marking a claim, changing its note, and removing the mark
-- ===========================================================================
create function public.studio_set_claim_disputed(p_claim_id uuid, p_disputed boolean, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_claim  content.claims%rowtype;
  v_status content.workflow_status;
  v_note   text := pg_catalog.btrim(coalesce(p_note, ''));
begin
  select c.* into v_claim from content.claims c where c.id = p_claim_id for update;
  if not found then
    raise exception 'claim_not_found' using errcode = 'P0002';
  end if;
  -- The mark changes the version, so it would undo the reviews of one that is being reviewed.
  select e.status into v_status from content.entities e where e.id = v_claim.entity_id for update;
  if v_status <> 'draft' then
    raise exception 'dispute_needs_draft: profile is %', v_status using errcode = 'P0001';
  end if;
  if v_claim.status = 'superseded' or v_claim.rank = 'deprecated' then
    raise exception 'claim_retired: it is not in the next version' using errcode = 'P0001';
  end if;
  if p_disputed is null or (p_disputed and pg_catalog.char_length(v_note) not between 20 and 500) then
    raise exception 'dispute_note_required: say who disputes it and what they say, in 20 to 500 characters'
      using errcode = '22023';
  end if;
  if not p_disputed then
    if not v_claim.is_allegation_disputed then
      raise exception 'claim_not_disputed' using errcode = 'P0001';
    end if;
    if not util.has_staff_role('senior_editor') then
      raise exception 'not_authorised: only a senior editor can remove the disputed mark' using errcode = '42501';
    end if;
    if v_claim.created_by = v_actor then
      raise exception 'self_review: the author cannot remove the disputed mark' using errcode = 'P0001';
    end if;
  end if;

  if p_disputed then
    insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('entity', v_claim.entity_id, 'external_review_required',
            'A claim is marked as a disputed allegation (' || v_claim.property || ').')
    on conflict (target_kind, target_id, flag) where cleared_at is null do nothing;
  end if;

  -- A published claim stays published (the next version is reviewed as a whole); any other
  -- claim goes back for another editor's review.
  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  update content.claims c
     set is_allegation_disputed = p_disputed,
         qualifiers_json = case
           when p_disputed then c.qualifiers_json || pg_catalog.jsonb_build_object('dispute_note', v_note)
           else c.qualifiers_json - 'dispute_note' end,
         status = case when c.status = 'published' then c.status else 'proposed'::content.claim_status end
   where c.id = p_claim_id;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
end;
$$;

revoke all on function editorial.disputed_claim_ids(uuid) from public, anon, authenticated;
revoke all on function editorial.external_review_state(uuid) from public, anon, authenticated;
revoke all on function public.studio_set_claim_disputed(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.studio_set_claim_disputed(uuid, boolean, text) to authenticated;
