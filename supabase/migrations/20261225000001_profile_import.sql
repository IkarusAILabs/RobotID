-- RobotID — Studio profile import (EP-19 support; ST-03)
--
-- Loads a prepared profile as a draft in one transaction: the profile, its sources (with the
-- text the editor pasted from the live page), its claims and their quotes. It calls the same
-- functions as the Studio's forms, so every rule still applies: editor at aal2, the
-- word-for-word quote check, and claims start as proposed. The importing editor is the author,
-- so another editor must approve every claim and the profile (four eyes). If any step fails,
-- nothing is saved and the error names the item.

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
  i         int := 0;
  j         int;
begin
  perform editorial.assert_editor();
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

create or replace function public.studio_import_entity_draft(p_doc jsonb)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.import_entity_draft(p_doc);
$$;

revoke all on function editorial.import_entity_draft(jsonb) from public, anon, authenticated;
revoke all on function public.studio_import_entity_draft(jsonb) from public, anon, authenticated;
grant execute on function public.studio_import_entity_draft(jsonb) to authenticated;
