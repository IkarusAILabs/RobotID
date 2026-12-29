-- DNX-01: a prepared concept draft is imported in one step (product_backlog.md DNX-01, STU-09).
--
-- The concept must already be approved for drafting and still be empty. The import calls the same
-- functions as the Studio's forms, so every rule applies, every quote is checked word for word and
-- the importing editor is the author. It is one transaction: a problem anywhere saves nothing.

-- Rows of one import share a created_at, so they need an order of their own.
alter table content.concept_elements    add column sort_order int not null default 0;
alter table content.futures_mitigations add column sort_order int not null default 0;
alter table content.concept_panels      add column sort_order int not null default 0;

-- As in 20270113000001, in that order.
create or replace function public.studio_concept(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return (
    select pg_catalog.jsonb_build_object(
             'id', s.id, 'code_name', s.code_name, 'premise', s.premise, 'hazard', s.hazard_sensitivity,
             'status', s.status, 'gaps', editorial.concept_element_gaps(s.id),
             'text_gaps', editorial.concept_text_gaps(s.id),
             'panels_missing', editorial.concept_panels_missing(s.id),
             'panels', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', n.id, 'topic', n.topic, 'body', n.body, 'would_need', n.what_would_have_to_be_true,
                        'elements', n.cited_element_ids) order by n.created_at, n.sort_order, n.id)
                 from content.concept_panels n where n.concept_id = s.id), '[]'::jsonb),
             'perspectives', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'perspective', p.perspective, 'sections', p.sections_json, 'companion', p.companion_section,
                        'who_benefits', p.who_benefits, 'who_bears_risk', p.who_bears_risk,
                        'content_note', p.content_note) order by p.perspective)
                 from content.concept_perspectives p where p.concept_id = s.id), '[]'::jsonb),
             'safeguards', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', m.id, 'type', m.safeguard_type, 'response', m.response, 'actor', m.actor,
                        'reference', m.reference, 'exists_today', m.exists_today) order by m.created_at, m.sort_order, m.id)
                 from content.futures_mitigations m
                 join content.concept_perspectives p on p.id = m.concept_perspective_id
                where p.concept_id = s.id), '[]'::jsonb),
             'elements', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', e.id, 'type', e.element_type, 'body', e.body, 'tier', t.short_code,
                        'tier_code', e.tier_code, 'trl_band', e.trl_band, 'perspective', e.perspective,
                        'target', e.is_forward_looking_target, 'snapshot_id', e.source_snapshot_id,
                        'quote', e.quote_verbatim, 'source_title', coalesce(src.title, src.url),
                        'source_url', src.url, 'publisher', src.publisher,
                        'basis', coalesce((
                          select pg_catalog.jsonb_agg(x.basis_element_id order by x.basis_element_id)
                            from content.concept_element_extrapolations x where x.he_element_id = e.id), '[]'::jsonb))
                      order by e.created_at, e.sort_order, e.id)
                 from content.concept_elements e
                 join content.classification_tiers t on t.code = e.tier_code
                 left join staging.source_snapshots ss on ss.id = e.source_snapshot_id
                 left join staging.sources src on src.id = ss.source_id
                where e.concept_id = s.id), '[]'::jsonb))
      from content.speculative_concepts s
     where s.id = p_id);  -- null when not found
end;
$$;

