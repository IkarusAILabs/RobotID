-- STU-09, first slice: the elements of an approved concept (product_backlog.md STU-09;
-- database_design.md §7.8; DL77). Every element has a classification tier. Anything that is not
-- fictional needs a source, quoted word for word, and a hypothetical element says which real
-- developments it is projected from.
--
-- An editor may save an element before its source is found. What is still missing is listed by
-- editorial.concept_element_gaps, which publishing will have to find empty.
--
-- Left for later slices, with the feature that fills them: claim_id, the hotspot columns,
-- uplift_review_id and is_published. Nothing about a concept is public yet.

create type content.perspective as enum ('dream', 'nightmare', 'dual_use');
create type content.concept_element_type as enum
  ('component', 'capability_claim', 'panel_statement', 'scenario_element', 'safeguard_feature');
grant usage on type content.perspective, content.concept_element_type to authenticated;

-- ===========================================================================
-- 1. The five tiers (reference data; codes match packages/content-schema/src/lookups.ts)
-- ===========================================================================
create table content.classification_tiers (
  code                        text primary key check (code in ('real_technology_foundation', 'research_demonstrated',
                                'emerging_development', 'hypothetical_extrapolation', 'fictional')),
  short_code                  text not null unique check (short_code in ('RTF', 'RDC', 'ED', 'HE', 'FIC')),
  name                        text not null,
  display_label               text not null,
  maps_to_maturity_code       text null references content.maturity_labels(code) on delete restrict,
  allowed_trl_bands           content.trl_band[] not null,
  requires_source             boolean not null,
  requires_extrapolated_from  boolean not null,
  display_order               smallint not null,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  created_by                  uuid null references account.users(id) on delete set null,
  updated_by                  uuid null references account.users(id) on delete set null,
  constraint ck_classification_tiers__fiction_rules check (
    code <> 'fictional' or (maps_to_maturity_code is null and not requires_source))
);
create trigger tg_classification_tiers__audit
  before insert or update on content.classification_tiers
  for each row execute function util.set_audit_columns();

insert into content.classification_tiers
  (code, short_code, name, display_label, maps_to_maturity_code, allowed_trl_bands, requires_source, requires_extrapolated_from, display_order)
values
  ('real_technology_foundation', 'RTF', 'Real technology foundation', 'Real technology foundation', 'existing',
   array['trl_8_9']::content.trl_band[], true, false, 1),
  ('research_demonstrated', 'RDC', 'Research-demonstrated capability', 'Research-demonstrated capability', 'emerging',
   array['trl_3_4', 'trl_5_7']::content.trl_band[], true, false, 2),
  ('emerging_development', 'ED', 'Emerging development', 'Emerging development', 'emerging',
   array['trl_5_7']::content.trl_band[], true, false, 3),
  ('hypothetical_extrapolation', 'HE', 'Hypothetical extrapolation', 'Hypothetical extrapolation', 'speculative',
   array['trl_1_2_or_nd']::content.trl_band[], true, true, 4),
  ('fictional', 'FIC', 'Fictional element', 'Fictional', null, '{}', false, false, 5);

