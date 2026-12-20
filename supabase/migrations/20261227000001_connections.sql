-- RobotID — Connections, first slice (EP-17: CON-01, CON-02, CON-03)
--
-- A capability class vocabulary (capability_nodes) and one link per capability claim to a
-- class (claim_capabilities). The public graph is built from published snapshots only, so
-- every connection is backed by a published claim (CON-03) by construction: the snapshot now
-- carries each claim's capability status and class. Links change only while the profile is
-- editable, like the claims themselves; a published profile shows a new link in its next
-- version.
--
-- Simplification of database_design.md §7.6: robot_capabilities is derived from the links
-- (entity + class + status of the claim) instead of stored; capability_edges between classes
-- wait for a later slice.

create table content.capability_nodes (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name         text not null check (char_length(btrim(name)) between 2 and 80),
  description  text not null check (char_length(btrim(description)) between 10 and 300),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid null references account.users(id) on delete set null,
  updated_by   uuid null references account.users(id) on delete set null
);
comment on table content.capability_nodes is 'Capability classes for Connections (robot capability taxonomy, distinct from learning lenses).';
create trigger tg_capability_nodes__audit
  before insert or update on content.capability_nodes
  for each row execute function util.set_audit_columns();

create table content.claim_capabilities (
  claim_id            uuid primary key references content.claims(id) on delete cascade,
  capability_node_id  uuid not null references content.capability_nodes(id) on delete restrict,
  created_at          timestamptz not null default now(),
  created_by          uuid null references account.users(id) on delete set null,
  updated_at          timestamptz not null default now(),
  updated_by          uuid null references account.users(id) on delete set null
);
comment on table content.claim_capabilities is 'Links a capability claim to its capability class (one class per claim).';
create index ix_claim_capabilities__node on content.claim_capabilities (capability_node_id);
create trigger tg_claim_capabilities__audit
  before insert or update on content.claim_capabilities
  for each row execute function util.set_audit_columns();

-- Only capability claims of robots, and only while the profile can be edited.
create or replace function content.claim_capabilities_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim  uuid := case when tg_op = 'DELETE' then old.claim_id else new.claim_id end;
  v_prop   text;
  v_kind   content.entity_kind;
  v_status content.workflow_status;
begin
  select c.property, e.kind, e.status into v_prop, v_kind, v_status
    from content.claims c join content.entities e on e.id = c.entity_id
   where c.id = v_claim;
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') <> 'on' then
    if v_status = 'published' then
      raise exception 'profile_locked: reopen the published profile as a draft to change its connections'
        using errcode = 'P0001';
    end if;
    if v_status = 'withdrawn' then
      raise exception 'profile_withdrawn: a withdrawn profile cannot be changed' using errcode = 'P0001';
    end if;
  end if;
  if tg_op <> 'DELETE' and (v_prop is distinct from 'capability' or v_kind is distinct from 'robot') then
    raise exception 'not_a_capability_claim: only capability claims of robots link to a capability class'
      using errcode = '22023';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger tg_claim_capabilities__guard
  before insert or update or delete on content.claim_capabilities
  for each row execute function content.claim_capabilities_guard();

alter table content.capability_nodes enable row level security;
alter table content.claim_capabilities enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.capability_nodes force row level security;
    alter table content.claim_capabilities force row level security;
  end if;
end
$$;
grant select on content.capability_nodes to authenticated;
grant select on content.claim_capabilities to authenticated;
create policy capability_nodes_select_staff on content.capability_nodes
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy claim_capabilities_select_staff on content.claim_capabilities
  for select to authenticated using ((select util.has_staff_role('editor')));

-- A first vocabulary. Senior editors add classes in the Studio; these are plain categories,
-- not facts about any robot.
insert into content.capability_nodes (slug, name, description) values
  ('legged-locomotion', 'Legged locomotion', 'Walking, running or climbing on legs.'),
  ('autonomous-navigation', 'Autonomous navigation', 'Finding its way and avoiding obstacles without a person steering.'),
  ('autonomous-operation', 'Autonomous operation', 'Working without a person stepping in: deciding, recovering or recharging on its own.'),
  ('manipulation', 'Manipulation', 'Picking up, moving or working on objects with an arm or hands.'),
  ('load-handling', 'Load handling', 'Carrying, lifting or moving boxes and goods.'),
  ('sensing-inspection', 'Sensing and inspection', 'Collecting data about its surroundings, such as images, heat or sound, to check equipment or places.'),
  ('programmable-control', 'Programmable control', 'Control that researchers or developers can program at a low or high level, including learned behaviours.'),
  ('farm-work', 'Farm work', 'Field tasks such as sowing, weeding or tilling.');

