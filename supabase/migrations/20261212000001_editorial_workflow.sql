-- RobotID Stage 2, slice 3 — review workflow for entity profiles and claims
-- (product_backlog.md STU-01, STU-02, STU-04, STU-05; user_journeys.md J18, J21;
--  database_design.md §10.4 transition_status / record_review).
--
-- Scope of this slice:
--   * editorial.transition_status for kind 'entity' (other kinds raise kind_not_supported)
--   * editorial.record_review for kinds 'entity' and 'claim'
--   * claims: status changes only through record_review / publish_entity; editing an
--     approved claim returns it to 'proposed'; published claims are immutable
--   * published entity profiles are locked (updating a published profile is a later slice)
--   * direct inserts into editorial.reviews are withdrawn (record_review is the only path)
-- Not in this slice: rollback_publication, withdrawal, corrections, external review records.

-- ===========================================================================
-- 1. Claims: status guard v2
-- ===========================================================================
create or replace function content.claims_status_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_skip constant text[] := array['status', 'updated_at', 'updated_by', 'created_at', 'created_by',
                                  'confidence_band', 'last_verified_at', 'reverify_due_at'];
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status = 'published' then
      raise exception 'status_guard: claims are published only by editorial.publish_entity' using errcode = 'P0001';
    end if;
    if new.status <> 'proposed' then
      raise exception 'status_guard: new claims start as proposed; approval goes through editorial.record_review'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  if old.status in ('published', 'superseded') then
    raise exception 'claim_locked: published claims cannot be edited; add a new claim instead'
      using errcode = 'P0001';
  end if;
  if new.status is distinct from old.status then
    if new.status = 'published' then
      raise exception 'status_guard: claims are published only by editorial.publish_entity' using errcode = 'P0001';
    end if;
    raise exception 'status_guard: claim status changes go through editorial.record_review' using errcode = 'P0001';
  end if;

  -- Any substantive edit after review sends the claim back for review (four-eyes, J18 step 3).
  if old.status in ('in_review', 'approved', 'rejected')
     and (pg_catalog.to_jsonb(new) - v_skip) is distinct from (pg_catalog.to_jsonb(old) - v_skip) then
    new.status := 'proposed';
  end if;
  return new;
end;
$$;

-- Adding or removing a reference changes what was reviewed: approved claims return to proposed.
create or replace function content.claim_references_reopen_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim uuid;
  v_prev  text := coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off');
begin
  if tg_op = 'DELETE' then
    v_claim := old.claim_id;
  else
    v_claim := new.claim_id;
  end if;
  if v_prev = 'on' then
    return null;
  end if;
  if exists (select 1 from content.claims c where c.id = v_claim and c.status in ('published', 'superseded')) then
    raise exception 'claim_locked: references of published claims cannot change' using errcode = 'P0001';
  end if;
  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  update content.claims c set status = 'proposed'
   where c.id = v_claim and c.status in ('in_review', 'approved', 'rejected');
  perform pg_catalog.set_config('app.workflow_txn', v_prev, true);
  return null;
end;
$$;
create trigger tg_claim_references__reopen_claim
  after insert or delete on content.claim_references
  for each row execute function content.claim_references_reopen_claim();

-- ===========================================================================
-- 2. Published entity profiles are locked outside the workflow functions
-- ===========================================================================
create or replace function content.entities_published_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;
  if old.status = 'published' then
    raise exception 'profile_locked: a published profile cannot be edited in place yet'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_entities__published_lock
  before update on content.entities
  for each row execute function content.entities_published_lock();

-- New claims on a published entity would be invisible but confusing; refuse them for now.
create or replace function content.claims_entity_not_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;
  if exists (select 1 from content.entities e where e.id = new.entity_id and e.status = 'published') then
    raise exception 'profile_locked: claims cannot be added to a published profile yet' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_claims__entity_not_published
  before insert on content.claims
  for each row execute function content.claims_entity_not_published();