-- ===========================================================================
-- 2. Elements, and what a hypothetical element is projected from
-- ===========================================================================
create table content.concept_elements (
  id                           uuid primary key default gen_random_uuid(),
  concept_id                   uuid not null references content.speculative_concepts(id) on delete cascade,
  element_type                 content.concept_element_type not null,
  body                         text not null check (char_length(btrim(body)) between 5 and 1000),
  tier_code                    text not null references content.classification_tiers(code) on delete restrict,
  derived_maturity_label_code  text generated always as (
    case tier_code
      when 'real_technology_foundation' then 'existing'
      when 'research_demonstrated'      then 'emerging'
      when 'emerging_development'       then 'emerging'
      when 'hypothetical_extrapolation' then 'speculative'
      else null
    end) stored,
  trl_band                     content.trl_band null,
  perspective                  content.perspective null,  -- null: shared by all three
  source_snapshot_id           uuid null references staging.source_snapshots(id) on delete restrict,
  quote_verbatim               text null check (char_length(quote_verbatim) between 1 and 2000),
  quote_verified               boolean not null default false,  -- set only by the trigger below
  is_forward_looking_target    boolean not null default false,
  created_at                   timestamptz not null default now(),
  updated_at                   timestamptz not null default now(),
  created_by                   uuid null references account.users(id) on delete set null,
  updated_by                   uuid null references account.users(id) on delete set null,
  constraint ck_concept_elements__trl_matches_tier check (
    case tier_code
      when 'real_technology_foundation' then trl_band is not null and trl_band = 'trl_8_9'
      when 'research_demonstrated'      then trl_band is not null and trl_band in ('trl_3_4', 'trl_5_7')
      when 'emerging_development'       then trl_band is not null and trl_band = 'trl_5_7'
      when 'hypothetical_extrapolation' then trl_band is not null and trl_band = 'trl_1_2_or_nd'
      else trl_band is null
    end),
  constraint ck_concept_elements__source_pair check ((source_snapshot_id is null) = (quote_verbatim is null)),
  constraint ck_concept_elements__fiction_unsourced check (tier_code <> 'fictional' or source_snapshot_id is null),
  constraint ck_concept_elements__target_is_emerging check (
    not is_forward_looking_target or tier_code = 'emerging_development')
);
comment on table content.concept_elements is 'One statement about a concept, always with a classification tier.';
create index ix_concept_elements__concept on content.concept_elements (concept_id);
create index ix_concept_elements__snapshot on content.concept_elements (source_snapshot_id);

create table content.concept_element_extrapolations (
  he_element_id     uuid not null references content.concept_elements(id) on delete cascade,
  basis_element_id  uuid not null references content.concept_elements(id) on delete restrict,
  primary key (he_element_id, basis_element_id),
  constraint ck_concept_element_extrapolations__not_self check (he_element_id <> basis_element_id)
);
create index ix_concept_element_extrapolations__basis on content.concept_element_extrapolations (basis_element_id);

create trigger tg_concept_elements__audit
  before insert or update on content.concept_elements
  for each row execute function util.set_audit_columns();
create trigger tg_concept_elements__change_event
  after insert or update or delete on content.concept_elements
  for each row execute function util.record_change_event();

-- The quote is found in the copied source text, or it is not verified. A caller's own value is ignored.
create function content.concept_elements_verify_quote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.quote_verified := new.quote_verbatim is not null and exists (
    select 1 from staging.source_snapshots ss
     where ss.id = new.source_snapshot_id
       and pg_catalog.strpos(ss.normalised_text, new.quote_verbatim) > 0);
  return new;
end;
$$;
create trigger tg_concept_elements__verify_quote
  before insert or update on content.concept_elements
  for each row execute function content.concept_elements_verify_quote();

-- Projected only from research or emerging developments of the same concept.
create function content.concept_extrapolations_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
      from content.concept_elements he
      join content.concept_elements b on b.concept_id = he.concept_id
     where he.id = new.he_element_id and he.tier_code = 'hypothetical_extrapolation'
       and b.id = new.basis_element_id and b.tier_code in ('research_demonstrated', 'emerging_development')) then
    raise exception 'invalid_basis: project only from a research-demonstrated or emerging element of the same concept'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_concept_element_extrapolations__guard
  before insert or update on content.concept_element_extrapolations
  for each row execute function content.concept_extrapolations_guard();

-- ... and an element that others are projected from keeps a tier that allows it.
create function content.concept_elements_tier_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.concept_id is distinct from old.concept_id then
    raise exception 'an element stays with its concept' using errcode = 'P0001';
  end if;
  if new.tier_code not in ('research_demonstrated', 'emerging_development') and exists (
       select 1 from content.concept_element_extrapolations x where x.basis_element_id = new.id) then
    raise exception 'element_in_use: a hypothetical element is projected from it' using errcode = 'P0001';
  end if;
  if new.tier_code <> 'hypothetical_extrapolation' and exists (
       select 1 from content.concept_element_extrapolations x where x.he_element_id = new.id) then
    raise exception 'invalid_basis: only a hypothetical element is projected from others' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_concept_elements__tier_guard
  before update on content.concept_elements
  for each row execute function content.concept_elements_tier_guard();