-- Links a claim to a class by slug (null or '' removes the link). Editors only.
create or replace function editorial.link_claim_capability(p_claim_id uuid, p_node_slug text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_node uuid;
begin
  perform editorial.assert_editor();
  if nullif(pg_catalog.btrim(coalesce(p_node_slug, '')), '') is null then
    delete from content.claim_capabilities where claim_id = p_claim_id;
    return;
  end if;
  select n.id into v_node from content.capability_nodes n where n.slug = pg_catalog.btrim(p_node_slug);
  if v_node is null then
    raise exception 'unknown_capability_class: % is not a capability class', p_node_slug using errcode = '22023';
  end if;
  if not exists (select 1 from content.claims c where c.id = p_claim_id) then
    raise exception 'claim_not_found' using errcode = 'P0002';
  end if;
  insert into content.claim_capabilities (claim_id, capability_node_id) values (p_claim_id, v_node)
  on conflict (claim_id) do update set capability_node_id = excluded.capability_node_id;
end;
$$;

create or replace function public.studio_link_capability(p_claim_id uuid, p_node_slug text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.link_claim_capability(p_claim_id, p_node_slug);
$$;

-- The classes, with how many claims use each (Studio).
create or replace function public.studio_capability_nodes()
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
             'slug', n.slug, 'name', n.name, 'description', n.description,
             'claims', (select pg_catalog.count(*) from content.claim_capabilities cc where cc.capability_node_id = n.id))
           order by n.name)
      from content.capability_nodes n), '[]'::jsonb);
end;
$$;

