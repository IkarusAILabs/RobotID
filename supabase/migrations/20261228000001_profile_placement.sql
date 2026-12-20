-- Profile placement: where a published profile appears in the Robotics Universe, and which
-- illustrative 3D model explains its kind of body.
--
-- * content.entities.category_codes: the Universe categories the profile belongs in
--   (lib/universe/categories.ts). Before this, a profile was placed only by a kind-of-work tag
--   on one of its claims, so a profile without tags, and every humanoid, appeared nowhere.
-- * content.entities.body_form: the robot's general body plan (four-legged, humanoid, robot
--   arm...). It picks the ORIGINAL illustrative model the profile links to; it is never a
--   model of the product itself (a licensed model still needs content.assets_3d and its checks).
--
-- Both are editorial content: they are part of the version hash, so setting or changing them
-- on a draft needs the usual review and a second editor's approval before it is published.
-- A published profile is reopened first, like any other change. Profiles that set neither
-- keep the hash they had, so reviews already recorded stay valid.

create or replace function util.robot_category_codes()
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array['humanoid', 'industrial', 'healthcare', 'domestic', 'mobility', 'agricultural',
               'drones', 'research', 'security']::text[];
$$;

create or replace function util.body_form_codes()
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array['humanoid', 'quadruped', 'robot_arm', 'mobile_manipulator', 'wheeled_delivery',
               'wheeled_field', 'multirotor', 'other']::text[];
$$;

alter table content.entities
  add column category_codes text[] not null default '{}',
  add column body_form text null;
alter table content.entities
  add constraint ck_entities__category_codes check (category_codes <@ util.robot_category_codes()),
  add constraint ck_entities__body_form check (body_form is null or body_form = any (util.body_form_codes()));

-- The hash leaves the new fields out while they are unset, so existing hashes do not change.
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
                                              'updated_at', 'updated_by', 'search_tsv']::text[]
                 - pg_catalog.array_remove(array[
                     case when pg_catalog.cardinality(e.category_codes) = 0 then 'category_codes' end,
                     case when e.body_form is null then 'body_form' end]::text[], null),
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

-- The public snapshot carries the placement (rendered by public.evidence_profiles).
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
      'last_verified_at', e.last_verified_at,
      'categories', pg_catalog.to_jsonb(e.category_codes),
      'body_form', e.body_form),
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
                 'reverify_due_at', c.reverify_due_at,
                 'capability_status', c.capability_status,
                 'capability', (
                   select pg_catalog.jsonb_build_object('slug', n.slug, 'name', n.name)
                     from content.claim_capabilities cc
                     join content.capability_nodes n on n.id = cc.capability_node_id
                    where cc.claim_id = c.id),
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

-- Checks and stores a placement. Categories are kept once each, in guide order.
create or replace function editorial.set_entity_placement(p_id uuid, p_category_codes text[], p_body_form text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_codes text[] := coalesce(p_category_codes, '{}');
  v_form  text := nullif(pg_catalog.btrim(coalesce(p_body_form, '')), '');
  v_id    uuid;
begin
  if not (v_codes <@ util.robot_category_codes()) then
    raise exception 'invalid_category: choose categories from the list' using errcode = '22023';
  end if;
  if v_form is not null and not (v_form = any (util.body_form_codes())) then
    raise exception 'invalid_body_form: choose a body form from the list, or none' using errcode = '22023';
  end if;
  update content.entities e
     set category_codes = array(select c from pg_catalog.unnest(util.robot_category_codes()) with ordinality as u(c, n)
                                 where c = any (v_codes) order by n),
         body_form = v_form
   where e.id = p_id
  returning e.id into v_id;
  if v_id is null then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Studio: read and set a profile's placement. Published profiles are locked until reopened
-- (content.entities_published_lock), like every other change.
create or replace function public.studio_entity_placement(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return (select pg_catalog.jsonb_build_object('category_codes', pg_catalog.to_jsonb(e.category_codes),
                                               'body_form', e.body_form)
            from content.entities e where e.id = p_id);
end;
$$;

create or replace function public.studio_set_entity_placement(p_id uuid, p_category_codes text[], p_body_form text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  perform editorial.set_entity_placement(p_id, p_category_codes, p_body_form);
end;
$$;

-- The import takes the placement from the file, in the same transaction as the draft.
create or replace function public.studio_import_entity_draft(p_doc jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_e     jsonb;
  v_codes text[];
begin
  v_id := editorial.import_entity_draft(p_doc);
  v_e := p_doc -> 'entity';
  if v_e ? 'categories' or v_e ? 'body_form' then
    if v_e ? 'categories' and pg_catalog.jsonb_typeof(v_e -> 'categories') <> 'array' then
      raise exception 'invalid_category: categories must be a list' using errcode = '22023';
    end if;
    select coalesce(array_agg(x), '{}') into v_codes
      from pg_catalog.jsonb_array_elements_text(coalesce(v_e -> 'categories', '[]'::jsonb)) as t(x);
    perform editorial.set_entity_placement(v_id, v_codes, v_e ->> 'body_form');
  end if;
  return v_id;
end;
$$;

revoke all on function util.robot_category_codes() from public, anon, authenticated;
revoke all on function util.body_form_codes() from public, anon, authenticated;
revoke all on function editorial.set_entity_placement(uuid, text[], text) from public, anon, authenticated;
revoke all on function public.studio_entity_placement(uuid) from public, anon, authenticated;
revoke all on function public.studio_set_entity_placement(uuid, text[], text) from public, anon, authenticated;
revoke all on function public.studio_import_entity_draft(jsonb) from public, anon, authenticated;
grant execute on function public.studio_entity_placement(uuid) to authenticated;
grant execute on function public.studio_set_entity_placement(uuid, text[], text) to authenticated;
grant execute on function public.studio_import_entity_draft(jsonb) to authenticated;
