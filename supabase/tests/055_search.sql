-- Search (ADR-027): that the seven searches of the specification find the right listings, that only what is
-- published is found, that "no" and "not stated" stay apart, what counts as a price, an output and a
-- measured value, the order, and who may search.
-- Buyer ...5501 (member of company B), outsider ...5502, owner of company A ...5503
begin;
create extension if not exists pgtap with schema extensions;

select plan(80);

create or replace function pg_temp.sign_up(p_id uuid, p_email text, p_confirmed boolean default true)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values (p_id, p_email, case when p_confirmed then now() end,
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

create or replace function pg_temp.act_as(p_id uuid, p_aal text default 'aal2')
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', p_aal)::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"public"' where key = 'registration_mode';
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000005501', 'buyer@search.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005502', 'outsider@search.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005503', 'owner@search.test');
insert into marketplace.companies (id, name, country_code) values ('00000000-0000-4000-8000-000000005551', 'Example Robotics', 'GB'), ('00000000-0000-4000-8000-000000005552', 'Buyer Ltd', 'GB');
insert into marketplace.company_members (company_id, user_id, role) values ('00000000-0000-4000-8000-000000005551', '00000000-0000-4000-8000-000000005503', 'owner'), ('00000000-0000-4000-8000-000000005552', '00000000-0000-4000-8000-000000005501', 'owner');
insert into marketplace.evidence_documents (id, company_id, file_hash, file_type, file_size, document_type, title, issuer, scope, issued_on)
  values ('00000000-0000-4000-8000-000000005591', '00000000-0000-4000-8000-000000005551', repeat('d', 64), 'pdf', 100, 'certificate', 'Certificate 1', 'Example Test House', 'Line Check version 1', current_date - 10);
insert into marketplace.evidence_documents (id, company_id, file_hash, file_type, file_size, document_type, title, issuer, scope, issued_on, expires_on)
  values ('00000000-0000-4000-8000-000000005592', '00000000-0000-4000-8000-000000005551', repeat('e', 64), 'pdf', 100, 'certificate', 'Certificate 2', 'Example Test House', 'Shelf Scout version 1', current_date - 10, current_date - 1);
-- Only listings of this suite, whatever else the database holds.
update marketplace.solution_versions set state = 'withdrawn', ended_at = now() where state = 'published';
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000005561', '00000000-0000-4000-8000-000000005551', 'Shelf Scout', 'search-shelf-scout'),
  ('00000000-0000-4000-8000-000000005562', '00000000-0000-4000-8000-000000005551', 'Field Eye', 'search-field-eye'),
  ('00000000-0000-4000-8000-000000005563', '00000000-0000-4000-8000-000000005551', 'Line Check', 'search-line-check'),
  ('00000000-0000-4000-8000-000000005564', '00000000-0000-4000-8000-000000005551', 'Bench Arm', 'search-bench-arm'),
  ('00000000-0000-4000-8000-000000005565', '00000000-0000-4000-8000-000000005551', 'Hull Crawler', 'search-hull-crawler'),
  ('00000000-0000-4000-8000-000000005566', '00000000-0000-4000-8000-000000005551', 'Yard Cart', 'search-yard-cart'),
  ('00000000-0000-4000-8000-000000005567', '00000000-0000-4000-8000-000000005551', 'Secret Draft', null), ('00000000-0000-4000-8000-000000005568', '00000000-0000-4000-8000-000000005551', 'Waiting Welder', null);
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at) values
  ('00000000-0000-4000-8000-000000005561', 1, '{"format": 3, "name": "Shelf Scout", "summary": "Shelf Scout in one line.", "stage": "production", "openness": [], "problem": "People count stock by hand in a warehouse at night.", "how_it_solves": "An autonomous vehicle drives between the shelves and reads labels.", "terms": [{"kind": "industry", "code": "logistics", "name": "logistics"}, {"kind": "problem", "code": "site_inspection", "name": "site_inspection"}, {"kind": "robot_type", "code": "mobile_robot", "name": "mobile_robot"}], "capabilities": [{"topic": "autonomy", "name": "autonomy", "answer": "stated", "detail": "Runs alone."}, {"topic": "navigation", "name": "navigation", "answer": "stated", "detail": "Runs alone."}, {"topic": "sensors", "name": "sensors", "answer": "not_disclosed", "detail": null}, {"topic": "actuators", "name": "actuators", "answer": "not_disclosed", "detail": null}, {"topic": "ai", "name": "ai", "answer": "not_disclosed", "detail": null}, {"topic": "connectivity", "name": "connectivity", "answer": "not_disclosed", "detail": null}, {"topic": "environment", "name": "environment", "answer": "not_disclosed", "detail": null}, {"topic": "hardware", "name": "hardware", "answer": "not_disclosed", "detail": null}, {"topic": "software", "name": "software", "answer": "not_disclosed", "detail": null}, {"topic": "integration", "name": "integration", "answer": "not_disclosed", "detail": null}], "specifications": [{"measure": "payload", "name": "payload", "value": 20, "unit": "kg", "conditions": null, "basis": "measured"}, {"measure": "payload", "name": "payload", "value": 90, "unit": "kg", "conditions": null, "basis": "target"}], "sales_regions": ["worldwide"], "claims": [{"id": "00000000-0000-4000-8000-000000005581", "subject": "framework", "code": "iso_3691_4", "name": "ISO 3691 4", "answer": "declared", "documents": [{"id": "00000000-0000-4000-8000-000000005592"}]}]}', '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005562', 1, '{"format": 3, "name": "Field Eye", "summary": "Field Eye in one line.", "stage": "pilot", "openness": [], "problem": "Farmers see disease late. Shift, shift, shift and shift.", "how_it_solves": "A drone photographs the field every week.", "terms": [{"kind": "industry", "code": "agriculture", "name": "agriculture"}, {"kind": "problem", "code": "crop_monitoring", "name": "crop_monitoring"}, {"kind": "robot_type", "code": "aerial_robot", "name": "aerial_robot"}], "capabilities": [{"topic": "autonomy", "name": "autonomy", "answer": "stated", "detail": "Runs alone."}, {"topic": "navigation", "name": "navigation", "answer": "not_applicable", "detail": null}, {"topic": "sensors", "name": "sensors", "answer": "not_disclosed", "detail": null}, {"topic": "actuators", "name": "actuators", "answer": "not_disclosed", "detail": null}, {"topic": "ai", "name": "ai", "answer": "not_disclosed", "detail": null}, {"topic": "connectivity", "name": "connectivity", "answer": "not_disclosed", "detail": null}, {"topic": "environment", "name": "environment", "answer": "not_disclosed", "detail": null}, {"topic": "hardware", "name": "hardware", "answer": "not_disclosed", "detail": null}, {"topic": "software", "name": "software", "answer": "not_disclosed", "detail": null}, {"topic": "integration", "name": "integration", "answer": "not_disclosed", "detail": null}], "specifications": [{"measure": "payload", "name": "payload", "value": 2, "unit": "kg", "conditions": null, "basis": "measured"}], "sales_regions": ["european_union"], "claims": []}', '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005563', 1, '{"format": 3, "name": "Line Check", "summary": "Line Check in one line.", "stage": "commercially_available", "openness": [], "problem": "Faults are found too late on the line.", "how_it_solves": "AI compares each part with the drawing.", "terms": [{"kind": "industry", "code": "manufacturing", "name": "manufacturing"}, {"kind": "problem", "code": "quality_inspection", "name": "quality_inspection"}, {"kind": "robot_type", "code": "robot_arm", "name": "robot_arm"}], "capabilities": [{"topic": "autonomy", "name": "autonomy", "answer": "not_disclosed", "detail": null}, {"topic": "navigation", "name": "navigation", "answer": "not_disclosed", "detail": null}, {"topic": "sensors", "name": "sensors", "answer": "not_disclosed", "detail": null}, {"topic": "actuators", "name": "actuators", "answer": "not_disclosed", "detail": null}, {"topic": "ai", "name": "ai", "answer": "stated", "detail": "Runs alone."}, {"topic": "connectivity", "name": "connectivity", "answer": "not_disclosed", "detail": null}, {"topic": "environment", "name": "environment", "answer": "not_disclosed", "detail": null}, {"topic": "hardware", "name": "hardware", "answer": "not_disclosed", "detail": null}, {"topic": "software", "name": "software", "answer": "not_disclosed", "detail": null}, {"topic": "integration", "name": "integration", "answer": "not_disclosed", "detail": null}], "specifications": [{"measure": "payload", "name": "payload", "value": 5, "unit": "kg", "conditions": null, "basis": "measured"}], "sales_regions": [], "claims": [{"id": "00000000-0000-4000-8000-000000005582", "subject": "framework", "code": "iso_10218_1", "name": "ISO 10218 1", "answer": "declared", "documents": [{"id": "00000000-0000-4000-8000-000000005591"}]}, {"id": "00000000-0000-4000-8000-000000005583", "subject": "framework", "code": "iso_12100", "name": "ISO 12100", "answer": "not_applicable", "documents": []}, {"id": "00000000-0000-4000-8000-000000005585", "subject": "security", "code": "x", "name": "Signed updates", "answer": "declared", "control": "implemented", "documents": []}]}', '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005564', 1, '{"format": 3, "name": "Bench Arm", "summary": "Bench Arm in one line.", "stage": "commercially_available", "openness": [], "problem": "Every shift loses an hour to lifting.", "how_it_solves": "It lifts and fits parts.", "terms": [{"kind": "industry", "code": "manufacturing", "name": "manufacturing"}, {"kind": "problem", "code": "assembly", "name": "assembly"}, {"kind": "robot_type", "code": "robot_arm", "name": "robot_arm"}], "capabilities": [{"topic": "autonomy", "name": "autonomy", "answer": "not_disclosed", "detail": null}, {"topic": "navigation", "name": "navigation", "answer": "not_disclosed", "detail": null}, {"topic": "sensors", "name": "sensors", "answer": "not_disclosed", "detail": null}, {"topic": "actuators", "name": "actuators", "answer": "not_disclosed", "detail": null}, {"topic": "ai", "name": "ai", "answer": "not_disclosed", "detail": null}, {"topic": "connectivity", "name": "connectivity", "answer": "not_disclosed", "detail": null}, {"topic": "environment", "name": "environment", "answer": "not_disclosed", "detail": null}, {"topic": "hardware", "name": "hardware", "answer": "not_disclosed", "detail": null}, {"topic": "software", "name": "software", "answer": "not_disclosed", "detail": null}, {"topic": "integration", "name": "integration", "answer": "not_disclosed", "detail": null}], "specifications": [{"measure": "payload", "name": "payload", "value": 12, "unit": "kg", "conditions": null, "basis": "measured"}], "sales_regions": ["united_kingdom"], "claims": [{"id": "00000000-0000-4000-8000-000000005584", "subject": "framework", "code": "iso_10218_1", "name": "ISO 10218 1", "answer": "declared", "documents": []}, {"id": "00000000-0000-4000-8000-000000005586", "subject": "security", "code": "x", "name": "Encryption at rest", "answer": "declared", "control": "not_implemented", "documents": []}]}', '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005565', 1, '{"format": 3, "name": "Hull Crawler", "summary": "Hull Crawler in one line.", "stage": "production", "openness": [], "problem": "Divers clean hulls in the dark.", "how_it_solves": "It crawls along the hull.", "terms": [{"kind": "industry", "code": "marine_offshore", "name": "marine_offshore"}, {"kind": "problem", "code": "underwater_inspection", "name": "underwater_inspection"}, {"kind": "robot_type", "code": "underwater_robot", "name": "underwater_robot"}], "capabilities": [{"topic": "autonomy", "name": "autonomy", "answer": "not_disclosed", "detail": null}, {"topic": "navigation", "name": "navigation", "answer": "not_disclosed", "detail": null}, {"topic": "sensors", "name": "sensors", "answer": "not_disclosed", "detail": null}, {"topic": "actuators", "name": "actuators", "answer": "not_disclosed", "detail": null}, {"topic": "ai", "name": "ai", "answer": "not_disclosed", "detail": null}, {"topic": "connectivity", "name": "connectivity", "answer": "not_disclosed", "detail": null}, {"topic": "environment", "name": "environment", "answer": "not_disclosed", "detail": null}, {"topic": "hardware", "name": "hardware", "answer": "not_disclosed", "detail": null}, {"topic": "software", "name": "software", "answer": "not_disclosed", "detail": null}, {"topic": "integration", "name": "integration", "answer": "not_disclosed", "detail": null}], "specifications": [], "sales_regions": ["asia", "oceania"], "claims": []}', '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005566', 1, '{"format": 3, "name": "Yard Cart", "summary": "Yard Cart in one line.", "stage": "concept", "openness": [], "problem": "Parcels wait in the yard.", "how_it_solves": "A cart brings them to the door.", "limitations": "Not for use under water or for submarine work.", "current_process": "Submarine crews carry parcels.", "terms": [{"kind": "industry", "code": "transport", "name": "transport"}, {"kind": "problem", "code": "last_mile_delivery", "name": "last_mile_delivery"}, {"kind": "robot_type", "code": "mobile_robot", "name": "mobile_robot"}], "capabilities": [{"topic": "autonomy", "name": "autonomy", "answer": "not_disclosed", "detail": null}, {"topic": "navigation", "name": "navigation", "answer": "not_disclosed", "detail": null}, {"topic": "sensors", "name": "sensors", "answer": "not_disclosed", "detail": null}, {"topic": "actuators", "name": "actuators", "answer": "not_disclosed", "detail": null}, {"topic": "ai", "name": "ai", "answer": "not_disclosed", "detail": null}, {"topic": "connectivity", "name": "connectivity", "answer": "not_disclosed", "detail": null}, {"topic": "environment", "name": "environment", "answer": "not_disclosed", "detail": null}, {"topic": "hardware", "name": "hardware", "answer": "not_disclosed", "detail": null}, {"topic": "software", "name": "software", "answer": "not_disclosed", "detail": null}, {"topic": "integration", "name": "integration", "answer": "not_disclosed", "detail": null}], "specifications": [{"measure": "payload", "name": "payload", "value": 50, "unit": "kg", "conditions": null, "basis": "target"}], "sales_regions": ["worldwide"], "claims": []}', '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005568', 1, '{"format": 3, "name": "Waiting Welder", "summary": "Waiting Welder in one line.", "stage": "production", "openness": [], "problem": "Welding by hand.", "terms": [], "capabilities": [], "specifications": [], "claims": []}', '{"format": 2, "name": "Example Robotics", "country_code": "GB", "claims": []}', repeat('a', 64), '{}', 'submitted', 'submission-1', null);
