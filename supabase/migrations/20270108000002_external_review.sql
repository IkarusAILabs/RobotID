-- STU-14: external review records (product_backlog.md STU-14; architecture_overview.md §7.3).
--
-- Some profiles need someone outside the team to review them. Any editor can require it; only a
-- senior editor who did not write the profile can drop the requirement. External reviewers have
-- no account: a senior editor records their signed review, bound to the version they read.
-- While the review is required and missing, the profile cannot become approved or published.
-- The signed document itself stays where the team keeps it; the record says where.

-- ===========================================================================
-- 1. What the current version has
-- ===========================================================================
create function editorial.external_review_state(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with h as (select editorial.entity_version_hash(p_entity_id) as hash),
  r as (
    select v.*, v.target_version_hash = h.hash as is_current
      from editorial.reviews v cross join h
     where v.target_kind = 'entity' and v.target_id = p_entity_id
       and v.review_stage = 'external' and v.reviewer_kind = 'external')
  select pg_catalog.jsonb_build_object(
    'requires_external', exists (
      select 1 from content.content_policy_flags f
       where f.target_kind = 'entity' and f.target_id = p_entity_id
         and f.flag = 'external_review_required' and f.cleared_at is null),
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

-- The Studio reads the gate through studio_entity; the older keys are unchanged.
alter function editorial.entity_review_gate(uuid) rename to entity_review_gate_base;
create function editorial.entity_review_gate(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.entity_review_gate_base(p_entity_id) || editorial.external_review_state(p_entity_id);
$$;

-- ===========================================================================
-- 2. No approval and no publication without it, whichever function makes the change
-- ===========================================================================
create function content.entities_external_review_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
begin
  if new.status in ('approved', 'published') and new.status is distinct from old.status then
    v_state := editorial.external_review_state(new.id);
    if (v_state ->> 'requires_external')::boolean and not (v_state ->> 'external_ok')::boolean then
      raise exception 'transition_blocked: external_review_missing' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
create trigger tg_entities__external_review_guard
  before update of status on content.entities
  for each row execute function content.entities_external_review_guard();

-- ===========================================================================
-- 3. Requiring it, and dropping the requirement
-- ===========================================================================
create function public.studio_require_external_review(p_id uuid, p_reason text, p_required boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_entity content.entities%rowtype;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  if p_required is null or pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'external_reason_required: say why, in 10 to 1000 characters' using errcode = '22023';
  end if;
  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.status = 'withdrawn' then
    raise exception 'profile_withdrawn' using errcode = 'P0001';
  end if;

  if p_required then
    insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('entity', p_id, 'external_review_required', v_reason)
    on conflict (target_kind, target_id, flag) where cleared_at is null do nothing;
    return;
  end if;

  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: only a senior editor can drop an external review' using errcode = '42501';
  end if;
  if v_entity.created_by = v_actor then
    raise exception 'self_review: the author cannot drop the external review' using errcode = 'P0001';
  end if;
  update content.content_policy_flags f
     set cleared_at = pg_catalog.now(), cleared_rationale = v_reason
   where f.target_kind = 'entity' and f.target_id = p_id
     and f.flag = 'external_review_required' and f.cleared_at is null;
end;
$$;

-- The same rule for a direct table update (RLS lets editors change flags).
create or replace function content.policy_flag_clear_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.flag in ('sensitive_system_no_3d', 'external_review_required')
     and old.cleared_at is null and new.cleared_at is not null
     and auth.uid() is not null
     and not util.has_staff_role('senior_editor') then
    raise exception 'clearing % requires a senior editor', old.flag using errcode = '42501';
  end if;
  if new.flag is distinct from old.flag or new.target_kind is distinct from old.target_kind
     or new.target_id is distinct from old.target_id then
    raise exception 'policy flags are not re-targeted; clear and set a new flag' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- 4. Recording a signed review
--    p_fields: name, role, scope, reviewed_on (YYYY-MM-DD), document, decision (pass | fail), notes
-- ===========================================================================
create function public.studio_record_external_review(p_fields jsonb, p_id uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor    uuid := editorial.assert_editor();
  v_entity   content.entities%rowtype;
  v_gate     jsonb;
  v_name     text := pg_catalog.btrim(coalesce(p_fields ->> 'name', ''));
  v_role     text := pg_catalog.btrim(coalesce(p_fields ->> 'role', ''));
  v_scope    text := pg_catalog.btrim(coalesce(p_fields ->> 'scope', ''));
  v_document text := pg_catalog.btrim(coalesce(p_fields ->> 'document', ''));
  v_on       text := coalesce(p_fields ->> 'reviewed_on', '');
  v_decision text := coalesce(p_fields ->> 'decision', '');
  v_notes    text := nullif(pg_catalog.btrim(coalesce(p_fields ->> 'notes', '')), '');
  v_id       uuid;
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

  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.status not in ('editorial_review', 'policy_review', 'second_approval', 'approved') then
    raise exception 'wrong_stage: profile is %, not in review', v_entity.status using errcode = 'P0001';
  end if;
  v_gate := editorial.entity_review_gate(p_id);
  if not (v_gate ->> 'requires_external')::boolean then
    raise exception 'external_review_not_required' using errcode = 'P0001';
  end if;
  if v_entity.created_by = v_actor or v_gate ->> 'submitted_by' = v_actor::text then
    raise exception 'self_review: the author or submitter cannot record the external review' using errcode = 'P0001';
  end if;

  -- The recorder is created_by (set by the audit trigger); reviewer_id stays empty.
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, external_reviewer_name, external_reviewer_role,
                                 checklist_json, notes)
  values ('entity', p_id, v_gate ->> 'hash', 'external', v_decision::content.review_decision,
          'external', v_name, v_role,
          pg_catalog.jsonb_build_object('scope', v_scope, 'reviewed_on', v_on, 'document', v_document),
          v_notes)
  returning id into v_id;

  if v_decision = 'fail' then
    perform pg_catalog.set_config('app.workflow_txn', 'on', true);
    update content.entities e set status = 'draft' where e.id = p_id;
    perform pg_catalog.set_config('app.workflow_txn', 'off', true);
  end if;
  return v_id;
end;
$$;

revoke all on function editorial.external_review_state(uuid) from public, anon, authenticated;
revoke all on function editorial.entity_review_gate(uuid) from public, anon, authenticated;
revoke all on function content.entities_external_review_guard() from public, anon, authenticated;
revoke all on function public.studio_require_external_review(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.studio_record_external_review(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.studio_require_external_review(uuid, text, boolean) to authenticated;
grant execute on function public.studio_record_external_review(jsonb, uuid) to authenticated;