-- Staff read; only the functions below write.
alter table content.classification_tiers enable row level security;
alter table content.concept_elements enable row level security;
alter table content.concept_element_extrapolations enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.classification_tiers force row level security;
    alter table content.concept_elements force row level security;
    alter table content.concept_element_extrapolations force row level security;
  end if;
end
$$;
grant select on content.classification_tiers, content.concept_elements, content.concept_element_extrapolations to authenticated;
create policy classification_tiers_select_staff on content.classification_tiers
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy concept_elements_select_staff on content.concept_elements
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy concept_element_extrapolations_select_staff on content.concept_element_extrapolations
  for select to authenticated using ((select util.has_staff_role('editor')));

-- ===========================================================================
-- 3. What the elements still miss before the concept could be published
-- ===========================================================================
create function editorial.concept_element_gaps(p_concept_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code', g.code, 'element_id', g.element_id)
                                       order by g.position, g.created_at, g.element_id), '[]'::jsonb)
    from (
      select 'too_few_elements' as code, null::uuid as element_id, 1 as position, null::timestamptz as created_at
       where (select count(*) from content.concept_elements e where e.concept_id = p_concept_id) < 6
      union all
      select case when not e.quote_verified then 'source_missing' else 'source_not_read_in_full' end, e.id, 2, e.created_at
        from content.concept_elements e
        join content.classification_tiers t on t.code = e.tier_code
        left join staging.source_snapshots ss on ss.id = e.source_snapshot_id
       where e.concept_id = p_concept_id and t.requires_source
         and (not e.quote_verified or ss.fetch_mode <> 'full')
      union all
      select 'basis_missing', e.id, 3, e.created_at
        from content.concept_elements e
        join content.classification_tiers t on t.code = e.tier_code
       where e.concept_id = p_concept_id and t.requires_extrapolated_from
         and not exists (select 1 from content.concept_element_extrapolations x where x.he_element_id = e.id)) g;
$$;

-- ===========================================================================
-- 4. The Studio's functions
-- ===========================================================================
create function public.studio_concept(p_id uuid)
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