update marketplace.solutions set problem = 'Zeppelin repairs.' where id = '00000000-0000-4000-8000-000000005564';
insert into marketplace.commercial_offers (solution_id, pricing_model, price_answer, price_min, price_max, currency, lead_time_answer, lead_weeks_min, lead_weeks_max) values
  ('00000000-0000-4000-8000-000000005561', 'purchase', 'stated', 9000, null, 'GBP', 'stated', 4, 12), ('00000000-0000-4000-8000-000000005563', 'purchase', 'stated', 9000, null, 'EUR', null, null, null),
  ('00000000-0000-4000-8000-000000005564', 'purchase', 'stated', 30000, 40000, 'GBP', 'stated', 2, null), ('00000000-0000-4000-8000-000000005565', 'lease_month', 'stated', 900, null, 'GBP', 'not_disclosed', null, null),
  ('00000000-0000-4000-8000-000000005562', null, 'on_request', null, null, null, null, null, null);
-- The last one counts.
insert into marketplace.commercial_offers (solution_id, pricing_model, price_answer, price_min, currency, lead_time_answer, lead_weeks_min) values
  ('00000000-0000-4000-8000-000000005564', 'purchase', 'stated', 20000, 'GBP', 'stated', 2);
insert into marketplace.production_declarations (solution_id, kind, answer, units, per, on_date) values
  ('00000000-0000-4000-8000-000000005561', 'current', 'stated', 10, 'week', null), ('00000000-0000-4000-8000-000000005563', 'current', 'stated', 12, 'year', null),
  ('00000000-0000-4000-8000-000000005564', 'current', 'not_disclosed', null, null, null), ('00000000-0000-4000-8000-000000005564', 'planned', 'stated', 9000, 'month', current_date + 30),
  ('00000000-0000-4000-8000-000000005565', 'demonstrated', 'stated', 9000, 'month', current_date - 30);