-- The current links of one profile's claims (Studio entity page).
create or replace function public.studio_claim_capabilities(p_entity_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return coalesce((
    select pg_catalog.jsonb_object_agg(cc.claim_id::text, n.slug)
      from content.claim_capabilities cc
      join content.claims c on c.id = cc.claim_id
      join content.capability_nodes n on n.id = cc.capability_node_id
     where c.entity_id = p_entity_id), '{}'::jsonb);
end;
$$;

-- Adds a class or changes its name and description. Senior editors only: the vocabulary is
-- shared by every profile.
create or replace function public.studio_save_capability_node(p_slug text, p_name text, p_description text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: only a senior editor can change capability classes' using errcode = '42501';
  end if;
  insert into content.capability_nodes (slug, name, description)
  values (pg_catalog.btrim(p_slug), pg_catalog.btrim(p_name), pg_catalog.btrim(p_description))
  on conflict (slug) do update set name = excluded.name, description = excluded.description;
end;
$$;

-- The snapshot now carries each claim's capability status and class.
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

-- The import links a claim to its class when the file names one.
create or replace function editorial.import_entity_draft(p_doc jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_entity  uuid;
  v_e       jsonb := p_doc -> 'entity';
  v_src     jsonb;
  v_claim   jsonb;
  v_quote   jsonb;
  v_snaps   jsonb := '{}'::jsonb;
  v_claim_id uuid;
  v_snap_id uuid;
  v_label   text;
  v_capture text;
  v_actor   uuid;
  i         int := 0;
  j         int;
begin
  v_actor := editorial.assert_editor();
  if p_doc is null or pg_catalog.jsonb_typeof(p_doc) <> 'object'
     or pg_catalog.jsonb_typeof(v_e) is distinct from 'object'
     or pg_catalog.jsonb_typeof(p_doc -> 'sources') is distinct from 'array'
     or pg_catalog.jsonb_typeof(p_doc -> 'claims') is distinct from 'array' then
    raise exception 'invalid_profile_import: the file needs entity, sources and claims' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_doc -> 'sources') not between 1 and 10
     or pg_catalog.jsonb_array_length(p_doc -> 'claims') not between 1 and 60 then
    raise exception 'invalid_profile_import: 1 to 10 sources and 1 to 60 claims' using errcode = '22023';
  end if;

  if coalesce(p_doc ->> 'editor_confirmed_read', '') <> 'true' then
    raise exception 'read_confirmation_required: confirm that you opened each source and checked its quotes'
      using errcode = '22023';
  end if;

  -- The profile: only the fields a new draft takes from a file (robots only).
  begin
    v_entity := public.studio_save_entity(null, pg_catalog.jsonb_build_object(
      'kind', 'robot',
      'canonical_name', v_e ->> 'canonical_name',
      'slug', v_e ->> 'slug',
      'model', v_e ->> 'model',
      'variant', v_e ->> 'variant',
      'deployment_status_code', v_e ->> 'deployment_status_code',
      'deployment_status_evidenced_on', v_e ->> 'deployment_status_evidenced_on',
      'summary', v_e ->> 'summary',
      'non_affiliation_name', v_e ->> 'non_affiliation_name'));
  exception when others then
    raise exception 'import_failed: profile — %', sqlerrm using errcode = 'P0001';
  end;

  -- Sources, keyed by the file's own keys.
  for v_src in select value from pg_catalog.jsonb_array_elements(p_doc -> 'sources') loop
    i := i + 1;
    v_label := 'source ' || i;
    if coalesce(v_src ->> 'key', '') = '' or v_snaps ? (v_src ->> 'key') then
      raise exception 'import_failed: % — every source needs its own key', v_label using errcode = 'P0001';
    end if;
    begin
      v_snap_id := public.studio_add_source_snapshot(
        v_src ->> 'url', v_src ->> 'publisher', v_src ->> 'title', v_src ->> 'tier',
        nullif(v_src ->> 'published_at', '')::date, v_src ->> 'text', v_src ->> 'fetch_mode',
        v_src ->> 'archived_url');
    exception when others then
      raise exception 'import_failed: % — %', v_label, sqlerrm using errcode = 'P0001';
    end;
    v_snaps := v_snaps || pg_catalog.jsonb_build_object(v_src ->> 'key', v_snap_id);
    v_capture := coalesce(nullif(v_src ->> 'capture', ''), 'editor_paste');
    if v_capture not in ('server_copy', 'editor_paste') then
      raise exception 'import_failed: % — unknown capture %', v_label, v_capture using errcode = 'P0001';
    end if;
    insert into editorial.source_read_confirmations (entity_id, snapshot_id, confirmed_by, capture)
    values (v_entity, v_snap_id, v_actor, v_capture)
    on conflict (entity_id, snapshot_id, confirmed_by) do nothing;
  end loop;

  -- Claims and their quotes. A claim without a quote is refused: nothing is shown unsourced.
  i := 0;
  for v_claim in select value from pg_catalog.jsonb_array_elements(p_doc -> 'claims') loop
    i := i + 1;
    v_label := 'claim ' || i || ' (' || coalesce(v_claim ->> 'property', '?') || ')';
    if pg_catalog.jsonb_typeof(v_claim -> 'quotes') is distinct from 'array'
       or pg_catalog.jsonb_array_length(v_claim -> 'quotes') not between 1 and 5 then
      raise exception 'import_failed: % — every claim needs 1 to 5 quotes', v_label using errcode = 'P0001';
    end if;
    begin
      v_claim_id := public.studio_add_claim(v_entity, pg_catalog.jsonb_build_object(
        'property', v_claim ->> 'property',
        'value_raw_text', v_claim ->> 'value_raw_text',
        'unit', v_claim ->> 'unit',
        'evidence_class', v_claim ->> 'evidence_class',
        'confidence', v_claim ->> 'confidence',
        'show_unverified_label', v_claim ->> 'show_unverified_label',
        'capability_status', v_claim ->> 'capability_status',
        'term_type', v_claim ->> 'term_type',
        'task_group', v_claim ->> 'task_group'));
    exception when others then
      raise exception 'import_failed: % — %', v_label, sqlerrm using errcode = 'P0001';
    end;
    if coalesce(v_claim ->> 'capability_node', '') <> '' then
      begin
        perform editorial.link_claim_capability(v_claim_id, v_claim ->> 'capability_node');
      exception when others then
        raise exception 'import_failed: % — %', v_label, sqlerrm using errcode = 'P0001';
      end;
    end if;
    j := 0;
    for v_quote in select value from pg_catalog.jsonb_array_elements(v_claim -> 'quotes') loop
      j := j + 1;
      if not (v_snaps ? coalesce(v_quote ->> 'source', '')) then
        raise exception 'import_failed: % quote % — names a source the file does not have', v_label, j
          using errcode = 'P0001';
      end if;
      begin
        perform public.studio_add_reference(v_claim_id, (v_snaps ->> (v_quote ->> 'source'))::uuid,
                                            v_quote ->> 'quote', v_quote ->> 'locator');
      exception when others then
        raise exception 'import_failed: % quote % — %', v_label, j, sqlerrm using errcode = 'P0001';
      end;
    end loop;
  end loop;

  return v_entity;
end;
$$;

revoke all on function editorial.link_claim_capability(uuid, text) from public, anon, authenticated;
revoke all on function editorial.import_entity_draft(jsonb) from public, anon, authenticated;
revoke all on function public.studio_link_capability(uuid, text) from public, anon, authenticated;
revoke all on function public.studio_capability_nodes() from public, anon, authenticated;
revoke all on function public.studio_claim_capabilities(uuid) from public, anon, authenticated;
revoke all on function public.studio_save_capability_node(text, text, text) from public, anon, authenticated;
grant execute on function public.studio_link_capability(uuid, text) to authenticated;
grant execute on function public.studio_capability_nodes() to authenticated;
grant execute on function public.studio_claim_capabilities(uuid) to authenticated;
grant execute on function public.studio_save_capability_node(text, text, text) to authenticated;
