-- Search over published listings (ADR-027): problem first, with filters that tell "no" from "not stated".
-- It reads the locked copies, today's numbers and today's labels, never a draft. Nothing is logged
-- about who searched for what.

-- ---------------------------------------------------------------------------
-- The words of a copy
-- ---------------------------------------------------------------------------
-- The same for copies, for our own words and for what a reader types: "AI-powered" and "wheels/tracks"
-- become plain words.
create or replace function marketplace.search_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.regexp_replace(coalesce(p_text, ''), '[^[:alnum:]]+', ' ', 'g');
$$;

-- A: the problem and how it is solved. B: what it is used for. C: the rest of the description.
-- D: names. Left out on purpose: known limitations, how the work is done today, and protections that are not
-- in place, because "not for use under water" must not be found by a search for work under water.
create or replace function marketplace.search_vector(p_solution jsonb, p_company jsonb)
returns tsvector
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.english'::regconfig, marketplace.search_text(
           pg_catalog.concat_ws(' ', p_solution ->> 'problem', p_solution ->> 'how_it_solves'))), 'A')
      || pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.english'::regconfig, marketplace.search_text(
           pg_catalog.concat_ws(' ', p_solution ->> 'summary', p_solution ->> 'applications'))), 'B')
      || pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.english'::regconfig, marketplace.search_text(
           pg_catalog.concat_ws(' ', p_solution ->> 'description', p_solution ->> 'business_value', (
             select pg_catalog.string_agg(d #>> '{}', ' ')
               from pg_catalog.jsonb_path_query(p_solution, '$.capabilities[*] ? (@.answer == "stated").detail') d)))), 'C')
      || pg_catalog.setweight(pg_catalog.to_tsvector('pg_catalog.english'::regconfig, marketplace.search_text(
           pg_catalog.concat_ws(' ', p_solution ->> 'name', p_solution ->> 'made_by', p_company ->> 'name', (
             select pg_catalog.string_agg(d #>> '{}', ' ')
               from pg_catalog.jsonb_path_query(p_solution, '$.claims[*] ? (@.answer == "declared" && !(@.control == "not_implemented")).name') d)))), 'D');
$$;

-- Worked out from the copy, so it can never say anything else.
alter table marketplace.solution_versions
  add column search_tsv tsvector generated always as (marketplace.search_vector(solution, company)) stored;

-- ---------------------------------------------------------------------------
-- Searching
-- ---------------------------------------------------------------------------
create or replace function marketplace.filter_number(p_filters jsonb, p_key text)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_filters ->> p_key !~ '^-?[0-9]{1,9}([.][0-9]{1,6})?$' then
    raise exception 'invalid_search: % is not a number', p_key using errcode = '22023';
  end if;
  return (p_filters ->> p_key)::numeric;
end;
$$;

-- p_filters, all optional:
--   industry, problem, robot_type: one code each. stages: any of them. topics: all of them described.
--   framework: a code; evidence: the lowest label that counts. Alone, for any standard or law.
--   price_most with currency and pricing_model. region. weeks_most. output_least: units a month.
--   measure with measure_least, measure_most, or both. Measured values only, never a target.
--   unstated: also show listings that do not say whether they fit.
-- Each filter gives yes, no or null for "not stated". "No" leaves a listing out. Null is counted, and is
-- never treated as no. Every word counts once, however often a listing repeats it.
create or replace function public.search_solutions(p_query text, p_filters jsonb, p_page int)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c_size     constant int := 24;
  c_words    constant int := 20;
  c_levels   constant text[] := array['supplier_declared', 'document_supplied', 'document_verified', 'independently_assessed'];
  f          jsonb := coalesce(p_filters, '{}'::jsonb);
  v_words    text[];
  v_left_out int;
  v_level    int;
  v_price    numeric;
  v_weeks    numeric;
  v_output   numeric;
  v_least    numeric;
  v_most     numeric;
  v_out      jsonb;
begin
  perform marketplace.assert_can_browse();
  if pg_catalog.jsonb_typeof(f) <> 'object' or p_page is null or p_page not between 1 and 1000
     or pg_catalog.char_length(p_query) > 200 then
    raise exception 'invalid_search: the search is too long, or not one we know' using errcode = '22023';
  end if;
  if exists (select 1 from pg_catalog.jsonb_object_keys(f) k where k <> all (array[
       'industry', 'problem', 'robot_type', 'stages', 'topics', 'framework', 'evidence', 'price_most', 'currency',
       'pricing_model', 'region', 'weeks_most', 'output_least', 'measure', 'measure_least', 'measure_most', 'unstated']))
     or coalesce(pg_catalog.jsonb_typeof(f -> 'stages'), 'array') <> 'array'
     or coalesce(pg_catalog.jsonb_typeof(f -> 'topics'), 'array') <> 'array' then
    raise exception 'invalid_search: unknown filter' using errcode = '22023';
  end if;
  v_level := pg_catalog.array_position(c_levels, f ->> 'evidence');
  v_price := marketplace.filter_number(f, 'price_most');
  v_weeks := marketplace.filter_number(f, 'weeks_most');
  v_output := marketplace.filter_number(f, 'output_least');
  v_least := marketplace.filter_number(f, 'measure_least');
  v_most := marketplace.filter_number(f, 'measure_most');
  if (f ->> 'evidence' is not null and v_level is null)
     -- A price means nothing without what it is for, and we do not convert currencies.
     or pg_catalog.num_nonnulls(v_price, f ->> 'currency', f ->> 'pricing_model') not in (0, 3)
     or (f ->> 'measure' is null) <> (v_least is null and v_most is null) then
    raise exception 'invalid_search: a filter is incomplete' using errcode = '22023';
  end if;
  v_words := pg_catalog.tsvector_to_array(
    pg_catalog.to_tsvector('pg_catalog.english'::regconfig, marketplace.search_text(p_query)));
  -- On these pages nearly everything is a robot, so beside another word it says nothing.
  if cardinality(v_words) > 1 then
    v_words := pg_catalog.array_remove(v_words, 'robot');
  end if;
  v_left_out := greatest(cardinality(v_words) - c_words, 0);
  v_words := v_words[1:c_words];

  with words as (
    select w.word, pg_catalog.quote_literal(w.word) as lexeme from pg_catalog.unnest(v_words) as w(word)
  -- "materialized": worked out once, and not again for every listing and word.
  ), term_hits as materialized (
    -- Our own words for an industry, a problem or a type of robot, with their synonyms.
    select w.word, pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('code', t.code)) as named,
           case t.kind when 'problem' then 4 else 3 end as points
      from words w
      join marketplace.taxonomy_terms t on t.kind in ('industry', 'problem', 'robot_type')
       and pg_catalog.to_tsvector('pg_catalog.english'::regconfig,
             marketplace.search_text(t.name || ' ' || pg_catalog.array_to_string(t.synonyms, ' '))) @@ w.lexeme::tsquery
  ), published as materialized (
    select s.id, s.slug, s.company_id, v.solution, v.company, v.search_tsv, v.solution -> 'terms' as terms
      from marketplace.solution_versions v
      join marketplace.solutions s on s.id = v.solution_id
      join marketplace.companies c on c.id = s.company_id and c.status = 'active'
     where v.state = 'published'
  ), found as (
    select p.*, h.matched, h.points
      from published p
     cross join lateral (
        select count(*) filter (where x.best > 0) as matched, coalesce(sum(x.best), 0) as points
          from (select greatest(
                         case when p.search_tsv @@ (w.lexeme || ':A')::tsquery then 4
                              when p.search_tsv @@ (w.lexeme || ':B')::tsquery then 3
                              when p.search_tsv @@ (w.lexeme || ':C')::tsquery then 2
                              when p.search_tsv @@ w.lexeme::tsquery then 1 else 0 end,
                         (select max(t.points) from term_hits t
                           where t.word = w.word and p.terms @> t.named)) as best
                  from words w) x) h
     -- At least half of the words. Those with all of them come first.
     where h.matched * 2 >= cardinality(v_words)
  ), judged as (
    select d.*, j.unstated
      from found d
      left join lateral (
        select o.* from marketplace.commercial_offers o where o.solution_id = d.id order by o.id desc limit 1) o on true
      left join lateral (
        select m.* from marketplace.production_declarations m
         where m.solution_id = d.id and m.kind = 'current' order by m.id desc limit 1) m on true
     -- "offset 0": worked out once for each listing, and only if it is asked for.
     cross join lateral (
        select case when v_level is not null
                    then marketplace.assurance(d.company_id, d.id, d.solution, d.company) end as labels offset 0) a
     cross join lateral (
        select bool_or(x.fits is null) as unstated, coalesce(bool_and(x.fits), true) as possible
          from (values
            (f ->> 'industry' is null or d.terms @> pg_catalog.jsonb_build_array(
               pg_catalog.jsonb_build_object('kind', 'industry', 'code', f ->> 'industry'))),
            (f ->> 'problem' is null or d.terms @> pg_catalog.jsonb_build_array(
               pg_catalog.jsonb_build_object('kind', 'problem', 'code', f ->> 'problem'))),
            (f ->> 'robot_type' is null or d.terms @> pg_catalog.jsonb_build_array(
               pg_catalog.jsonb_build_object('kind', 'robot_type', 'code', f ->> 'robot_type'))),
            (case when coalesce(pg_catalog.jsonb_array_length(f -> 'stages'), 0) = 0 then true
                  else f -> 'stages' ? (d.solution ->> 'stage') end),
            ((select case when bool_or(t.answer = 'not_applicable') then false
                          when bool_or(t.answer is distinct from 'stated') then null else true end
                from (select (select c ->> 'answer' from pg_catalog.jsonb_path_query(d.solution, '$.capabilities[*]') c
                               where c ->> 'topic' = q.code limit 1) as answer
                        from pg_catalog.jsonb_array_elements_text(coalesce(f -> 'topics', '[]'::jsonb)) as q(code)) t)),
            (case when f ->> 'framework' is null and v_level is null then true else (
               select case when bool_or(c ->> 'answer' = 'declared' and (coalesce(v_level, 1) = 1 or pg_catalog.array_position(c_levels, (
                                  select l ->> 'label' from pg_catalog.jsonb_array_elements(a.labels) l
                                   where l ->> 'claim' = c ->> 'id' limit 1)) >= v_level)) then true
                           when bool_or(c ->> 'answer' = 'declared') then false
                           when f ->> 'framework' is not null and bool_and(c ->> 'answer' = 'not_applicable') then false end
                 from (select pg_catalog.jsonb_path_query(d.solution, '$.claims[*] ? (@.subject == "framework")') as c
                       union all
                       select pg_catalog.jsonb_path_query(d.company, '$.claims[*] ? (@.subject == "framework")')) k
                where f ->> 'framework' is null or k.c ->> 'code' = f ->> 'framework') end),
            -- Another currency or another way of selling cannot be compared, which is not a "no".
            (case when v_price is null then true
                  when o.price_answer = 'stated' and o.currency = f ->> 'currency' and o.pricing_model = f ->> 'pricing_model'
                  then o.price_min <= v_price end),
            (case when f ->> 'region' is null then true
                  when coalesce(pg_catalog.jsonb_array_length(d.solution -> 'sales_regions'), 0) = 0 then null
                  else d.solution -> 'sales_regions' ?| array[f ->> 'region', 'worldwide'] end),
            (case when v_weeks is null then true
                  when o.lead_time_answer = 'stated' then coalesce(o.lead_weeks_max, o.lead_weeks_min) <= v_weeks end),
            -- What is possible now. Never the highest output reached, and never a plan.
            (case when v_output is null then true
                  when m.answer = 'stated'
                  then m.units::numeric * case m.per when 'week' then 52 when 'month' then 12 else 1 end >= v_output * 12 end),
            (case when f ->> 'measure' is null then true else (
               select bool_or((x ->> 'value')::numeric >= coalesce(v_least, (x ->> 'value')::numeric)
                              and (x ->> 'value')::numeric <= coalesce(v_most, (x ->> 'value')::numeric))
                 from pg_catalog.jsonb_path_query(d.solution, '$.specifications[*] ? (@.basis == "measured")') x
                where x ->> 'measure' = f ->> 'measure') end)
          ) as x(fits)) j
     where j.possible
  ), shown as (
    select * from judged g where not g.unstated or f ->> 'unstated' = 'true'
  ), page as (
    select * from shown order by matched desc, points desc, pg_catalog.lower(solution ->> 'name'), slug
     limit c_size offset (p_page - 1) * c_size
  )
  select pg_catalog.jsonb_build_object(
    'words', cardinality(v_words), 'words_left_out', v_left_out,
    'page', p_page, 'size', c_size,
    'total', (select count(*) from shown),
    'unstated', (select count(*) from judged g where g.unstated),
    'results', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'slug', p.slug, 'name', p.solution -> 'name', 'summary', p.solution -> 'summary',
               'stage', p.solution -> 'stage', 'company', p.company -> 'name', 'country_code', p.company -> 'country_code',
               'terms', p.terms, 'matched', p.matched, 'unstated', p.unstated,
               'commercial', marketplace.commercial_document(p.id))
             order by p.matched desc, p.points desc, pg_catalog.lower(p.solution ->> 'name'), p.slug)
        from page p), '[]'::jsonb),
    -- Everything there is to choose from. "listings": how many published ones name it.
    'terms', (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', t.code, 'kind', t.kind, 'name', t.name, 'unit', t.unit,
               'listings', case when t.kind in ('industry', 'problem', 'robot_type') then (
                 select count(*) from published p
                  where p.terms @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('code', t.code))) end)
             order by t.kind, t.sort_order)
        from marketplace.taxonomy_terms t
       where t.kind in ('industry', 'problem', 'robot_type', 'capability', 'measure')),
    'frameworks', (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code', w.code, 'name', w.name) order by w.sort_order)
        from marketplace.frameworks w)) into v_out;
  return v_out;
end;
$$;

revoke all on function marketplace.search_text(text), marketplace.search_vector(jsonb, jsonb),
  marketplace.filter_number(jsonb, text) from public, anon, authenticated;
revoke all on function public.search_solutions(text, jsonb, int) from public, anon;
grant execute on function public.search_solutions(text, jsonb, int) to authenticated;