-- Who may search
reset role;
select pg_temp.act_as(null, 'aal1');
set local role anon;
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', null, 'a visitor cannot search');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005502', 'aal1');
set local role authenticated;
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', 'not_authorised: the marketplace is not open to you', 'nor a reader without a company, in the preview');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005501', 'aal1');
set local role authenticated;

-- The seven searches of the specification
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('Autonomous warehouse inspection', '{}', 1) -> 'results') with ordinality x(r, n)), 'Shelf Scout', 'warehouse inspection');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('Agricultural crop monitoring', '{}', 1) -> 'results') with ordinality x(r, n)), 'Field Eye', 'crop monitoring');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('Robotic quality inspection', '{}', 1) -> 'results') with ordinality x(r, n)), 'Line Check, Hull Crawler, Shelf Scout', 'quality inspection: both words first, then other inspection');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('Autonomous mobile robots', '{}', 1) -> 'results') with ordinality x(r, n)), 'Shelf Scout, Yard Cart', 'mobile robots, by a word of ours that the second one does not use');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('Robotic manipulation', '{}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Line Check', 'manipulation: both arms, and "robot" alone brings in nothing else');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('Underwater inspection', '{}', 1) -> 'results') with ordinality x(r, n)), 'Hull Crawler, Line Check, Shelf Scout', 'under water first');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('AI-powered industrial inspection', '{}', 1) -> 'results') with ordinality x(r, n)), 'Line Check', 'industrial inspection with AI');

