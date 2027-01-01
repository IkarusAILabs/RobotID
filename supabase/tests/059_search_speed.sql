-- How long visitors wait with 1,000 published listings (ADR-030), which is many more than we expect at the start. Supabase
-- stops a question of a visitor after three seconds, so that is the limit here. The times are printed as warnings.
-- It measures this computer, not the live one: read them as an order of size.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"on"' where key = 'marketplace_mode';
update marketplace.solution_versions set state = 'withdrawn', ended_at = now() where state = 'published';
insert into marketplace.companies (id, name, country_code)
  select ('00000000-0000-4000-8000-00005900' || lpad(c::text, 4, '0'))::uuid, 'Example Robotics ' || c, 'GB' from generate_series(1, 20) c;
insert into marketplace.solutions (id, company_id, name, slug)
  select ('00000000-0000-4000-8000-00005901' || lpad(g::text, 4, '0'))::uuid,
         ('00000000-0000-4000-8000-00005900' || lpad((g % 20 + 1)::text, 4, '0'))::uuid, 'Robot ' || g, 'speed-' || g
    from generate_series(1, 1000) g;
insert into marketplace.evidence_documents (id, company_id, file_hash, file_type, file_size, document_type, title, issuer, scope, issued_on)
  select ('00000000-0000-4000-8000-00005902' || lpad(c::text, 4, '0'))::uuid, ('00000000-0000-4000-8000-00005900' || lpad(c::text, 4, '0'))::uuid,
         lpad(c::text, 64, '0'), 'pdf', 100, 'certificate', 'Certificate', 'Example Test House', 'All products', current_date - 10
    from generate_series(1, 20) c;
-- About as long as a real listing: some 850 words of text, ten topics, five measured values and three standards.
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at)
  select s.id, 1, jsonb_build_object(
           'format', 3, 'name', s.name, 'summary', 'Moves parts between two places.', 'stage', 'production', 'openness', '[]'::jsonb,
           'problem', w.text[1], 'how_it_solves', w.text[2], 'description', w.text[3],
           'terms', jsonb_build_array(
             jsonb_build_object('kind', 'industry', 'code', case when n.g % 3 = 0 then 'logistics' else 'manufacturing' end),
             jsonb_build_object('kind', 'problem', 'code', case when n.g % 2 = 0 then 'site_inspection' else 'assembly' end),
             jsonb_build_object('kind', 'robot_type', 'code', 'mobile_robot')),
           'capabilities', (select jsonb_agg(jsonb_build_object('topic', x, 'name', x, 'answer', 'stated', 'detail', 'It does this alone, and says when it cannot.'))
                              from unnest(array['autonomy', 'navigation', 'sensors', 'actuators', 'ai', 'connectivity', 'environment', 'hardware', 'software', 'integration']) x),
           'specifications', (select jsonb_agg(jsonb_build_object('measure', x, 'name', x, 'value', n.g, 'unit', 'kg', 'basis', 'measured'))
                                from unnest(array['payload', 'reach', 'speed', 'weight', 'run_time']) x),
           'sales_regions', '["united_kingdom"]'::jsonb,
           'claims', (select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'subject', 'framework', 'code', x, 'name', x, 'answer', 'declared',
                               'documents', jsonb_build_array(jsonb_build_object('id', replace(s.company_id::text, '00005900', '00005902')))))
                        from unnest(array['iso_10218_1', 'iso_12100', 'iec_62443']) x)),
         '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'published', 'submission-1', now()
    from marketplace.solutions s cross join lateral (select substr(s.slug, 7)::int as g) n
   -- Every third word is one that few other listings have, as with names and numbers in a real text.
   cross join lateral (select array_agg(t.words order by t.part) as text from (
     select p.part, string_agg(case when x % 3 = 0 then substr(md5(n.g || '-' || p.part || '-' || x), 1, 7)
              else (array['people', 'carry', 'heavy', 'parts', 'through', 'warehouse', 'night', 'vehicle', 'drives', 'shelves', 'reads',
                          'labels', 'stops', 'finds', 'laser', 'scanner', 'line', 'quickly', 'battery', 'charger', 'sensor', 'camera'])
                   [1 + (x * 7 + n.g * p.part) % 22] end, ' ' order by x) as words
       from (values (1, 170), (2, 230), (3, 450)) p(part, size) cross join lateral generate_series(1, p.size) x
      group by p.part) t) w
   where s.slug like 'speed-%';
insert into marketplace.commercial_offers (solution_id, pricing_model, price_answer, price_min, currency, lead_time_answer, lead_weeks_min)
  select s.id, 'purchase', 'stated', 9000, 'GBP', 'stated', 4 from marketplace.solutions s where s.slug like 'speed-%';
analyze marketplace.solution_versions, marketplace.solutions, marketplace.commercial_offers, marketplace.evidence_documents;

create function pg_temp.seconds(p_what text, p_sql text)
returns numeric
language plpgsql
as $$
declare
  v_from timestamptz := clock_timestamp();
  v_took numeric;
begin
  execute p_sql;
  v_took := round(extract(epoch from clock_timestamp() - v_from)::numeric, 3);
  raise warning 'with 1,000 listings, %: % s', p_what, v_took;
  return v_took;
end;
$$;

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select is((public.search_solutions(null, '{}', 1) ->> 'total')::int, 1000, 'all 1,000 are found');
select cmp_ok(pg_temp.seconds('the whole list', $$select public.search_solutions(null, '{}', 1)$$), '<', 3.0, 'the whole list');
select cmp_ok(pg_temp.seconds('twenty words', $$select public.search_solutions('people carry heavy parts warehouse night vehicle drives shelves reads labels stops finds laser scanner line quickly battery charger sensor camera', '{}', 1)$$), '<', 3.0, 'twenty words');
select cmp_ok(pg_temp.seconds('filters', $$select public.search_solutions('warehouse', '{"industry": "logistics", "problem": "site_inspection", "topics": ["autonomy", "sensors"], "price_most": "10000", "currency": "GBP", "pricing_model": "purchase", "region": "united_kingdom", "weeks_most": "8", "measure": "payload", "measure_least": "5"}', 1)$$), '<', 3.0, 'many filters');
select cmp_ok(pg_temp.seconds('labels', $$select public.search_solutions(null, '{"evidence": "document_supplied"}', 1)$$), '<', 3.0, 'the labels of every listing');
select cmp_ok(pg_temp.seconds('one listing', $$select public.marketplace_listing('speed-500')$$), '<', 1.0, 'one listing');

select * from finish();
rollback;
