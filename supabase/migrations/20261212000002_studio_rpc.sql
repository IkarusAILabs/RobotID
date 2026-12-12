-- RobotID Stage 2, slice 3 — Studio data access (screen_map.md ST-03, ST-04, ST-05, ST-13)
-- The API exposes only `public`, so the Studio reads and writes content through these
-- SECURITY DEFINER functions. Every one checks util.has_staff_role('editor') (which needs
-- aal2) itself, because definer rights bypass RLS. Arguments are text so the generated
-- TypeScript types stay simple; enum casts happen here.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function editorial.assert_editor()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not util.has_staff_role('editor') then
    raise exception 'not_authorised: Studio access needs an editor, senior editor or admin with MFA'
      using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

-- Normalise whitespace the same way snapshots are stored.
create or replace function util.normalise_whitespace(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_text, '')), '\s+', ' ', 'g');
$$;

-- ---------------------------------------------------------------------------
-- Reads
-- ---------------------------------------------------------------------------
create or replace function public.studio_entities()
returns table (id uuid, kind text, canonical_name text, slug text, status text,
               updated_at timestamptz, claim_count bigint, pending_claims bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return query
    select e.id, e.kind::text, e.canonical_name, e.slug, e.status::text, e.updated_at,
           (select count(*) from content.claims c where c.entity_id = e.id and c.rank <> 'deprecated'),
           (select count(*) from content.claims c where c.entity_id = e.id and c.status in ('proposed', 'in_review'))
      from content.entities e
     where e.archived_at is null
     order by e.updated_at desc;
end;
$$;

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
               'last_verified_at', c.last_verified_at,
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

create or replace function public.studio_sources()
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
             'id', s.id, 'url', s.url, 'publisher', s.publisher, 'title', s.title, 'tier', s.tier,
             'published_at', s.published_at,
             'snapshots', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', ss.id, 'retrieved_at', ss.retrieved_at, 'fetch_mode', ss.fetch_mode,
                        'archived_url', ss.archived_url,
                        'text_length', pg_catalog.char_length(coalesce(ss.normalised_text, '')),
                        'excerpt', pg_catalog.left(coalesce(ss.normalised_text, ''), 280))
                      order by ss.retrieved_at desc)
                 from staging.source_snapshots ss where ss.source_id = s.id), '[]'::jsonb))
           order by s.created_at desc)
      from staging.sources s), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Writes: entities