-- What is searched, and the order
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('bench ARM', '{}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Line Check', 'a product is found by its name');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('submarine', '{}', 1) -> 'results') with ordinality x(r, n)), null, 'not by what it cannot do, or by how the work is done today');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('welding', '{}', 1) -> 'results') with ordinality x(r, n)), null, 'what is only waiting to be checked is not found');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('encryption', '{}', 1) -> 'results') with ordinality x(r, n)), null, 'not by a protection that the company says is not in place');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('signed updates', '{}', 1) -> 'results') with ordinality x(r, n)), 'Line Check', 'but by one that is');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('zeppelin', '{}', 1) -> 'results') with ordinality x(r, n)), null, 'nor what is only in a draft');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('shift', '{}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Field Eye', 'a word that is repeated counts once');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('the of and', '{}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Field Eye, Hull Crawler, Line Check, Shelf Scout, Yard Cart', 'without a word that means something, everything is listed by name');
select is(public.search_solutions('quality inspection', '{}', 1) #> '{results,1,matched}', '1'::jsonb, 'each result says how many words it has');
select is((public.search_solutions('quality inspection', '{}', 1) ->> 'words')::int, 2, 'and there is the number of words');
select ok(public.search_solutions(null, '{}', 1)::text !~ '00000000-0000-4000-8000', 'no ID of a solution, a company or a statement is handed out');
select is((select x ->> 'listings' from jsonb_array_elements(public.search_solutions(null, '{}', 1) -> 'terms') x where x ->> 'code' = 'manufacturing'), '2', 'an industry says how many listings name it');

-- Filters
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"industry": "manufacturing"}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Line Check', 'an industry');
select is((public.search_solutions(null, '{"industry": "manufacturing"}', 1) ->> 'unstated')::int, 0, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"problem": "assembly", "robot_type": "robot_arm"}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm', 'a problem and a type');
select is((public.search_solutions(null, '{"problem": "assembly", "robot_type": "robot_arm"}', 1) ->> 'unstated')::int, 0, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"problem": "manufacturing"}', 1) -> 'results') with ordinality x(r, n)), null, 'an industry is not a problem');
select is((public.search_solutions(null, '{"problem": "manufacturing"}', 1) ->> 'unstated')::int, 0, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"stages": ["concept", "pilot"]}', 1) -> 'results') with ordinality x(r, n)), 'Field Eye, Yard Cart', 'any of several stages');
select is((public.search_solutions(null, '{"stages": ["concept", "pilot"]}', 1) ->> 'unstated')::int, 0, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"topics": ["autonomy", "navigation"]}', 1) -> 'results') with ordinality x(r, n)), 'Shelf Scout', 'every topic described: not applicable is a no, not disclosed is not');
select is((public.search_solutions(null, '{"topics": ["autonomy", "navigation"]}', 1) ->> 'unstated')::int, 4, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"framework": "iso_10218_1"}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Line Check', 'a standard: saying nothing is not a no');
select is((public.search_solutions(null, '{"framework": "iso_10218_1"}', 1) ->> 'unstated')::int, 4, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"framework": "iso_12100"}', 1) -> 'results') with ordinality x(r, n)), null, 'a standard that does not apply is a no');
select is((public.search_solutions(null, '{"framework": "iso_12100"}', 1) ->> 'unstated')::int, 5, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"framework": "iso_10218_1", "evidence": "document_supplied"}', 1) -> 'results') with ordinality x(r, n)), 'Line Check', 'with a document');
select is((public.search_solutions(null, '{"framework": "iso_10218_1", "evidence": "document_supplied"}', 1) ->> 'unstated')::int, 4, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"framework": "iso_3691_4", "evidence": "supplier_declared"}', 1) -> 'results') with ordinality x(r, n)), 'Shelf Scout', 'the company still says so when its document has expired');
select is((public.search_solutions(null, '{"framework": "iso_3691_4", "evidence": "supplier_declared"}', 1) ->> 'unstated')::int, 5, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"framework": "iso_3691_4", "evidence": "document_supplied"}', 1) -> 'results') with ordinality x(r, n)), null, 'but an expired document does not count');
select is((public.search_solutions(null, '{"framework": "iso_3691_4", "evidence": "document_supplied"}', 1) ->> 'unstated')::int, 5, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"evidence": "document_verified"}', 1) -> 'results') with ordinality x(r, n)), null, 'a document that nobody has verified does not count as verified');
select is((public.search_solutions(null, '{"evidence": "document_verified"}', 1) ->> 'unstated')::int, 3, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"price_most": 25000, "currency": "GBP", "pricing_model": "purchase"}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Shelf Scout', 'a price today. Another currency, a lease and "on request" are not a no');
select is((public.search_solutions(null, '{"price_most": 25000, "currency": "GBP", "pricing_model": "purchase"}', 1) ->> 'unstated')::int, 4, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"price_most": 10000, "currency": "GBP", "pricing_model": "purchase"}', 1) -> 'results') with ordinality x(r, n)), 'Shelf Scout', 'a price that is too high is a no');
select is((public.search_solutions(null, '{"price_most": 10000, "currency": "GBP", "pricing_model": "purchase"}', 1) ->> 'unstated')::int, 4, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"region": "united_kingdom"}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Shelf Scout, Yard Cart', 'a region, or worldwide');
select is((public.search_solutions(null, '{"region": "united_kingdom"}', 1) ->> 'unstated')::int, 1, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"weeks_most": 10}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm', 'delivery: the longest time counts');
select is((public.search_solutions(null, '{"weeks_most": 10}', 1) ->> 'unstated')::int, 4, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"output_least": 40}', 1) -> 'results') with ordinality x(r, n)), 'Shelf Scout', 'output: ten a week is more than forty a month; a plan and a record do not count');
select is((public.search_solutions(null, '{"output_least": 40}', 1) ->> 'unstated')::int, 4, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"measure": "payload", "measure_least": 10}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Shelf Scout', 'a measured value, never a target');
select is((public.search_solutions(null, '{"measure": "payload", "measure_least": 10}', 1) ->> 'unstated')::int, 2, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"measure": "payload", "measure_most": 10}', 1) -> 'results') with ordinality x(r, n)), 'Field Eye, Line Check', 'or at most');
select is((public.search_solutions(null, '{"measure": "payload", "measure_most": 10}', 1) ->> 'unstated')::int, 2, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"measure": "payload", "measure_least": 10, "measure_most": 15}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm', 'or between two');
select is((public.search_solutions(null, '{"measure": "payload", "measure_least": 10, "measure_most": 15}', 1) ->> 'unstated')::int, 2, '  and how many do not say');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"measure": "payload", "measure_least": 10, "unstated": true}', 1) -> 'results') with ordinality x(r, n)), 'Bench Arm, Hull Crawler, Shelf Scout, Yard Cart', 'those that do not say are shown when asked for');
select is(public.search_solutions(null, '{"measure": "payload", "measure_least": 10, "unstated": true}', 1) #> '{results,1,unstated}', 'true'::jsonb, 'and marked');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('inspection', '{"region": "north_america"}', 1) -> 'results') with ordinality x(r, n)), 'Shelf Scout', 'words and filters together');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.production_declarations (solution_id, kind, answer, units, per) values ('00000000-0000-4000-8000-000000005562', 'current', 'stated', 100000000, 'week');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005501', 'aal1');
set local role authenticated;
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions(null, '{"output_least": 40}', 1) -> 'results') with ordinality x(r, n)), 'Field Eye, Shelf Scout', 'the largest number a company can enter breaks nothing');
select is((public.search_solutions(null, '{"output_least": 40}', 1) ->> 'unstated')::int, 3, '  and how many do not say');