-- p_fields: type, body, tier_code, trl_band, perspective, target, snapshot_id, quote, basis [ids]
create function public.studio_save_concept_element(p_concept_id uuid, p_fields jsonb, p_element_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status   content.workflow_status;
  v_body     text := pg_catalog.btrim(coalesce(p_fields ->> 'body', ''));
  v_type     text := coalesce(p_fields ->> 'type', '');
  v_view     text := nullif(p_fields ->> 'perspective', '');
  v_band     text := nullif(p_fields ->> 'trl_band', '');
  v_target   boolean := coalesce((p_fields ->> 'target')::boolean, false);
  v_snapshot uuid := nullif(p_fields ->> 'snapshot_id', '')::uuid;
  v_quote    text := nullif(util.normalise_whitespace(p_fields ->> 'quote'), '');
  v_basis    uuid[];
  v_tier     content.classification_tiers%rowtype;
  v_id       uuid := p_element_id;
begin
  perform editorial.assert_editor();
  select s.status into v_status from content.speculative_concepts s where s.id = p_concept_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'concept_not_draft: it is %', v_status using errcode = 'P0001';
  end if;

  if v_type not in ('component', 'capability_claim', 'panel_statement', 'scenario_element', 'safeguard_feature')
     or v_view not in ('dream', 'nightmare', 'dual_use')
     or pg_catalog.char_length(v_body) not between 5 and 1000 then
    raise exception 'invalid_element' using errcode = '22023';
  end if;
  select t.* into v_tier from content.classification_tiers t where t.code = p_fields ->> 'tier_code';
  if not found then
    raise exception 'invalid_tier: every element has one' using errcode = '22023';
  end if;
  -- Only one tier leaves a choice of readiness band.
  if v_band is null and pg_catalog.cardinality(v_tier.allowed_trl_bands) = 1 then
    v_band := v_tier.allowed_trl_bands[1]::text;
  end if;
  if (pg_catalog.cardinality(v_tier.allowed_trl_bands) = 0 and v_band is not null)
     or (pg_catalog.cardinality(v_tier.allowed_trl_bands) > 0
         and (v_band is null or v_band <> all (v_tier.allowed_trl_bands::text[]))) then
    raise exception 'invalid_tier: the readiness band does not fit the tier' using errcode = '22023';
  end if;
  if v_target and v_tier.code <> 'emerging_development' then
    raise exception 'invalid_target: only an emerging development can be a stated target' using errcode = '22023';
  end if;

  if v_tier.code = 'fictional' and (v_snapshot is not null or v_quote is not null) then
    raise exception 'fictional_no_source' using errcode = '22023';
  end if;
  if (v_snapshot is null) <> (v_quote is null) then
    raise exception 'source_and_quote: give both or neither' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_quote) > 2000 then
    raise exception 'quote_too_long: quote at most 2,000 characters' using errcode = '22023';
  end if;
  if v_quote is not null and not exists (
       select 1 from staging.source_snapshots ss
        where ss.id = v_snapshot and pg_catalog.strpos(ss.normalised_text, v_quote) > 0) then
    raise exception 'quote_not_found: the quote is not word-for-word in the source text' using errcode = 'P0001';
  end if;

  select coalesce(pg_catalog.array_agg(distinct b::uuid), '{}') into v_basis
    from pg_catalog.jsonb_array_elements_text(coalesce(p_fields -> 'basis', '[]'::jsonb)) b;
  if pg_catalog.cardinality(v_basis) > 0 and not v_tier.requires_extrapolated_from then
    raise exception 'invalid_basis: only a hypothetical element is projected from others' using errcode = '22023';
  end if;

  if v_id is null then
    insert into content.concept_elements (concept_id, element_type, body, tier_code, trl_band, perspective,
                                          source_snapshot_id, quote_verbatim, is_forward_looking_target)
    values (p_concept_id, v_type::content.concept_element_type, v_body, v_tier.code, v_band::content.trl_band,
            v_view::content.perspective, v_snapshot, v_quote, v_target)
    returning id into v_id;
  else
    if not exists (select 1 from content.concept_elements e where e.id = v_id and e.concept_id = p_concept_id) then
      raise exception 'element_not_found' using errcode = 'P0002';
    end if;
    delete from content.concept_element_extrapolations x where x.he_element_id = v_id;
    update content.concept_elements e
       set element_type = v_type::content.concept_element_type, body = v_body, tier_code = v_tier.code,
           trl_band = v_band::content.trl_band, perspective = v_view::content.perspective,
           source_snapshot_id = v_snapshot, quote_verbatim = v_quote, is_forward_looking_target = v_target
     where e.id = v_id;
  end if;
  insert into content.concept_element_extrapolations (he_element_id, basis_element_id)
  select v_id, b from pg_catalog.unnest(v_basis) b;
  return v_id;
end;
$$;

create function public.studio_delete_concept_element(p_element_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status content.workflow_status;
begin
  perform editorial.assert_editor();
  select s.status into v_status
    from content.concept_elements e join content.speculative_concepts s on s.id = e.concept_id
   where e.id = p_element_id for update of s;
  if not found then
    raise exception 'element_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'concept_not_draft: it is %', v_status using errcode = 'P0001';
  end if;
  if exists (select 1 from content.concept_element_extrapolations x where x.basis_element_id = p_element_id) then
    raise exception 'element_in_use: a hypothetical element is projected from it' using errcode = 'P0001';
  end if;
  delete from content.concept_elements e where e.id = p_element_id;
end;
$$;

revoke all on function content.concept_elements_verify_quote() from public, anon, authenticated;
revoke all on function content.concept_extrapolations_guard() from public, anon, authenticated;
revoke all on function content.concept_elements_tier_guard() from public, anon, authenticated;
revoke all on function editorial.concept_element_gaps(uuid) from public, anon, authenticated;
revoke all on function public.studio_concept(uuid) from public, anon, authenticated;
revoke all on function public.studio_save_concept_element(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.studio_delete_concept_element(uuid) from public, anon, authenticated;
grant execute on function public.studio_concept(uuid) to authenticated;
grant execute on function public.studio_save_concept_element(uuid, jsonb, uuid) to authenticated;
grant execute on function public.studio_delete_concept_element(uuid) to authenticated;