-- ---------------------------------------------------------------------------
-- Creates (p_id null) or updates an entity profile. Unknown keys are ignored; workflow and
-- audit columns cannot be set here.
create or replace function public.studio_save_entity(p_id uuid, p_fields jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id       uuid;
  v_kind     content.entity_kind;
  v_derived  text;
  v_maturity text;
begin
  perform editorial.assert_editor();
  if p_fields is null or pg_catalog.jsonb_typeof(p_fields) <> 'object' then
    raise exception 'fields_must_be_object' using errcode = '22023';
  end if;

  if p_fields ? 'deployment_status_code' and nullif(p_fields ->> 'deployment_status_code', '') is not null then
    select d.maps_to_maturity_code into v_derived
      from content.deployment_statuses d where d.code = p_fields ->> 'deployment_status_code';
  end if;
  -- The maturity label follows the deployment status unless the editor overrides it with a reason.
  v_maturity := coalesce(nullif(p_fields ->> 'maturity_label_code', ''), v_derived);

  if p_id is null then
    v_kind := coalesce(nullif(p_fields ->> 'kind', ''), 'robot')::content.entity_kind;
    insert into content.entities (kind, canonical_name, slug, model, generation, variant, manufacturer_id,
                                  deployment_status_code, deployment_status_evidenced_on,
                                  maturity_label_code, maturity_override_rationale,
                                  summary, non_affiliation_name)
    values (v_kind,
            pg_catalog.btrim(p_fields ->> 'canonical_name'),
            pg_catalog.btrim(p_fields ->> 'slug'),
            nullif(pg_catalog.btrim(p_fields ->> 'model'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'generation'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'variant'), ''),
            nullif(p_fields ->> 'manufacturer_id', '')::uuid,
            nullif(p_fields ->> 'deployment_status_code', ''),
            nullif(p_fields ->> 'deployment_status_evidenced_on', '')::date,
            v_maturity,
            nullif(pg_catalog.btrim(p_fields ->> 'maturity_override_rationale'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'summary'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'non_affiliation_name'), ''))
    returning id into v_id;
    return v_id;
  end if;

  update content.entities e
     set canonical_name = coalesce(nullif(pg_catalog.btrim(p_fields ->> 'canonical_name'), ''), e.canonical_name),
         slug = coalesce(nullif(pg_catalog.btrim(p_fields ->> 'slug'), ''), e.slug),
         model = case when p_fields ? 'model' then nullif(pg_catalog.btrim(p_fields ->> 'model'), '') else e.model end,
         generation = case when p_fields ? 'generation' then nullif(pg_catalog.btrim(p_fields ->> 'generation'), '') else e.generation end,
         variant = case when p_fields ? 'variant' then nullif(pg_catalog.btrim(p_fields ->> 'variant'), '') else e.variant end,
         manufacturer_id = case when p_fields ? 'manufacturer_id' then nullif(p_fields ->> 'manufacturer_id', '')::uuid else e.manufacturer_id end,
         deployment_status_code = case when p_fields ? 'deployment_status_code' then nullif(p_fields ->> 'deployment_status_code', '') else e.deployment_status_code end,
         deployment_status_evidenced_on = case when p_fields ? 'deployment_status_evidenced_on' then nullif(p_fields ->> 'deployment_status_evidenced_on', '')::date else e.deployment_status_evidenced_on end,
         maturity_label_code = case when p_fields ? 'maturity_label_code' or p_fields ? 'deployment_status_code' then v_maturity else e.maturity_label_code end,
         maturity_override_rationale = case when p_fields ? 'maturity_override_rationale' then nullif(pg_catalog.btrim(p_fields ->> 'maturity_override_rationale'), '') else e.maturity_override_rationale end,
         summary = case when p_fields ? 'summary' then nullif(pg_catalog.btrim(p_fields ->> 'summary'), '') else e.summary end,
         non_affiliation_name = case when p_fields ? 'non_affiliation_name' then nullif(pg_catalog.btrim(p_fields ->> 'non_affiliation_name'), '') else e.non_affiliation_name end
   where e.id = p_id
  returning e.id into v_id;
  if v_id is null then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Writes: sources and snapshots
-- ---------------------------------------------------------------------------
-- Records a source and a snapshot of its text, as read by the editor. Returns the snapshot id.
-- The same text for the same source returns the existing snapshot.
create or replace function public.studio_add_source_snapshot(
  p_url          text,
  p_publisher    text,
  p_title        text,
  p_tier         text,
  p_published_at date,
  p_text         text,
  p_fetch_mode   text,
  p_archived_url text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor     uuid := editorial.assert_editor();
  v_url       text := pg_catalog.btrim(coalesce(p_url, ''));
  v_norm_url  text;
  v_text      text := util.normalise_whitespace(p_text);
  v_hash      text;
  v_source    uuid;
  v_agent     uuid;
  v_activity  uuid;
  v_snapshot  uuid;
begin
  if v_url !~ '^https?://[^\s/$.?#].[^\s]*$' then
    raise exception 'invalid_url: give the full address, starting with https://' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_text) < 20 then
    raise exception 'text_too_short: paste the passage you read (at least 20 characters)' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_text) > 200000 then
    raise exception 'text_too_long: paste at most 200,000 characters' using errcode = '22023';
  end if;
  v_norm_url := pg_catalog.lower(pg_catalog.regexp_replace(
                  pg_catalog.regexp_replace(v_url, '^https?://(www\.)?', ''), '[/#?]+$', ''));
  v_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_text, 'UTF8')), 'hex');

  select s.id into v_source from staging.sources s where s.url_normalised = v_norm_url;
  if v_source is null then
    insert into staging.sources (url, url_normalised, publisher, title, tier, published_at)
    values (v_url, v_norm_url, nullif(pg_catalog.btrim(p_publisher), ''), nullif(pg_catalog.btrim(p_title), ''),
            coalesce(nullif(p_tier, ''), 'T3')::staging.source_tier, p_published_at::timestamptz)
    returning id into v_source;
  end if;

  select ss.id into v_snapshot
    from staging.source_snapshots ss where ss.source_id = v_source and ss.content_sha256 = v_hash;
  if v_snapshot is not null then
    return v_snapshot;
  end if;

  -- Provenance: the editor is the agent; reading the page is a fetch activity.
  select a.id into v_agent from staging.agents a
   where a.kind = 'human_editor' and a.name = 'staff:' || v_actor::text and a.model_version is null;
  if v_agent is null then
    insert into staging.agents (kind, name, user_id) values ('human_editor', 'staff:' || v_actor::text, v_actor)
    returning id into v_agent;
  end if;
  insert into staging.activities (kind, agent_id, ended_at)
  values ('fetch', v_agent, pg_catalog.now())
  returning id into v_activity;

  insert into staging.source_snapshots (source_id, fetch_mode, content_sha256, normalised_text,
                                        archived_url, prov_was_generated_by)
  values (v_source, coalesce(nullif(p_fetch_mode, ''), 'full')::staging.fetch_mode, v_hash, v_text,
          nullif(pg_catalog.btrim(coalesce(p_archived_url, '')), ''), v_activity)
  returning id into v_snapshot;
  return v_snapshot;
