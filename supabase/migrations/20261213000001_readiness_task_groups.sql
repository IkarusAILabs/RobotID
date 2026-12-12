-- Readiness: kinds of work (Revision 2.8; backlog RDY-02, RDY-08; decision_log.md #DL170, #DL173).
-- A claim about where a robot is used at work can carry a kind-of-work tag in
-- content.claims.qualifiers_json ({"task_group": code}). qualifiers_json is already part of
-- editorial.entity_version_hash and of the published snapshot, so the tag is reviewed with the
-- claim and published with it. The tag describes the robot's use, never a person or a job.

-- The fixed list of kinds of work. Changing it is an editorial decision (a new migration).
create or replace function util.work_task_groups()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'warehousing_logistics', 'delivery_driving', 'manufacturing', 'inspection_maintenance',
    'cleaning_facilities', 'retail_hospitality', 'agriculture_food', 'healthcare_care',
    'construction', 'security_patrol', 'home_domestic', 'research_education'
  ]::text[];
$$;

revoke all on function util.work_task_groups() from public, anon, authenticated;

-- studio_add_claim accepts an optional task_group.
create or replace function public.studio_add_claim(p_entity_id uuid, p_fields jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id  uuid;
  v_raw  text := pg_catalog.btrim(coalesce(p_fields ->> 'value_raw_text', ''));
  v_task text := nullif(pg_catalog.btrim(coalesce(p_fields ->> 'task_group', '')), '');
begin
  perform editorial.assert_editor();
  if v_raw = '' then
    raise exception 'value_required' using errcode = '22023';
  end if;
  if v_task is not null and not (v_task = any (util.work_task_groups())) then
    raise exception 'invalid_task_group: % is not a known kind of work', v_task using errcode = '22023';
  end if;
  insert into content.claims (entity_id, property, value_json, unit, value_raw_text, rank, evidence_class,
                              confidence, show_unverified_label, capability_status, term_type, qualifiers_json)
  values (p_entity_id,
          pg_catalog.btrim(p_fields ->> 'property'),
          pg_catalog.jsonb_build_object('text', v_raw),
          nullif(pg_catalog.btrim(p_fields ->> 'unit'), ''),
          v_raw,
          coalesce(nullif(p_fields ->> 'rank', ''), 'preferred')::content.claim_rank,
          (p_fields ->> 'evidence_class')::content.evidence_class,
          (p_fields ->> 'confidence')::numeric,
          coalesce((p_fields ->> 'show_unverified_label')::boolean, false),
          nullif(p_fields ->> 'capability_status', '')::content.capability_status,
          coalesce(nullif(p_fields ->> 'term_type', ''), 'technical')::content.term_type,
          case when v_task is null then '{}'::jsonb else pg_catalog.jsonb_build_object('task_group', v_task) end)
  returning id into v_id;
  return v_id;
end;
$$;

-- studio_entity returns each claim's qualifiers, so reviewers see the tag they approve.
create or replace function public.studio_entity(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
  v_out   jsonb;
begin
  select pg_catalog.jsonb_build_object(
    'entity', pg_catalog.jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'canonical_name', e.canonical_name, 'slug', e.slug,
      'model', e.model, 'generation', e.generation, 'variant', e.variant,
      'manufacturer_id', e.manufacturer_id,
      'deployment_status_code', e.deployment_status_code,
      'deployment_status_evidenced_on', e.deployment_status_evidenced_on,
      'maturity_label_code', e.maturity_label_code,
      'maturity_label_derived_code', e.maturity_label_derived_code,
      'maturity_override_rationale', e.maturity_override_rationale,
      'summary', e.summary, 'non_affiliation_name', e.non_affiliation_name,
      'status', e.status, 'published_version_id', e.published_version_id,
      'created_by_me', e.created_by = v_actor, 'updated_at', e.updated_at),
    'claims', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', c.id, 'property', c.property, 'value_raw_text', c.value_raw_text, 'unit', c.unit,
               'evidence_class', c.evidence_class, 'confidence', c.confidence,
               'confidence_band', c.confidence_band, 'show_unverified_label', c.show_unverified_label,
               'capability_status', c.capability_status, 'rank', c.rank, 'status', c.status,
               'last_verified_at', c.last_verified_at, 'qualifiers_json', c.qualifiers_json,
               'written_by_me', (c.created_by = v_actor or c.updated_by = v_actor),
               'references', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'id', r.id, 'quote', r.quote_verbatim, 'verified', r.quote_verified,
                          'locator', r.locator, 'publisher', s.publisher, 'title', s.title, 'url', s.url,
                          'retrieved_at', ss.retrieved_at, 'fetch_mode', ss.fetch_mode)
                          order by r.created_at, r.id)
                   from content.claim_references r
                   join staging.source_snapshots ss on ss.id = r.snapshot_id
                   join staging.sources s on s.id = ss.source_id
                  where r.claim_id = c.id), '[]'::jsonb))
             order by c.property, c.created_at)
        from content.claims c where c.entity_id = e.id), '[]'::jsonb),
    'gate', editorial.entity_review_gate(e.id),
    'submitted_by_me', coalesce((editorial.entity_review_gate(e.id) ->> 'submitted_by')::uuid = v_actor, false),
    'last_checks', (
      select pg_catalog.jsonb_build_object('decision', r.decision, 'decided_at', r.decided_at,
                                           'failures', r.checklist_json -> 'failures')
        from editorial.reviews r
       where r.target_kind = 'entity' and r.target_id = e.id and r.review_stage = 'automated_checks'
       order by r.decided_at desc, r.created_at desc limit 1),
    'reviews', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'stage', r.review_stage, 'decision', r.decision, 'notes', r.notes,
               'decided_at', r.decided_at, 'by_me', r.reviewer_id = v_actor,
               'current', r.target_version_hash = editorial.entity_version_hash(e.id))
             order by r.decided_at desc, r.created_at desc)
        from editorial.reviews r
       where r.target_kind = 'entity' and r.target_id = e.id), '[]'::jsonb),
    'versions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'version_no', v.version_no, 'created_at', v.created_at,
               'change_summary', p.change_summary)
             order by v.version_no desc)
        from editorial.profile_versions v
        left join editorial.publication_events p on p.profile_version_id = v.id and p.event_kind = 'publish'
       where v.content_kind = 'entity' and v.content_id = e.id), '[]'::jsonb))
    into v_out
    from content.entities e
   where e.id = p_id;
  return v_out;  -- null when not found
end;
$$;