-- ===========================================================================
-- 3. Version hash of a claim (reviews of claims bind to it)
-- ===========================================================================
create or replace function editorial.claim_version_hash(p_claim_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.encode(
           pg_catalog.sha256(pg_catalog.convert_to(
             pg_catalog.jsonb_build_object(
               'claim', pg_catalog.to_jsonb(c) - array['status', 'updated_at', 'updated_by', 'confidence_band',
                                                       'last_verified_at', 'reverify_due_at']::text[],
               'references', coalesce((
                 select pg_catalog.jsonb_agg(
                          pg_catalog.jsonb_build_object('snapshot_id', r.snapshot_id, 'quote', r.quote_verbatim,
                                                        'start', r.quote_char_start, 'end', r.quote_char_end)
                          order by r.id)
                   from content.claim_references r where r.claim_id = c.id), '[]'::jsonb))::text, 'UTF8')),
           'hex')
    from content.claims c
   where c.id = p_claim_id;
$$;

-- ===========================================================================
-- 4. Automated checks for an entity profile (the publish checks that need no review)
-- ===========================================================================
create or replace function editorial.entity_automated_checks(p_entity_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_entity   content.entities%rowtype;
  v_failures text[] := '{}';
begin
  select e.* into v_entity from content.entities e where e.id = p_entity_id;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.archived_at is not null then
    v_failures := pg_catalog.array_append(v_failures, 'entity_archived');
  end if;
  if v_entity.kind in ('robot', 'model') then
    if v_entity.maturity_label_code is null then
      v_failures := pg_catalog.array_append(v_failures, 'maturity_label_missing');
    end if;
    if v_entity.non_affiliation_name is null or pg_catalog.btrim(v_entity.non_affiliation_name) = '' then
      v_failures := pg_catalog.array_append(v_failures, 'non_affiliation_name_missing');
    end if;
  end if;
  if exists (select 1 from content.claims c
              where c.entity_id = p_entity_id and c.status in ('proposed', 'in_review') and c.rank <> 'deprecated') then
    v_failures := pg_catalog.array_append(v_failures, 'claims_pending_review');
  end if;
  if not exists (select 1 from content.claims c
                  where c.entity_id = p_entity_id and c.status in ('approved', 'published') and c.rank <> 'deprecated') then
    v_failures := pg_catalog.array_append(v_failures, 'no_approved_claims');
  end if;
  if exists (select 1 from content.claims c
              where c.entity_id = p_entity_id and c.status in ('approved', 'published') and c.rank <> 'deprecated'
                and not exists (select 1 from content.claim_references r where r.claim_id = c.id and r.quote_verified)) then
    v_failures := pg_catalog.array_append(v_failures, 'claim_without_verified_quote');
  end if;
  if exists (select 1 from content.claims c
              where c.entity_id = p_entity_id and c.status in ('approved', 'published') and c.rank <> 'deprecated'
                and c.last_verified_at is null) then
    v_failures := pg_catalog.array_append(v_failures, 'claim_missing_last_verified_at');
  end if;
  if exists (select 1 from content.claims c
              where c.entity_id = p_entity_id and c.status in ('approved', 'published') and c.rank <> 'deprecated'
                and c.confidence_band = 'low' and not c.show_unverified_label) then
    v_failures := pg_catalog.array_append(v_failures, 'low_confidence_claim_unlabelled');
  end if;
  if exists (select 1 from content.claims c
              where c.entity_id = p_entity_id and c.status in ('approved', 'published') and c.rank <> 'deprecated'
                and c.inference and c.inference_reviewer_id is null) then
    v_failures := pg_catalog.array_append(v_failures, 'inference_without_reviewer');
  end if;
  return v_failures;
end;
$$;

-- ===========================================================================
-- 5. Review gate of an entity on its current version hash (mirrors publish_entity checks 2–4)
-- ===========================================================================
create or replace function editorial.entity_review_gate(p_entity_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_entity           content.entities%rowtype;
  v_hash             text;
  v_flags            content.policy_flag[];
  v_requires_second  boolean;
  v_requires_policy  boolean;
  v_submitter        uuid;
  v_editorial_ok     boolean;
  v_editorial_ids    uuid[];
  v_policy_reviewers uuid[];
  v_policy_ok        boolean;
  v_uplift_ok        boolean;
  v_second_ok        boolean := false;
begin
  select e.* into v_entity from content.entities e where e.id = p_entity_id;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  v_hash := editorial.entity_version_hash(p_entity_id);

  select coalesce(pg_catalog.array_agg(f.flag), '{}') into v_flags
    from content.content_policy_flags f
   where f.target_kind = 'entity' and f.target_id = p_entity_id and f.cleared_at is null;
  v_requires_second := v_flags && array['second_approval_required', 'defence_variant',
                                        'policy_level_only', 'sensitive_system_no_3d']::content.policy_flag[];
  v_requires_policy := v_requires_second or ('content_note'::content.policy_flag = any (v_flags));

  -- Who submitted the current version (the latest passing automated check).
  select r.reviewer_id into v_submitter
    from editorial.reviews r
   where r.target_kind = 'entity' and r.target_id = p_entity_id
     and r.review_stage = 'automated_checks' and r.decision = 'pass'
   order by r.decided_at desc, r.created_at desc limit 1;

  select coalesce(pg_catalog.array_agg(distinct r.reviewer_id), '{}') into v_editorial_ids
    from editorial.reviews r
   where r.target_kind = 'entity' and r.target_id = p_entity_id and r.target_version_hash = v_hash
     and r.review_stage = 'editorial' and r.decision in ('accept', 'pass') and r.reviewer_kind = 'staff'
     and r.reviewer_id is distinct from v_entity.created_by
     and r.reviewer_id is distinct from v_submitter;
  v_editorial_ok := pg_catalog.cardinality(v_editorial_ids) > 0;

  select coalesce(pg_catalog.array_agg(distinct r.reviewer_id), '{}') into v_policy_reviewers
    from editorial.reviews r
   where r.target_kind = 'entity' and r.target_id = p_entity_id and r.target_version_hash = v_hash
     and r.review_stage = 'policy' and r.reviewer_id is not null;

  v_policy_ok := exists (
    select 1 from editorial.reviews r
     where r.target_kind = 'entity' and r.target_id = p_entity_id and r.target_version_hash = v_hash
       and r.review_stage = 'policy' and r.decision = 'pass' and r.reviewer_kind = 'staff'
       and util.has_capability(r.reviewer_id, 'policy_review'));
  v_uplift_ok := exists (
    select 1 from editorial.reviews r
     where r.target_kind = 'entity' and r.target_id = p_entity_id and r.target_version_hash = v_hash
       and r.review_stage = 'uplift_test' and r.decision = 'pass' and r.reviewer_kind = 'staff'
       and util.has_capability(r.reviewer_id, 'policy_review'));

  v_second_ok := exists (
    select 1 from editorial.reviews r
     where r.target_kind = 'entity' and r.target_id = p_entity_id and r.target_version_hash = v_hash
       and r.review_stage = 'second_approval' and r.decision in ('accept', 'pass') and r.reviewer_kind = 'staff'
       and util.staff_role_of(r.reviewer_id) is not distinct from 'senior_editor'::editorial.staff_role
       and r.reviewer_id is distinct from v_entity.created_by
       and not (r.reviewer_id = any (v_editorial_ids))
       and not (r.reviewer_id = any (v_policy_reviewers)));

  return pg_catalog.jsonb_build_object(
    'hash', v_hash,
    'submitted_by', v_submitter,
    'requires_policy', v_requires_policy,
    'requires_second', v_requires_second,
    'editorial_ok', v_editorial_ok,
    'policy_ok', v_policy_ok and v_uplift_ok,
    'second_ok', v_second_ok);
end;
$$;

-- ===========================================================================
-- 6. editorial.transition_status (§10.4) — entity profiles
--    draft → automated_checks (runs checks; pass → editorial_review, fail → stays draft)
--    editorial_review → policy_review | approved      (needs an independent editorial accept)
--    policy_review → second_approval | approved       (needs policy pass + uplift pass)
--    second_approval → approved                       (needs a valid second approval)
--    editorial_review | policy_review | second_approval | approved → draft (note required)
--    → published only through editorial.publish_entity
-- Returns {status, failures}.
-- ===========================================================================
create or replace function editorial.transition_status(
  p_kind content.content_kind,
  p_id   uuid,
  p_to   content.workflow_status,
  p_note text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor    uuid := auth.uid();
  v_entity   content.entities%rowtype;
  v_gate     jsonb;
  v_failures text[] := '{}';
  v_to       content.workflow_status := p_to;
begin
  if v_actor is null or not util.has_staff_role('editor') then
    raise exception 'not_authorised: transition_status requires an editor, senior editor or admin'
      using errcode = '42501';
  end if;
  if p_kind is distinct from 'entity'::content.content_kind then
    raise exception 'kind_not_supported: transition_status supports only entity in this slice'
      using errcode = '0A000';
  end if;

  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.archived_at is not null then
    raise exception 'entity_archived' using errcode = 'P0001';
  end if;

  if p_to = 'published' then
    raise exception 'illegal_transition: use publish_entity to publish' using errcode = 'P0001';
  end if;

  if not (
       (v_entity.status = 'draft' and p_to = 'automated_checks')
    or (v_entity.status = 'editorial_review' and p_to in ('policy_review', 'approved', 'draft'))
    or (v_entity.status = 'policy_review' and p_to in ('second_approval', 'approved', 'draft'))
    or (v_entity.status = 'second_approval' and p_to in ('approved', 'draft'))
    or (v_entity.status = 'approved' and p_to = 'draft')
  ) then
    raise exception 'illegal_transition: % → %', v_entity.status, p_to using errcode = 'P0001';
  end if;

  if p_to = 'draft' and (p_note is null or pg_catalog.btrim(p_note) = '') then
    raise exception 'note_required: say why the profile goes back to draft' using errcode = '22023';
  end if;

  if p_to = 'automated_checks' then
    v_failures := editorial.entity_automated_checks(p_id);
    insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                   reviewer_kind, reviewer_id, checklist_json, notes)
    values ('entity', p_id, editorial.entity_version_hash(p_id), 'automated_checks',
            case when pg_catalog.cardinality(v_failures) = 0 then 'pass' else 'fail' end::content.review_decision,
            'staff', v_actor, pg_catalog.jsonb_build_object('failures', pg_catalog.to_jsonb(v_failures)),
            nullif(pg_catalog.btrim(coalesce(p_note, '')), ''));
    v_to := case when pg_catalog.cardinality(v_failures) = 0 then 'editorial_review' else 'draft' end;
  elsif p_to <> 'draft' then
    v_gate := editorial.entity_review_gate(p_id);
    if v_entity.status = 'editorial_review' then
      if not (v_gate ->> 'editorial_ok')::boolean then
        v_failures := pg_catalog.array_append(v_failures, 'editorial_approval_missing');
      end if;
      if p_to = 'approved' and (v_gate ->> 'requires_policy')::boolean then
        v_failures := pg_catalog.array_append(v_failures, 'policy_review_required');
      end if;
      if p_to = 'policy_review' and not (v_gate ->> 'requires_policy')::boolean then
        v_failures := pg_catalog.array_append(v_failures, 'policy_review_not_required');
      end if;
    elsif v_entity.status = 'policy_review' then
      if not (v_gate ->> 'policy_ok')::boolean then
        v_failures := pg_catalog.array_append(v_failures, 'policy_review_missing');
      end if;
      if p_to = 'approved' and (v_gate ->> 'requires_second')::boolean then
        v_failures := pg_catalog.array_append(v_failures, 'second_approval_required');
      end if;
      if p_to = 'second_approval' and not (v_gate ->> 'requires_second')::boolean then
        v_failures := pg_catalog.array_append(v_failures, 'second_approval_not_required');
      end if;
    elsif v_entity.status = 'second_approval' then
      if not (v_gate ->> 'second_ok')::boolean then
        v_failures := pg_catalog.array_append(v_failures, 'second_approval_missing');
      end if;
    end if;
    if pg_catalog.cardinality(v_failures) > 0 then
      raise exception 'transition_blocked: %', pg_catalog.array_to_string(v_failures, ', ')
        using errcode = 'P0001', detail = pg_catalog.to_jsonb(v_failures)::text;
    end if;
  end if;

  if v_to is distinct from v_entity.status then
    perform pg_catalog.set_config('app.workflow_txn', 'on', true);
    update content.entities e set status = v_to where e.id = p_id;
    perform pg_catalog.set_config('app.workflow_txn', 'off', true);
  end if;

  return pg_catalog.jsonb_build_object('status', v_to, 'failures', pg_catalog.to_jsonb(v_failures));
end;
$$;

-- ===========================================================================
-- 7. editorial.record_review (§10.4) — the only way to write editorial.reviews
-- ===========================================================================
create or replace function editorial.record_review(
  p_kind          content.content_kind,
  p_id            uuid,
  p_stage         content.review_stage,
  p_decision      content.review_decision,
  p_checklist     jsonb default '{}'::jsonb,
  p_notes         text default null,
  p_external_name text default null,
  p_external_role text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := auth.uid();
  v_entity  content.entities%rowtype;
  v_claim   content.claims%rowtype;
  v_gate    jsonb;
  v_hash    text;
  v_notes   text := nullif(pg_catalog.btrim(coalesce(p_notes, '')), '');
  v_back    boolean := false;
  v_id      uuid;
begin
  if v_actor is null or not util.has_staff_role('editor') then
    raise exception 'not_authorised: record_review requires an editor, senior editor or admin'
      using errcode = '42501';
  end if;
  if p_checklist is null or pg_catalog.jsonb_typeof(p_checklist) <> 'object' then
    raise exception 'checklist_must_be_object' using errcode = '22023';
  end if;
  if p_decision in ('reject', 'changes_requested', 'fail', 'unsure') and v_notes is null then
    raise exception 'note_required: give a reason for this decision' using errcode = '22023';
  end if;

  -- ---------------------------------------------------------------- claims
  if p_kind = 'claim' then
    if p_stage is distinct from 'claim'::content.review_stage then
      raise exception 'stage_not_allowed: claims take stage claim' using errcode = '22023';
    end if;
    if p_decision not in ('accept', 'reject') then
      raise exception 'decision_not_allowed: claims take accept or reject' using errcode = '22023';
    end if;
    select c.* into v_claim from content.claims c where c.id = p_id for update;
    if not found then
      raise exception 'claim_not_found' using errcode = 'P0002';
    end if;
    if v_claim.status not in ('proposed', 'in_review') then
      raise exception 'claim_not_reviewable: claim is %', v_claim.status using errcode = 'P0001';
    end if;
    if v_claim.created_by = v_actor or v_claim.updated_by = v_actor then
      raise exception 'self_review: you wrote or last edited this claim; another editor must review it'
        using errcode = 'P0001';
    end if;
    if p_decision = 'accept' and not exists (
         select 1 from content.claim_references r where r.claim_id = p_id and r.quote_verified) then
      raise exception 'claim_quote_not_verified: a claim needs a verified verbatim quote before approval'
        using errcode = 'P0001';
    end if;

    insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                   reviewer_kind, reviewer_id, checklist_json, notes)
    values ('claim', p_id, editorial.claim_version_hash(p_id), 'claim', p_decision,
            'staff', v_actor, p_checklist, v_notes)
    returning id into v_id;

    perform pg_catalog.set_config('app.workflow_txn', 'on', true);
    update content.claims c
       set status = case when p_decision = 'accept' then 'approved' else 'rejected' end::content.claim_status,
           last_verified_at = case when p_decision = 'accept' then pg_catalog.now() else c.last_verified_at end
     where c.id = p_id;
    perform pg_catalog.set_config('app.workflow_txn', 'off', true);
    return v_id;
  end if;

  -- ---------------------------------------------------------------- entities
  if p_kind is distinct from 'entity'::content.content_kind then
    raise exception 'kind_not_supported: record_review supports entity and claim in this slice'
      using errcode = '0A000';
  end if;
  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  v_gate := editorial.entity_review_gate(p_id);
  v_hash := v_gate ->> 'hash';

  if p_stage = 'editorial' then
    if v_entity.status <> 'editorial_review' then
      raise exception 'wrong_stage: profile is %, not in editorial review', v_entity.status using errcode = 'P0001';
    end if;
    if p_decision not in ('accept', 'changes_requested', 'reject') then
      raise exception 'decision_not_allowed: editorial review takes accept, changes_requested or reject'
        using errcode = '22023';
    end if;
    if v_actor = v_entity.created_by or v_actor::text = (v_gate ->> 'submitted_by') then
      raise exception 'self_review: the author or submitter cannot do the editorial review' using errcode = 'P0001';
    end if;
    v_back := p_decision in ('changes_requested', 'reject');

  elsif p_stage in ('policy', 'uplift_test') then
    if v_entity.status <> 'policy_review' then
      raise exception 'wrong_stage: profile is %, not in policy review', v_entity.status using errcode = 'P0001';
    end if;
    if not util.has_capability(v_actor, 'policy_review') then
      raise exception 'not_authorised: policy reviews need the policy_review capability' using errcode = '42501';
    end if;
    if p_decision not in ('pass', 'fail', 'unsure') then
      raise exception 'decision_not_allowed: policy and uplift reviews take pass, fail or unsure' using errcode = '22023';
    end if;
    if v_actor = v_entity.created_by then
      raise exception 'self_review: the author cannot do the policy review' using errcode = 'P0001';
    end if;
    -- DNX §10: a failed or unsure uplift test, or a failed policy review, returns the item to draft.
    v_back := p_decision in ('fail', 'unsure');

  elsif p_stage = 'second_approval' then
    if v_entity.status <> 'second_approval' then
      raise exception 'wrong_stage: profile is %, not awaiting second approval', v_entity.status using errcode = 'P0001';
    end if;
    if util.staff_role_of(v_actor) is distinct from 'senior_editor'::editorial.staff_role then
      raise exception 'not_authorised: second approval needs a senior editor' using errcode = '42501';
    end if;
    if p_decision not in ('accept', 'reject') then
      raise exception 'decision_not_allowed: second approval takes accept or reject' using errcode = '22023';
    end if;
    if v_actor = v_entity.created_by
       or exists (select 1 from editorial.reviews r
                   where r.target_kind = 'entity' and r.target_id = p_id and r.target_version_hash = v_hash
                     and r.review_stage in ('editorial', 'policy', 'uplift_test') and r.reviewer_id = v_actor) then
      raise exception 'self_review: the second approver must not be the author or an earlier reviewer'
        using errcode = 'P0001';
    end if;
    v_back := p_decision = 'reject';

  else
    raise exception 'stage_not_supported: % reviews are not available in this slice', p_stage using errcode = '0A000';
  end if;

  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('entity', p_id, v_hash, p_stage, p_decision, 'staff', v_actor, p_checklist, v_notes)
  returning id into v_id;

  if v_back then
    perform pg_catalog.set_config('app.workflow_txn', 'on', true);
    update content.entities e set status = 'draft' where e.id = p_id;
    perform pg_catalog.set_config('app.workflow_txn', 'off', true);
  end if;
  return v_id;
end;
$$;

-- record_review is now the only way to write reviews (comment in 20261210000012).
drop policy reviews_insert_staff on editorial.reviews;
revoke insert on editorial.reviews from authenticated;

revoke all on function editorial.claim_version_hash(uuid) from public, anon, authenticated;
revoke all on function editorial.entity_automated_checks(uuid) from public, anon, authenticated;
revoke all on function editorial.entity_review_gate(uuid) from public, anon, authenticated;
revoke all on function editorial.transition_status(content.content_kind, uuid, content.workflow_status, text)
  from public, anon, authenticated;
revoke all on function editorial.record_review(content.content_kind, uuid, content.review_stage,
  content.review_decision, jsonb, text, text, text) from public, anon, authenticated;
revoke all on function content.claim_references_reopen_claim() from public, anon, authenticated;
revoke all on function content.claims_entity_not_published() from public, anon, authenticated;