end;
$$;

-- ---------------------------------------------------------------------------
-- Writes: claims and references
-- ---------------------------------------------------------------------------
create or replace function public.studio_add_claim(p_entity_id uuid, p_fields jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id  uuid;
  v_raw text := pg_catalog.btrim(coalesce(p_fields ->> 'value_raw_text', ''));
begin
  perform editorial.assert_editor();
  if v_raw = '' then
    raise exception 'value_required' using errcode = '22023';
  end if;
  insert into content.claims (entity_id, property, value_json, unit, value_raw_text, rank, evidence_class,
                              confidence, show_unverified_label, capability_status, term_type)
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
          coalesce(nullif(p_fields ->> 'term_type', ''), 'technical')::content.term_type)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.studio_delete_claim(p_claim_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  delete from content.claims c where c.id = p_claim_id and c.status not in ('published', 'superseded');
  if not found then
    raise exception 'claim_not_deletable: the claim does not exist or has been published' using errcode = 'P0001';
  end if;
end;
$$;

-- Finds the quote in the snapshot (exact, then whitespace-normalised) and records the span.
-- tg_claim_references__verify_quote then verifies it independently.
create or replace function public.studio_add_reference(
  p_claim_id    uuid,
  p_snapshot_id uuid,
  p_quote       text,
  p_locator     text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_text  text;
  v_quote text := util.normalise_whitespace(p_quote);
  v_pos   int;
  v_id    uuid;
begin
  perform editorial.assert_editor();
  if pg_catalog.char_length(v_quote) = 0 then
    raise exception 'quote_required' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_quote) > 2000 then
    raise exception 'quote_too_long: quote at most 2,000 characters' using errcode = '22023';
  end if;
  select ss.normalised_text into v_text from staging.source_snapshots ss where ss.id = p_snapshot_id;
  if v_text is null then
    raise exception 'snapshot_not_found' using errcode = 'P0002';
  end if;
  v_pos := pg_catalog.strpos(v_text, v_quote);
  if v_pos = 0 then
    raise exception 'quote_not_found: the quote is not word-for-word in the source text' using errcode = 'P0001';
  end if;
  insert into content.claim_references (claim_id, snapshot_id, quote_verbatim, quote_char_start, quote_char_end, locator)
  values (p_claim_id, p_snapshot_id, v_quote, v_pos - 1, v_pos - 1 + pg_catalog.char_length(v_quote),
          nullif(pg_catalog.btrim(coalesce(p_locator, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Workflow wrappers
-- ---------------------------------------------------------------------------
create or replace function public.transition_status(p_kind text, p_id uuid, p_to text, p_note text default null)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.transition_status(p_kind::content.content_kind, p_id, p_to::content.workflow_status, p_note);
$$;

create or replace function public.record_review(
  p_kind      text,
  p_id        uuid,
  p_stage     text,
  p_decision  text,
  p_checklist jsonb default '{}'::jsonb,
  p_notes     text default null)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.record_review(p_kind::content.content_kind, p_id, p_stage::content.review_stage,
                                 p_decision::content.review_decision, coalesce(p_checklist, '{}'::jsonb), p_notes);
$$;

-- ---------------------------------------------------------------------------
-- Grants: authenticated only; the staff check is inside each function.
-- ---------------------------------------------------------------------------
revoke all on function editorial.assert_editor() from public, anon, authenticated;
revoke all on function public.studio_entities() from public, anon, authenticated;
revoke all on function public.studio_entity(uuid) from public, anon, authenticated;
revoke all on function public.studio_sources() from public, anon, authenticated;
revoke all on function public.studio_save_entity(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.studio_add_source_snapshot(text, text, text, text, date, text, text, text)
  from public, anon, authenticated;
revoke all on function public.studio_add_claim(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.studio_delete_claim(uuid) from public, anon, authenticated;
revoke all on function public.studio_add_reference(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.transition_status(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.record_review(text, uuid, text, text, jsonb, text) from public, anon, authenticated;

grant execute on function public.studio_entities() to authenticated;
grant execute on function public.studio_entity(uuid) to authenticated;
grant execute on function public.studio_sources() to authenticated;
grant execute on function public.studio_save_entity(uuid, jsonb) to authenticated;
grant execute on function public.studio_add_source_snapshot(text, text, text, text, date, text, text, text)
  to authenticated;
grant execute on function public.studio_add_claim(uuid, jsonb) to authenticated;
grant execute on function public.studio_delete_claim(uuid) to authenticated;
grant execute on function public.studio_add_reference(uuid, uuid, text, text) to authenticated;
grant execute on function public.transition_status(text, uuid, text, text) to authenticated;
grant execute on function public.record_review(text, uuid, text, text, jsonb, text) to authenticated;
