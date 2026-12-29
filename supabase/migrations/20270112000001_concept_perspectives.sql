-- STU-09, second slice: the Dream, Nightmare and Dual use texts of a concept, and its safeguards
-- (product_backlog.md STU-09; database_design.md §7.8).
--
-- A Nightmare never stands alone: its safeguards name who acts, and one that exists today cites a
-- real instrument. Texts may be saved unfinished; editorial.concept_text_gaps lists what is missing.
--
-- Differences from the design, until something needs the rest: perspectives have no workflow status
-- of their own (the concept's counts) and no stored valence (it follows from the perspective);
-- safeguards belong to a concept only, because futures articles do not exist yet; and one that does
-- not exist today is by definition a fictional design proposal, so that is not stored twice.

create type content.safeguard_type as enum ('engineering', 'organisational', 'regulatory', 'international');
grant usage on type content.safeguard_type to authenticated;

-- The sections each perspective must have. The Studio's labels: apps/web/lib/studio/concept-perspectives.ts.
create function content.perspective_section_keys(p_perspective content.perspective)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_perspective
    when 'dream' then array['positive_applications', 'human_benefits', 'scientific_opportunities',
                            'societal_value', 'environmental_opportunities']
    when 'nightmare' then array['potential_misuse', 'safety_failures', 'privacy_concerns', 'governance_failures',
                                'accountability_problems', 'societal_consequences', 'protective_considerations']
    else array['shared_foundations', 'beneficial_application', 'harmful_application', 'governance_instruments']
  end;
$$;

create table content.concept_perspectives (
  id                 uuid primary key default gen_random_uuid(),
  concept_id         uuid not null references content.speculative_concepts(id) on delete cascade,
  perspective        content.perspective not null,
  sections_json      jsonb not null default '{}'::jsonb,
  -- Dream: "What could go wrong, and who is left out?" Nightmare: "What you can do".
  companion_section  text null check (char_length(companion_section) between 1 and 2000),
  who_benefits       text null check (char_length(who_benefits) between 1 and 2000),
  who_bears_risk     text null check (char_length(who_bears_risk) between 1 and 2000),
  content_note       text null check (char_length(content_note) between 1 and 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid null references account.users(id) on delete set null,
  updated_by         uuid null references account.users(id) on delete set null,
  constraint uq_concept_perspectives__concept_perspective unique (concept_id, perspective),
  constraint ck_concept_perspectives__sections check (
    jsonb_typeof(sections_json) = 'object'
    and (sections_json - content.perspective_section_keys(perspective)) = '{}'::jsonb),
  constraint ck_concept_perspectives__benefit_and_risk check (
    perspective = 'dual_use' or (who_benefits is null and who_bears_risk is null))
);
comment on table content.concept_perspectives is
  'A concept seen three ways. Misuse is described by kind, motive, consequence and governance only.';

create table content.futures_mitigations (
  id                      uuid primary key default gen_random_uuid(),
  concept_perspective_id  uuid not null references content.concept_perspectives(id) on delete cascade,
  safeguard_type          content.safeguard_type not null,
  response                text not null check (char_length(btrim(response)) between 5 and 1000),
  actor                   text not null check (char_length(btrim(actor)) between 2 and 200),
  reference               text null check (char_length(reference) between 3 and 500),
  exists_today            boolean not null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid null references account.users(id) on delete set null,
  updated_by              uuid null references account.users(id) on delete set null,
  constraint ck_futures_mitigations__real_ones_cited check (not exists_today or reference is not null)
);
comment on table content.futures_mitigations is
  'Safeguards: what responds to a risk, and who acts. False in exists_today means a fictional design proposal.';
create index ix_futures_mitigations__perspective on content.futures_mitigations (concept_perspective_id);

create trigger tg_concept_perspectives__audit
  before insert or update on content.concept_perspectives
  for each row execute function util.set_audit_columns();
create trigger tg_concept_perspectives__change_event
  after insert or update or delete on content.concept_perspectives
  for each row execute function util.record_change_event();
create trigger tg_futures_mitigations__audit
  before insert or update on content.futures_mitigations
  for each row execute function util.set_audit_columns();
create trigger tg_futures_mitigations__change_event
  after insert or update or delete on content.futures_mitigations
  for each row execute function util.record_change_event();

-- Staff read; only the functions below write.
alter table content.concept_perspectives enable row level security;
alter table content.futures_mitigations enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.concept_perspectives force row level security;
    alter table content.futures_mitigations force row level security;
  end if;
end
$$;
grant select on content.concept_perspectives, content.futures_mitigations to authenticated;
create policy concept_perspectives_select_staff on content.concept_perspectives
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy futures_mitigations_select_staff on content.futures_mitigations
  for select to authenticated using ((select util.has_staff_role('editor')));

-- ===========================================================================
-- 1. What the texts still miss before the concept could be published
-- ===========================================================================
create function editorial.concept_text_gaps(p_concept_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with views as (
    select v.perspective, s.hazard_sensitivity, coalesce(p.sections_json, '{}'::jsonb) as sections,
           p.companion_section, p.who_benefits, p.who_bears_risk, p.content_note
      from content.speculative_concepts s
     cross join pg_catalog.unnest(pg_catalog.enum_range(null::content.perspective)) as v(perspective)
      left join content.concept_perspectives p on p.concept_id = s.id and p.perspective = v.perspective
     where s.id = p_concept_id
  ), gaps as (
    select w.perspective, k.section as part, k.n
      from views w
     cross join lateral pg_catalog.unnest(content.perspective_section_keys(w.perspective)) with ordinality as k(section, n)
     where w.sections ->> k.section is null
    union all
    select w.perspective, 'companion', 20 from views w where w.perspective <> 'dual_use' and w.companion_section is null
    union all
    select w.perspective, 'who_benefits', 21 from views w where w.perspective = 'dual_use' and w.who_benefits is null
    union all
    select w.perspective, 'who_bears_risk', 22 from views w where w.perspective = 'dual_use' and w.who_bears_risk is null
    union all
    select w.perspective, 'content_note', 23 from views w
     where w.perspective = 'nightmare' and w.hazard_sensitivity <> 'standard' and w.content_note is null
    union all
    select w.perspective, 'safeguards', 24 from views w
     where w.perspective = 'nightmare'
       and (select count(*) from content.futures_mitigations m
              join content.concept_perspectives p on p.id = m.concept_perspective_id
             where p.concept_id = p_concept_id) < 3
  )
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('perspective', g.perspective, 'part', g.part)
                                       order by g.perspective, g.n), '[]'::jsonb)
    from gaps g;
$$;

-- ===========================================================================
-- 2. The Studio's functions
-- ===========================================================================
-- As before, plus the texts, the safeguards and what they miss.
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

-- An editor, and a concept that can be drafted. Locks the concept.
create function editorial.assert_concept_draft(p_concept_id uuid)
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
  select s.status into v_status from content.speculative_concepts s where s.id = p_concept_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'draft' then
    raise exception 'concept_not_draft: it is %', v_status using errcode = 'P0001';
  end if;
end;
$$;

-- p_fields: sections {key: text}, companion, who_benefits, who_bears_risk, content_note
create function public.studio_save_concept_perspective(p_concept_id uuid, p_fields jsonb, p_perspective text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_view      content.perspective;
  v_sections  jsonb;
  v_companion text := nullif(pg_catalog.btrim(p_fields ->> 'companion'), '');
  v_benefits  text := nullif(pg_catalog.btrim(p_fields ->> 'who_benefits'), '');
  v_risk      text := nullif(pg_catalog.btrim(p_fields ->> 'who_bears_risk'), '');
  v_note      text := nullif(pg_catalog.btrim(p_fields ->> 'content_note'), '');
begin
  perform editorial.assert_concept_draft(p_concept_id);
  if p_perspective is null or p_perspective not in ('dream', 'nightmare', 'dual_use') then
    raise exception 'invalid_perspective' using errcode = '22023';
  end if;
  v_view := p_perspective::content.perspective;
  select coalesce(pg_catalog.jsonb_object_agg(t.key, pg_catalog.btrim(t.value)), '{}'::jsonb) into v_sections
    from pg_catalog.jsonb_each_text(coalesce(p_fields -> 'sections', '{}'::jsonb)) t
   where pg_catalog.btrim(t.value) <> '';
  if (v_sections - content.perspective_section_keys(v_view)) <> '{}'::jsonb
     or (v_view <> 'dual_use' and (v_benefits is not null or v_risk is not null))
     or (v_view = 'dual_use' and v_companion is not null) then
    raise exception 'invalid_perspective: a section does not belong to it' using errcode = '22023';
  end if;
  if exists (select 1 from pg_catalog.jsonb_each_text(v_sections) t where pg_catalog.char_length(t.value) > 3000)
     or pg_catalog.char_length(v_companion) > 2000 or pg_catalog.char_length(v_benefits) > 2000
     or pg_catalog.char_length(v_risk) > 2000 or pg_catalog.char_length(v_note) > 500 then
    raise exception 'perspective_too_long' using errcode = '22023';
  end if;

  insert into content.concept_perspectives as p
    (concept_id, perspective, sections_json, companion_section, who_benefits, who_bears_risk, content_note)
  values (p_concept_id, v_view, v_sections, v_companion, v_benefits, v_risk, v_note)
  on conflict (concept_id, perspective) do update
    set sections_json = excluded.sections_json, companion_section = excluded.companion_section,
        who_benefits = excluded.who_benefits, who_bears_risk = excluded.who_bears_risk,
        content_note = excluded.content_note;
end;
$$;

-- p_fields: type, response, actor, reference, exists_today. Safeguards sit beside the Nightmare.
create function public.studio_save_concept_safeguard(p_concept_id uuid, p_fields jsonb, p_safeguard_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_type      text := coalesce(p_fields ->> 'type', '');
  v_response  text := pg_catalog.btrim(coalesce(p_fields ->> 'response', ''));
  v_actor     text := pg_catalog.btrim(coalesce(p_fields ->> 'actor', ''));
  v_reference text := nullif(pg_catalog.btrim(p_fields ->> 'reference'), '');
  v_exists    boolean := (p_fields ->> 'exists_today')::boolean;
  v_view      uuid;
  v_id        uuid;
begin
  perform editorial.assert_concept_draft(p_concept_id);
  if v_type not in ('engineering', 'organisational', 'regulatory', 'international') or v_exists is null
     or pg_catalog.char_length(v_response) not between 5 and 1000
     or pg_catalog.char_length(v_actor) not between 2 and 200
     or pg_catalog.char_length(v_reference) not between 3 and 500 then
    raise exception 'invalid_safeguard' using errcode = '22023';
  end if;
  if v_exists and v_reference is null then
    raise exception 'safeguard_reference_required: one that exists today cites a real instrument' using errcode = '22023';
  end if;

  if p_safeguard_id is not null then
    update content.futures_mitigations m
       set safeguard_type = v_type::content.safeguard_type, response = v_response, actor = v_actor,
           reference = v_reference, exists_today = v_exists
      from content.concept_perspectives p
     where m.id = p_safeguard_id and p.id = m.concept_perspective_id and p.concept_id = p_concept_id
    returning m.id into v_id;
    if v_id is null then
      raise exception 'safeguard_not_found' using errcode = 'P0002';
    end if;
    return v_id;
  end if;

  insert into content.concept_perspectives (concept_id, perspective) values (p_concept_id, 'nightmare')
  on conflict (concept_id, perspective) do nothing;
  select p.id into v_view from content.concept_perspectives p
   where p.concept_id = p_concept_id and p.perspective = 'nightmare';
  insert into content.futures_mitigations (concept_perspective_id, safeguard_type, response, actor, reference, exists_today)
  values (v_view, v_type::content.safeguard_type, v_response, v_actor, v_reference, v_exists)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.studio_delete_concept_safeguard(p_safeguard_id uuid)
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
  select p.concept_id into v_concept
    from content.futures_mitigations m join content.concept_perspectives p on p.id = m.concept_perspective_id
   where m.id = p_safeguard_id;
  if not found then
    raise exception 'safeguard_not_found' using errcode = 'P0002';
  end if;
  perform editorial.assert_concept_draft(v_concept);
  delete from content.futures_mitigations m where m.id = p_safeguard_id;
end;
$$;

revoke all on function content.perspective_section_keys(content.perspective) from public, anon, authenticated;
revoke all on function editorial.concept_text_gaps(uuid) from public, anon, authenticated;
revoke all on function editorial.assert_concept_draft(uuid) from public, anon, authenticated;
revoke all on function public.studio_save_concept_perspective(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function public.studio_save_concept_safeguard(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.studio_delete_concept_safeguard(uuid) from public, anon, authenticated;
grant execute on function public.studio_save_concept_perspective(uuid, jsonb, text) to authenticated;
grant execute on function public.studio_save_concept_safeguard(uuid, jsonb, uuid) to authenticated;
grant execute on function public.studio_delete_concept_safeguard(uuid) to authenticated;