-- As in 20270116000001, in that order.
create or replace function editorial.build_concept_snapshot(p_concept_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
           'fiction_label', 'SPECULATIVE CONCEPT — FICTIONAL',
           'slug', s.slug, 'code_name', s.code_name, 'premise', s.premise,
           'elements', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', e.id, 'body', e.body, 'tier', t.short_code, 'perspective', e.perspective,
                      'target', e.is_forward_looking_target, 'source_title', coalesce(src.title, src.url),
                      'source_url', src.url, 'publisher', src.publisher,
                      'basis', coalesce((
                        select pg_catalog.jsonb_agg(x.basis_element_id order by x.basis_element_id)
                          from content.concept_element_extrapolations x where x.he_element_id = e.id), '[]'::jsonb))
                    order by e.created_at, e.sort_order, e.id)
               from content.concept_elements e
               join content.classification_tiers t on t.code = e.tier_code
               left join staging.source_snapshots ss on ss.id = e.source_snapshot_id
               left join staging.sources src on src.id = ss.source_id
              where e.concept_id = s.id), '[]'::jsonb),
           'perspectives', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'perspective', p.perspective, 'sections', p.sections_json, 'companion', p.companion_section,
                      'who_benefits', p.who_benefits, 'who_bears_risk', p.who_bears_risk,
                      'content_note', p.content_note) order by p.perspective)
               from content.concept_perspectives p where p.concept_id = s.id), '[]'::jsonb),
           'safeguards', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', m.id, 'type', m.safeguard_type, 'response', m.response, 'actor', m.actor,
                      'reference', m.reference, 'exists_today', m.exists_today) order by m.created_at, m.sort_order, m.id)
               from content.futures_mitigations m
               join content.concept_perspectives p on p.id = m.concept_perspective_id
              where p.concept_id = s.id), '[]'::jsonb),
           'panels', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', n.id, 'topic', n.topic, 'body', n.body, 'would_need', n.what_would_have_to_be_true,
                      'elements', n.cited_element_ids) order by n.created_at, n.sort_order, n.id)
               from content.concept_panels n where n.concept_id = s.id), '[]'::jsonb),
           'images', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'path', a.storage_path, 'caption', a.caption, 'alt_text', a.alt_text,
                      'main', a.id = s.hero_concept_asset_2d_id)
                    order by a.id = s.hero_concept_asset_2d_id desc, a.version_no)
               from content.concept_assets a
              where a.concept_id = s.id and a.status = 'approved' and a.archived_at is null), '[]'::jsonb))
    from content.speculative_concepts s
   where s.id = p_concept_id;
$$;

