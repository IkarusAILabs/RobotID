-- RobotID — Studio import: the editor confirms reading each source (EP-19)
--
-- The import no longer asks editors to paste a page. For prepared profiles the server copies
-- the maker's page and stores its text, so quotes are still checked word for word against a
-- stored copy; the editor confirms they opened the page and checked each quote. When a site
-- refuses the server, the editor pastes only the lines with the quotes. Each confirmation is
-- recorded with how the text was captured, and cannot be changed afterwards.

create table editorial.source_read_confirmations (
  id            uuid primary key default gen_random_uuid(),
  entity_id     uuid not null references content.entities(id) on delete cascade,
  snapshot_id   uuid not null references staging.source_snapshots(id) on delete restrict,
  confirmed_by  uuid not null references account.users(id) on delete restrict,
  confirmed_at  timestamptz not null default now(),
  capture       text not null check (capture in ('server_copy', 'editor_paste')),
  constraint uq_source_read_confirmations unique (entity_id, snapshot_id, confirmed_by)
);
comment on table editorial.source_read_confirmations is
  'An editor confirmed opening a source page and checking the quotes taken from it. capture: server_copy (the Studio copied the page) or editor_paste (the editor pasted the lines).';

create or replace function editorial.source_read_confirmations_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'append_only: a read confirmation cannot be changed' using errcode = 'P0001';
end;
$$;
create trigger tg_source_read_confirmations__guard
  before update on editorial.source_read_confirmations
  for each row execute function editorial.source_read_confirmations_guard();

alter table editorial.source_read_confirmations enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table editorial.source_read_confirmations force row level security;
  end if;
end
$$;
grant select on editorial.source_read_confirmations to authenticated;
create policy source_read_confirmations_select_staff on editorial.source_read_confirmations
  for select to authenticated using ((select util.has_staff_role('editor')));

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

revoke all on function editorial.import_entity_draft(jsonb) from public, anon, authenticated;
