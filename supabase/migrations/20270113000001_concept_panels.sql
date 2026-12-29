-- STU-09, third slice: the science panels of a concept (product_backlog.md STU-09;
-- database_design.md §7.8). A panel explains in at most 200 words where the real technology stops.
-- It names the elements its statements rest on, and ends with what would have to be true.
--
-- Differences from the design, until something needs the rest: no diagram (concept assets are
-- STU-10), no workflow status of its own (the concept's counts), and panels keep the order they
-- were written in instead of a stored display_order.

create table content.concept_panels (
  id                          uuid primary key default gen_random_uuid(),
  concept_id                  uuid not null references content.speculative_concepts(id) on delete cascade,
  topic                       text not null check (char_length(btrim(topic)) between 3 and 120),
  body                        text not null check (
    char_length(btrim(body)) between 20 and 2000
    and array_length(regexp_split_to_array(btrim(body), '\s+'), 1) <= 200),
  what_would_have_to_be_true  text not null check (char_length(btrim(what_would_have_to_be_true)) between 5 and 500),
  cited_element_ids           uuid[] not null check (cardinality(cited_element_ids) >= 1),
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  created_by                  uuid null references account.users(id) on delete set null,
  updated_by                  uuid null references account.users(id) on delete set null
);
comment on table content.concept_panels is 'Short science texts of a concept. Every statement rests on a cited element.';
create index ix_concept_panels__concept on content.concept_panels (concept_id);
create index ix_concept_panels__cited on content.concept_panels using gin (cited_element_ids);

create trigger tg_concept_panels__audit
  before insert or update on content.concept_panels
  for each row execute function util.set_audit_columns();
create trigger tg_concept_panels__change_event
  after insert or update or delete on content.concept_panels
  for each row execute function util.record_change_event();

-- An array has no foreign key, so these two triggers keep the citations true.
create function content.concept_panels_citations_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from pg_catalog.unnest(new.cited_element_ids) as c(id)
     where not exists (select 1 from content.concept_elements e
                        where e.id = c.id and e.concept_id = new.concept_id)) then
    raise exception 'invalid_citation: a panel cites elements of its own concept' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_concept_panels__citations_guard
  before insert or update on content.concept_panels
  for each row execute function content.concept_panels_citations_guard();

create function content.concept_elements_cited_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from content.concept_panels n
              where n.concept_id = old.concept_id and n.cited_element_ids @> array[old.id])
     -- When the whole concept is deleted, its row is already gone.
     and exists (select 1 from content.speculative_concepts s where s.id = old.concept_id) then
    raise exception 'element_cited: a science panel cites it' using errcode = 'P0001';
  end if;
  return old;
end;
$$;
create trigger tg_concept_elements__cited_guard
  before delete on content.concept_elements
  for each row execute function content.concept_elements_cited_guard();

-- Staff read; only the functions below write.
alter table content.concept_panels enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.concept_panels force row level security;
  end if;
end
$$;
grant select on content.concept_panels to authenticated;
create policy concept_panels_select_staff on content.concept_panels
  for select to authenticated using ((select util.has_staff_role('editor')));

-- How many panels are still to be written: one is enough, except for a fully developed concept.
create function editorial.concept_panels_missing(p_concept_id uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, case when s.development_level = 'fully_developed_interactive' then 3 else 1 end
                     - (select count(*) from content.concept_panels n where n.concept_id = s.id))::int
    from content.speculative_concepts s
   where s.id = p_concept_id;
$$;

-- As before, plus the panels.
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
                        'elements', n.cited_element_ids) order by n.created_at, n.id)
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
                        'reference', m.reference, 'exists_today', m.exists_today) order by m.created_at, m.id)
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
                      order by e.created_at, e.id)
                 from content.concept_elements e
                 join content.classification_tiers t on t.code = e.tier_code
                 left join staging.source_snapshots ss on ss.id = e.source_snapshot_id
                 left join staging.sources src on src.id = ss.source_id
                where e.concept_id = s.id), '[]'::jsonb))
      from content.speculative_concepts s
     where s.id = p_id);  -- null when not found
end;
$$;

-- p_fields: topic, body, would_need, elements [ids]
create function public.studio_save_concept_panel(p_concept_id uuid, p_fields jsonb, p_panel_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_topic    text := pg_catalog.btrim(coalesce(p_fields ->> 'topic', ''));
  v_body     text := pg_catalog.btrim(coalesce(p_fields ->> 'body', ''));
  v_need     text := pg_catalog.btrim(coalesce(p_fields ->> 'would_need', ''));
  v_elements uuid[];
  v_id       uuid;
begin
  perform editorial.assert_concept_draft(p_concept_id);
  if pg_catalog.char_length(v_topic) not between 3 and 120
     or pg_catalog.char_length(v_need) not between 5 and 500
     or pg_catalog.char_length(v_body) not between 20 and 2000
     or pg_catalog.array_length(pg_catalog.regexp_split_to_array(v_body, '\s+'), 1) > 200 then
    raise exception 'invalid_panel: at most 200 words' using errcode = '22023';
  end if;
  select coalesce(pg_catalog.array_agg(distinct c::uuid), '{}') into v_elements
    from pg_catalog.jsonb_array_elements_text(coalesce(p_fields -> 'elements', '[]'::jsonb)) c;
  if pg_catalog.cardinality(v_elements) = 0 then
    raise exception 'panel_citation_required' using errcode = '22023';
  end if;

  if p_panel_id is null then
    insert into content.concept_panels (concept_id, topic, body, what_would_have_to_be_true, cited_element_ids)
    values (p_concept_id, v_topic, v_body, v_need, v_elements)
    returning id into v_id;
  else
    update content.concept_panels n
       set topic = v_topic, body = v_body, what_would_have_to_be_true = v_need, cited_element_ids = v_elements
     where n.id = p_panel_id and n.concept_id = p_concept_id
    returning n.id into v_id;
    if v_id is null then
      raise exception 'panel_not_found' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end;
$$;

create function public.studio_delete_concept_panel(p_panel_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_concept uuid;
begin
  perform editorial.assert_editor();
  select n.concept_id into v_concept from content.concept_panels n where n.id = p_panel_id;
  if not found then
    raise exception 'panel_not_found' using errcode = 'P0002';
  end if;
  perform editorial.assert_concept_draft(v_concept);
  delete from content.concept_panels n where n.id = p_panel_id;
end;
$$;

revoke all on function content.concept_panels_citations_guard() from public, anon, authenticated;
revoke all on function content.concept_elements_cited_guard() from public, anon, authenticated;
revoke all on function editorial.concept_panels_missing(uuid) from public, anon, authenticated;
revoke all on function public.studio_save_concept_panel(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.studio_delete_concept_panel(uuid) from public, anon, authenticated;
grant execute on function public.studio_save_concept_panel(uuid, jsonb, uuid) to authenticated;
grant execute on function public.studio_delete_concept_panel(uuid) to authenticated;