-- Broken searches
select is((public.search_solutions('w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24', '{}', 1) ->> 'words')::int, 20, 'twenty words are used');
select is((public.search_solutions('w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24', '{}', 1) ->> 'words_left_out')::int, 5, 'and it says how many are not');
select throws_ok($$select public.search_solutions(null, '{"colour": "red"}', 1)$$, '22023', 'invalid_search: unknown filter', 'an unknown filter is refused');
select throws_ok($$select public.search_solutions(null, '{"price_most": 5}', 1)$$, '22023', 'invalid_search: a filter is incomplete', 'a price needs a currency and a way of selling');
select throws_ok($$select public.search_solutions(null, '{"measure": "payload"}', 1)$$, '22023', 'invalid_search: a filter is incomplete', 'a measure needs a number');
select throws_ok($$select public.search_solutions(null, '{"evidence": "certified"}', 1)$$, '22023', 'invalid_search: a filter is incomplete', 'a label is one of ours');
select throws_ok($$select public.search_solutions(null, '{"weeks_most": "soon"}', 1)$$, '22023', 'invalid_search: weeks_most is not a number', 'a number is a number');
select throws_ok($$select public.search_solutions(null, '[]', 1)$$, '22023', null, 'filters are an object');
select throws_ok($$select public.search_solutions('xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', '{}', 1)$$, '22023', null, 'a search is short');
select throws_ok($$select public.search_solutions(null, '{}', 0)$$, '22023', null, 'pages start at one');
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('''; drop table x; --', '{}', 1) -> 'results') with ordinality x(r, n)), null, 'signs are only signs');

-- Pages, and what is gone
select is(jsonb_array_length(public.search_solutions(null, '{}', 2) -> 'results'), 0, 'the second page is empty');
select is((public.search_solutions(null, '{}', 2) ->> 'total')::int, 6, 'and still says how many there are');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.solution_versions set state = 'withdrawn', ended_at = now() where solution_id = '00000000-0000-4000-8000-000000005561';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005501', 'aal1');
set local role authenticated;
select is((select string_agg(r ->> 'name', ', ' order by n) from jsonb_array_elements(public.search_solutions('warehouse', '{}', 1) -> 'results') with ordinality x(r, n)), null, 'a withdrawn listing is not found');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.companies set status = 'suspended' where id = '00000000-0000-4000-8000-000000005551';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005501', 'aal1');
set local role authenticated;
select is((public.search_solutions(null, '{}', 1) ->> 'total')::int, 0, 'nor those of a suspended company');
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005501', 'aal1');
set local role authenticated;
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', null, 'nobody searches while the marketplace is off');
reset role;

select * from finish();
rollback;
