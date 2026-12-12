-- RobotID Stage 2, slice 1 — editorial.publish_entity and helpers
-- (database_design.md §10.4, §10.5, Appendix A.12; #DL27, #DL101).
-- Slice 1 supports p_kind = 'entity' (robot/model/organisation profiles). The other
-- kinds, transition_status, record_review and rollback_publication follow in later slices.

-- ===========================================================================
-- Version hash of an entity profile: the entity row (minus workflow/audit bookkeeping)
-- plus the approved/published claims it would publish. Reviews are bound to this hash,
-- so any later edit invalidates earlier approvals.
-- ===========================================================================
create or replace function editorial.entity_version_hash(p_entity_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.encode(
           pg_catalog.sha256(pg_catalog.convert_to(
             pg_catalog.jsonb_build_object(
               'entity',
               pg_catalog.to_jsonb(e) - array['status', 'published_version_id', 'last_reviewed_at',
                                              'updated_at', 'updated_by', 'search_tsv']::text[],
               'claims',
               coalesce((
                 select pg_catalog.jsonb_agg(
                          pg_catalog.jsonb_build_object(
                            'id', c.id, 'property', c.property, 'value_json', c.value_json, 'unit', c.unit,
                            'value_raw_text', c.value_raw_text, 'qualifiers_json', c.qualifiers_json,
                            'rank', c.rank, 'evidence_class', c.evidence_class, 'confidence', c.confidence,
                            'show_unverified_label', c.show_unverified_label, 'valid_from', c.valid_from,
                            'valid_to', c.valid_to)
                          order by c.id)
                   from content.claims c
                  where c.entity_id = e.id
                    and c.status in ('approved', 'published')
                    and c.rank <> 'deprecated'),
                 '[]'::jsonb)
             )::text, 'UTF8')),
           'hex')
    from content.entities e
   where e.id = p_entity_id;
$$;

-- ===========================================================================
-- Canonical public snapshot of an entity profile (rendered by public.evidence_profiles).
-- ===========================================================================
create or replace function editorial.build_entity_snapshot(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'entity', pg_catalog.jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'slug', e.slug, 'canonical_name', e.canonical_name,
      'model', e.model, 'generation', e.generation, 'variant', e.variant,
      'deployment_status', e.deployment_status_code,
      'deployment_status_name', d.name,
      'deployment_status_evidenced_on', e.deployment_status_evidenced_on,
      'maturity_label', e.maturity_label_code,
      'maturity_label_name', m.name,
      'trl_band', e.trl_band, 'trl_is_editorial_inference', e.trl_is_editorial_inference,
      'use_contexts', pg_catalog.to_jsonb(e.use_contexts),
      'summary', e.summary,
      'non_affiliation_name', e.non_affiliation_name,
      'last_verified_at', e.last_verified_at),
    'claims', coalesce((
      select pg_catalog.jsonb_agg(
               pg_catalog.jsonb_build_object(
                 'id', c.id, 'property', c.property, 'value_json', c.value_json, 'unit', c.unit,
                 'value_raw_text', c.value_raw_text, 'qualifiers_json', c.qualifiers_json,
                 'rank', c.rank, 'evidence_class', c.evidence_class,
                 'confidence_band', c.confidence_band, 'show_unverified_label', c.show_unverified_label,
                 'is_allegation_disputed', c.is_allegation_disputed, 'inference', c.inference,
                 'valid_from', c.valid_from, 'valid_to', c.valid_to,
                 'last_verified_at', c.last_verified_at,
                 'references', coalesce((
                   select pg_catalog.jsonb_agg(
                            pg_catalog.jsonb_build_object(
                              'publisher', s.publisher, 'title', s.title, 'url', s.url,
                              'published_at', s.published_at, 'retrieved_at', ss.retrieved_at,
                              'fetch_mode', ss.fetch_mode, 'archived_url', ss.archived_url,
                              'quote_verbatim', r.quote_verbatim, 'locator', r.locator)
                            order by r.created_at, r.id)
                     from content.claim_references r
                     join staging.source_snapshots ss on ss.id = r.snapshot_id
                     join staging.sources s on s.id = ss.source_id
                    where r.claim_id = c.id and r.quote_verified),
                   '[]'::jsonb))
               order by c.property, c.id)
        from content.claims c
       where c.entity_id = e.id
         and c.status in ('approved', 'published')
         and c.rank <> 'deprecated'),
      '[]'::jsonb))
    from content.entities e
    left join content.deployment_statuses d on d.code = e.deployment_status_code
    left join content.maturity_labels m on m.code = e.maturity_label_code
   where e.id = p_entity_id;
$$;

-- ===========================================================================
-- editorial.publish_entity (§10.5) — the only path to status = 'published' (I1).
-- Any failed check raises P0001 'publish_blocked: <codes>' (detail = JSON array) and
-- nothing is written.
-- ===========================================================================
create or replace function editorial.publish_entity(
  p_kind           content.content_kind,
  p_id             uuid,
  p_change_summary text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor                uuid := auth.uid();
  v_entity               content.entities%rowtype;
  v_hash                 text;
  v_failures             text[] := '{}';
  v_flags                content.policy_flag[];
  v_requires_second      boolean;
  v_requires_policy      boolean;
  v_editorial_ids        uuid[];
  v_editorial_reviewers  uuid[];
  v_policy_reviewers     uuid[];
  v_policy_pass_ids      uuid[];
  v_uplift_pass_ids      uuid[];
  v_second               record;
  v_second_failures      text[];
  v_latest_failures      text[];
  v_second_ok_id         uuid;
  v_second_approver      uuid;
  v_claim_ids            uuid[];
  v_claim_ranks          jsonb;
  v_snapshot             jsonb;
  v_version_no           int;
  v_version_id           uuid;
  v_event_id             uuid;
begin
  -- Authorisation: editor+ may call; second-approval content needs a senior editor (check 3).
  if v_actor is null or not util.has_staff_role('editor') then
    raise exception 'not_authorised: publish_entity requires an editor, senior editor or admin'
      using errcode = '42501';
  end if;
  if p_kind is distinct from 'entity'::content.content_kind then
    raise exception 'kind_not_supported: publish_entity supports only entity in this slice'
      using errcode = '0A000';
  end if;
  if p_change_summary is null or pg_catalog.char_length(pg_catalog.btrim(p_change_summary)) = 0 then
    raise exception 'change_summary_required' using errcode = '22023';
  end if;

  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;

  v_hash := editorial.entity_version_hash(p_id);

  select coalesce(pg_catalog.array_agg(f.flag), '{}')
    into v_flags
    from content.content_policy_flags f
   where f.target_kind = 'entity' and f.target_id = p_id and f.cleared_at is null;

  -- Check 3 triggers (entity scope of §10.5): flags that demand a second approver.
  v_requires_second := v_flags && array['second_approval_required', 'defence_variant',
                                        'policy_level_only', 'sensitive_system_no_3d']::content.policy_flag[];
  -- Check 4 triggers: sensitive (as above) or carrying a content note.
  v_requires_policy := v_requires_second or ('content_note'::content.policy_flag = any (v_flags));

  -- 1. Target status = approved
  if v_entity.status <> 'approved' then
    v_failures := pg_catalog.array_append(v_failures, 'status_not_approved');
  end if;
  if v_entity.archived_at is not null then
    v_failures := pg_catalog.array_append(v_failures, 'entity_archived');
  end if;

  -- 2. Editorial approval on the current hash
  select coalesce(pg_catalog.array_agg(r.id order by r.decided_at, r.id), '{}'),
         coalesce(pg_catalog.array_agg(distinct r.reviewer_id), '{}')
    into v_editorial_ids, v_editorial_reviewers
    from editorial.reviews r
   where r.target_kind = 'entity' and r.target_id = p_id and r.target_version_hash = v_hash
     and r.review_stage = 'editorial' and r.decision in ('accept', 'pass')
     and r.reviewer_kind = 'staff';
  if pg_catalog.cardinality(v_editorial_ids) = 0 then
    v_failures := pg_catalog.array_append(v_failures, 'editorial_approval_missing');
  end if;

  -- Everyone who did a policy review on this hash, whatever the decision (#DL101).
  select coalesce(pg_catalog.array_agg(distinct r.reviewer_id), '{}')
    into v_policy_reviewers
    from editorial.reviews r
   where r.target_kind = 'entity' and r.target_id = p_id and r.target_version_hash = v_hash
     and r.review_stage = 'policy' and r.reviewer_id is not null;

  -- 4. Policy review and written uplift test, by holders of the policy_review capability
  if v_requires_policy then
    select coalesce(pg_catalog.array_agg(r.id order by r.decided_at, r.id), '{}')
      into v_policy_pass_ids
      from editorial.reviews r
     where r.target_kind = 'entity' and r.target_id = p_id and r.target_version_hash = v_hash
       and r.review_stage = 'policy' and r.decision = 'pass' and r.reviewer_kind = 'staff'
       and util.has_capability(r.reviewer_id, 'policy_review');
    if pg_catalog.cardinality(v_policy_pass_ids) = 0 then
      v_failures := pg_catalog.array_append(v_failures, 'policy_review_missing');
    end if;

    select coalesce(pg_catalog.array_agg(r.id order by r.decided_at, r.id), '{}')
      into v_uplift_pass_ids
      from editorial.reviews r
     where r.target_kind = 'entity' and r.target_id = p_id and r.target_version_hash = v_hash
       and r.review_stage = 'uplift_test' and r.decision = 'pass' and r.reviewer_kind = 'staff'
       and util.has_capability(r.reviewer_id, 'policy_review');
    if pg_catalog.cardinality(v_uplift_pass_ids) = 0 then
      v_failures := pg_catalog.array_append(v_failures, 'uplift_test_missing');
    end if;
  else
    v_policy_pass_ids := '{}';
    v_uplift_pass_ids := '{}';
  end if;

  -- 3. Second approval (#DL27, #DL101): a senior_editor (exact role; admin alone does not
  --    qualify) who is neither the author, nor an editorial approver, nor a policy reviewer
  --    on the same hash. No override exists.
  if v_requires_second then
    if not util.has_staff_role('senior_editor') then
      v_failures := pg_catalog.array_append(v_failures, 'publisher_must_be_senior_editor');
    end if;

    for v_second in
      select r.id, r.reviewer_id
        from editorial.reviews r
       where r.target_kind = 'entity' and r.target_id = p_id and r.target_version_hash = v_hash
         and r.review_stage = 'second_approval' and r.decision in ('accept', 'pass')
         and r.reviewer_kind = 'staff'
       order by r.decided_at desc, r.created_at desc, r.id desc
    loop
      v_second_failures := '{}';
      if util.staff_role_of(v_second.reviewer_id) is distinct from 'senior_editor'::editorial.staff_role then
        v_second_failures := pg_catalog.array_append(v_second_failures, 'second_approver_not_senior_editor');
      end if;
      if v_second.reviewer_id = v_entity.created_by then
        v_second_failures := pg_catalog.array_append(v_second_failures, 'second_approver_is_author');
      end if;
      if v_second.reviewer_id = any (v_editorial_reviewers) then
        v_second_failures := pg_catalog.array_append(v_second_failures, 'second_approver_is_first_approver');
      end if;
      if v_second.reviewer_id = any (v_policy_reviewers) then
        v_second_failures := pg_catalog.array_append(v_second_failures, 'second_approver_is_policy_reviewer');
      end if;

      if pg_catalog.cardinality(v_second_failures) = 0 then
        v_second_ok_id := v_second.id;
        v_second_approver := v_second.reviewer_id;
        exit;
      end if;
      if v_latest_failures is null then
        v_latest_failures := v_second_failures;  -- report the most recent attempt
      end if;
    end loop;

    if v_second_ok_id is null then
      if v_latest_failures is null then
        v_failures := pg_catalog.array_append(v_failures, 'second_approval_missing');
      else
        v_failures := pg_catalog.array_cat(v_failures, v_latest_failures);
      end if;
    end if;
  end if;

  -- 6./7. Assets: licences complete and checks passed; no 3D on sensitive systems (I4)
  if exists (select 1 from content.assets_3d a where a.entity_id = p_id and a.archived_at is null) then
    if 'sensitive_system_no_3d'::content.policy_flag = any (v_flags) then
      v_failures := pg_catalog.array_append(v_failures, 'sensitive_system_has_3d_asset');
    end if;
    if exists (select 1
                 from content.assets_3d a
                 join content.asset_licences l on l.id = a.asset_licence_id
                where a.entity_id = p_id and a.archived_at is null and l.status <> 'complete') then
      v_failures := pg_catalog.array_append(v_failures, 'asset_licence_incomplete');
    end if;
    if exists (select 1 from content.assets_3d a
                where a.entity_id = p_id and a.archived_at is null
                  and (a.device_budget_result <> 'pass' or a.content_policy_check <> 'pass')) then
      v_failures := pg_catalog.array_append(v_failures, 'asset_checks_not_passed');
    end if;
  end if;

  -- Kind-specific (entity profile) checks available in this slice
  if v_entity.kind in ('robot', 'model') then
    if v_entity.maturity_label_code is null then
      v_failures := pg_catalog.array_append(v_failures, 'maturity_label_missing');
    end if;
    if v_entity.non_affiliation_name is null then
      v_failures := pg_catalog.array_append(v_failures, 'non_affiliation_name_missing');
    end if;
  end if;

  select pg_catalog.array_agg(c.id order by c.id),
         pg_catalog.jsonb_object_agg(c.id::text, c.rank)
    into v_claim_ids, v_claim_ranks
    from content.claims c
   where c.entity_id = p_id
     and c.status in ('approved', 'published')
     and c.rank <> 'deprecated';
  if v_claim_ids is null then
    v_failures := pg_catalog.array_append(v_failures, 'no_approved_claims');
    v_claim_ids := '{}';
    v_claim_ranks := '{}'::jsonb;
  else
    if exists (select 1 from content.claims c
                where c.id = any (v_claim_ids)
                  and not exists (select 1 from content.claim_references r
                                   where r.claim_id = c.id and r.quote_verified)) then
      v_failures := pg_catalog.array_append(v_failures, 'claim_without_verified_quote');
    end if;
    if exists (select 1 from content.claims c where c.id = any (v_claim_ids) and c.last_verified_at is null) then
      v_failures := pg_catalog.array_append(v_failures, 'claim_missing_last_verified_at');
    end if;
    if exists (select 1 from content.claims c
                where c.id = any (v_claim_ids) and c.confidence_band = 'low' and not c.show_unverified_label) then
      v_failures := pg_catalog.array_append(v_failures, 'low_confidence_claim_unlabelled');
    end if;
    if exists (select 1 from content.claims c
                where c.id = any (v_claim_ids) and c.inference and c.inference_reviewer_id is null) then
      v_failures := pg_catalog.array_append(v_failures, 'inference_without_reviewer');
    end if;
  end if;

  if pg_catalog.cardinality(v_failures) > 0 then
    raise exception 'publish_blocked: %', pg_catalog.array_to_string(v_failures, ', ')
      using errcode = 'P0001', detail = pg_catalog.to_jsonb(v_failures)::text;
  end if;

  -- All checks passed: write inside the workflow transaction flag.
  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  perform pg_catalog.set_config('app.actor_id', v_actor::text, true);

  update content.claims c
     set status = 'published'
   where c.id = any (v_claim_ids)
     and c.status = 'approved';

  v_snapshot := editorial.build_entity_snapshot(p_id);

  select coalesce(max(v.version_no), 0) + 1
    into v_version_no
    from editorial.profile_versions v
   where v.content_kind = 'entity' and v.content_id = p_id;

  insert into editorial.profile_versions
    (content_kind, content_id, version_no, snapshot_json, snapshot_sha256,
     claim_ids, claim_ranks, approval_review_ids, created_by)
  values
    ('entity', p_id, v_version_no, v_snapshot,
     pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_snapshot::text, 'UTF8')), 'hex'),
     v_claim_ids, v_claim_ranks,
     v_editorial_ids || v_policy_pass_ids || v_uplift_pass_ids
       || pg_catalog.array_remove(array[v_second_ok_id], null),
     v_actor)
  returning id into v_version_id;

  insert into editorial.publication_events
    (profile_version_id, event_kind, published_by, second_approver_id, change_summary, cache_tags)
  values
    (v_version_id, 'publish', v_actor, v_second_approver, p_change_summary,
     array['entity:' || p_id::text, 'entity-slug:' || v_entity.slug, 'robots'])
  returning id into v_event_id;

  update content.entities e
     set status = 'published',
         published_version_id = v_version_id,
         last_reviewed_at = pg_catalog.now()
   where e.id = p_id;

  if v_requires_policy and not ('info_hazard_reviewed'::content.policy_flag = any (v_flags)) then
    insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('entity', p_id, 'info_hazard_reviewed',
            'Policy review and uplift test passed for published version ' || v_version_no::text || '.');
  end if;

  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
  return v_event_id;
end;
$$;