-- p_doc: code_name,
--   sources      [{key, url, publisher, title, tier, text}]
--   elements     [{key, type, body, tier_code, trl_band, perspective, target, source, quote, basis [keys]}]
--   perspectives {dream | nightmare | dual_use: fields of studio_save_concept_perspective}
--   safeguards   [fields of studio_save_concept_safeguard]
--   panels       [{topic, body, would_need, elements [keys]}]
create function public.studio_import_concept_draft(p_doc jsonb, p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name      text;
  v_item      text;
  v_row       jsonb;
  v_n         bigint;
  v_id        uuid;
  v_view      text;
  v_snapshots jsonb := '{}'::jsonb;
  v_elements  jsonb := '{}'::jsonb;
begin
  perform editorial.assert_concept_draft(p_id);
  select s.code_name into v_name from content.speculative_concepts s where s.id = p_id;
  if v_name is distinct from pg_catalog.btrim(coalesce(p_doc ->> 'code_name', '')) then
    raise exception 'concept_name_mismatch: the file is for another concept' using errcode = '22023';
  end if;
  if exists (select 1 from content.concept_elements e where e.concept_id = p_id)
     or exists (select 1 from content.concept_perspectives p where p.concept_id = p_id)
     or exists (select 1 from content.concept_panels n where n.concept_id = p_id) then
    raise exception 'concept_not_empty: an import does not overwrite work' using errcode = 'P0001';
  end if;
  if pg_catalog.jsonb_array_length(coalesce(p_doc -> 'elements', '[]'::jsonb)) = 0 then
    raise exception 'concept_import_empty' using errcode = '22023';
  end if;

  begin
    for v_row in select t.r from pg_catalog.jsonb_array_elements(coalesce(p_doc -> 'sources', '[]'::jsonb)) as t(r) loop
      v_item := 'source “' || coalesce(v_row ->> 'key', '?') || '”';
      v_id := public.studio_add_source_snapshot(v_row ->> 'url', v_row ->> 'publisher', v_row ->> 'title',
                                                v_row ->> 'tier', null, v_row ->> 'text', 'full');
      v_snapshots := v_snapshots || pg_catalog.jsonb_build_object(v_row ->> 'key', v_id);
    end loop;

    -- First the elements that stand alone, then those projected from them.
    for v_row, v_n in
      select t.r, t.n
        from pg_catalog.jsonb_array_elements(p_doc -> 'elements') with ordinality as t(r, n)
       order by pg_catalog.jsonb_array_length(coalesce(t.r -> 'basis', '[]'::jsonb)) > 0, t.n
    loop
      v_item := 'element “' || coalesce(v_row ->> 'key', '?') || '”';
      if v_elements ? coalesce(v_row ->> 'key', '')
         or (v_row ->> 'source' is not null and not v_snapshots ? (v_row ->> 'source'))
         or exists (select 1 from pg_catalog.jsonb_array_elements_text(coalesce(v_row -> 'basis', '[]'::jsonb)) k
                     where not v_elements ? k) then
        raise exception 'import_unknown_key' using errcode = '22023';
      end if;
      v_id := public.studio_save_concept_element(p_id, v_row || pg_catalog.jsonb_build_object(
                'snapshot_id', v_snapshots ->> (v_row ->> 'source'),
                'basis', (select coalesce(pg_catalog.jsonb_agg(v_elements ->> k), '[]'::jsonb)
                            from pg_catalog.jsonb_array_elements_text(coalesce(v_row -> 'basis', '[]'::jsonb)) k)));
      update content.concept_elements e set sort_order = v_n where e.id = v_id;
      v_elements := v_elements || pg_catalog.jsonb_build_object(v_row ->> 'key', v_id);
    end loop;

    for v_view, v_row in select t.key, t.value from pg_catalog.jsonb_each(coalesce(p_doc -> 'perspectives', '{}'::jsonb)) t loop
      v_item := 'the ' || pg_catalog.replace(v_view, '_', ' ') || ' text';
      perform public.studio_save_concept_perspective(p_id, v_row, v_view);
    end loop;

    for v_row, v_n in
      select t.r, t.n from pg_catalog.jsonb_array_elements(coalesce(p_doc -> 'safeguards', '[]'::jsonb)) with ordinality as t(r, n)
    loop
      v_item := 'safeguard ' || v_n;
      v_id := public.studio_save_concept_safeguard(p_id, v_row);
      update content.futures_mitigations m set sort_order = v_n where m.id = v_id;
    end loop;

    for v_row, v_n in
      select t.r, t.n from pg_catalog.jsonb_array_elements(coalesce(p_doc -> 'panels', '[]'::jsonb)) with ordinality as t(r, n)
    loop
      v_item := 'science panel ' || v_n;
      if exists (select 1 from pg_catalog.jsonb_array_elements_text(coalesce(v_row -> 'elements', '[]'::jsonb)) k
                  where not v_elements ? k) then
        raise exception 'import_unknown_key' using errcode = '22023';
      end if;
      v_id := public.studio_save_concept_panel(p_id, v_row || pg_catalog.jsonb_build_object(
                'elements', (select coalesce(pg_catalog.jsonb_agg(v_elements ->> k), '[]'::jsonb)
                               from pg_catalog.jsonb_array_elements_text(coalesce(v_row -> 'elements', '[]'::jsonb)) k)));
      update content.concept_panels n set sort_order = v_n where n.id = v_id;
    end loop;
  exception when others then
    raise exception 'import_failed: % — %', coalesce(v_item, 'the file'), sqlerrm using errcode = sqlstate;
  end;
end;
$$;

revoke all on function public.studio_import_concept_draft(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.studio_import_concept_draft(jsonb, uuid) to authenticated;
