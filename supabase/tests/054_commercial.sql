-- Commercial terms and openness (ADR-026): who may change the numbers and who the words, that every number
-- has a date and a history, that what was reached and what is planned stay apart, what "open" needs, and
-- that a published page shows today's numbers but only the words that were checked.
-- Company A ...5451: owner ...5401, admin ...5402, contributor ...5403. Company B ...5452: owner ...5404.
-- Moderator ...5405
begin;
create extension if not exists pgtap with schema extensions;

select plan(96);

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
select pg_temp.sign_up('00000000-0000-4000-8000-000000005401', 'owner@commerce.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005402', 'admin@commerce.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005403', 'contrib@commerce.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005404', 'rival@commerce.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005405', 'moderator@commerce.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000005405', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005405');
insert into marketplace.companies (id, name, legal_name, summary, country_code) values
  ('00000000-0000-4000-8000-000000005451', 'Arms Ltd', 'Arms Limited', 'Arms for workshops.', 'GB'), ('00000000-0000-4000-8000-000000005452', 'Company B', null, null, 'GB');
insert into marketplace.company_members (company_id, user_id, role) values
  ('00000000-0000-4000-8000-000000005451', '00000000-0000-4000-8000-000000005401', 'owner'), ('00000000-0000-4000-8000-000000005451', '00000000-0000-4000-8000-000000005402', 'admin'), ('00000000-0000-4000-8000-000000005451', '00000000-0000-4000-8000-000000005403', 'contributor'), ('00000000-0000-4000-8000-000000005452', '00000000-0000-4000-8000-000000005404', 'owner');
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000005461', '00000000-0000-4000-8000-000000005451', 'Bench Arm', 'commerce-bench-arm'), ('00000000-0000-4000-8000-000000005462', '00000000-0000-4000-8000-000000005452', 'Cart', null);
create temp table t (k text primary key, v uuid) on commit drop;
grant select, insert on t to anon, authenticated;

-- Who may change the numbers
select pg_temp.act_as('00000000-0000-4000-8000-000000005403', 'aal1');
set local role authenticated;
select is((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}'), 'null'::jsonb, 'nothing is provided at first');
select is(jsonb_array_length(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,production}'), 0, 'neither is output');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, '42501', 'not_authorised: you cannot do this for that company', 'a contributor cannot set a price');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, '{}'::jsonb)$$, '42501', 'not_authorised: you cannot do this for that company', 'or output');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005404', 'aal1');
set local role authenticated;
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, '42501', 'not_authorised: you cannot do this for that company', 'nor can another company');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, '{}'::jsonb)$$, '42501', 'not_authorised: you cannot do this for that company', 'in either case');
select throws_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', 1, '{}', '{}')$$, '42501', 'not_authorised: you cannot do this for that company', 'it cannot change the terms');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', 1, '{}')$$, '42501', 'not_authorised: you cannot do this for that company', 'or what is open');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005405', 'aal2');
set local role authenticated;
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, '42501', 'not_authorised: you cannot do this for that company', 'nor can a moderator');
reset role;
select pg_temp.act_as(null, 'aal1');
set local role anon;
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, '42501', null, 'nor a visitor');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005401', 'aal1');
set local role authenticated;
select throws_ok($$select * from marketplace.commercial_offers$$, '42501', null, 'nobody reads the table itself');
reset role;
select set_config('request.jwt.claims', '', true);
select ok(not has_any_column_privilege('authenticated', 'marketplace.commercial_offers', 'select, insert, update, references') and not has_any_column_privilege('anon', 'marketplace.commercial_offers', 'select, insert, update, references'), 'commercial_offers: no direct rights');
select ok(not has_any_column_privilege('authenticated', 'marketplace.production_declarations', 'select, insert, update, references') and not has_any_column_privilege('anon', 'marketplace.production_declarations', 'select, insert, update, references'), 'production_declarations: no direct rights');
select ok(not has_any_column_privilege('authenticated', 'marketplace.solution_openness', 'select, insert, update, references') and not has_any_column_privilege('anon', 'marketplace.solution_openness', 'select, insert, update, references'), 'solution_openness: no direct rights');

-- Price, smallest order and delivery time
select pg_temp.act_as('00000000-0000-4000-8000-000000005402', 'aal1');
set local role authenticated;
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"price_answer": "stated", "price_min": "100", "currency": "GBP"}')$$, '22023', 'price_incomplete: a price needs a currency and how it is sold', 'a price says what it is for');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "100"}')$$, '22023', 'price_incomplete: a price needs a currency and how it is sold', 'and in which currency');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "about 100", "currency": "GBP"}')$$, '22023', 'invalid_price: enter an amount, such as 12500', '"about 100" is not a price');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "-5", "currency": "GBP"}')$$, '22023', 'invalid_price: enter an amount, such as 12500', '"-5" is not a price');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "1e5", "currency": "GBP"}')$$, '22023', 'invalid_price: enter an amount, such as 12500', '"1e5" is not a price');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "1.234", "currency": "GBP"}')$$, '22023', 'invalid_price: enter an amount, such as 12500', '"1.234" is not a price');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "0", "currency": "GBP"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'free is not a price');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "10", "price_max": "9", "currency": "GBP"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'the upper price is the higher one');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "10", "currency": "XXX"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'the currency is on the list');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"price_answer": "cheap"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'so is the answer');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "gift"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'and how it is sold');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"min_order_answer": "stated"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'a smallest order needs a number');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"min_order_answer": "stated", "min_order": "0"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'of at least one');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"lead_time_answer": "stated"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'a delivery time needs weeks');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "4"}')$$, '22023', 'invalid_offer: an answer is not on the list, or a number is missing or out of range', 'in the right order');
select lives_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, 'an admin sets them');
select is((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'price_min', '12000.50', 'the price is exact');
select is((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'lead_weeks_max', '10', 'the delivery time is there');
select ok(((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'at')::timestamptz = now() and not ((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'old')::boolean, 'with the day it was given');
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"price_answer": "on_request"}')$$, 'P0001', 'stale: somebody else has changed this since you opened it', 'nobody overwrites a price they have not seen');
select lives_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', ((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'id')::bigint, '{"pricing_model": "purchase", "price_answer": "on_request", "price_min": "5", "currency": "GBP"}')$$, '"on request" is an answer');
select is((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'price_min', null, 'and has no number');
select is((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'min_order_answer', null, 'what is left out is not provided');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select count(*) from marketplace.commercial_offers where solution_id = '00000000-0000-4000-8000-000000005461'), 2::bigint, 'the earlier price is kept');
select throws_ok($$update marketplace.commercial_offers set created_at = created_at - interval '1 day'$$, 'P0001', 'locked_row: commercial_offers cannot be changed', 'and cannot be changed by anyone, nor its date');
select is((select count(*) from marketplace.audit_events where solution_id = '00000000-0000-4000-8000-000000005461' and event = 'offer_changed' and actor_id = '00000000-0000-4000-8000-000000005402'), 2::bigint, 'the log says who changed it');
select is((select revision from marketplace.solutions where id = '00000000-0000-4000-8000-000000005461'), 1, 'the draft is untouched');

-- Output: now, reached and planned
select pg_temp.act_as('00000000-0000-4000-8000-000000005402', 'aal1');
set local role authenticated;
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', null, 'demonstrated', jsonb_build_object('answer', 'stated', 'units', '50', 'per', 'month', 'on_date', to_char(current_date + 1, 'YYYY-MM-DD')), 'planned', null))$$, '22023', 'production_date: what was reached is today or earlier, and a plan is later', 'nothing was reached tomorrow');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', null, 'demonstrated', null, 'planned', jsonb_build_object('answer', 'stated', 'units', '50', 'per', 'month', 'on_date', to_char(current_date + 0, 'YYYY-MM-DD'))))$$, '22023', 'production_date: what was reached is today or earlier, and a plan is later', 'today is not a plan');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', null, 'demonstrated', jsonb_build_object('answer', 'stated', 'units', '50', 'per', 'month'), 'planned', null))$$, '22023', 'production_date: what was reached is today or earlier, and a plan is later', 'what was reached has a date');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', null, 'demonstrated', jsonb_build_object('answer', 'stated', 'units', '50', 'per', 'month', 'on_date', '2026-02-30'), 'planned', null))$$, '22023', 'invalid_production_date: enter a date', 'that exists');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', jsonb_build_object('answer', 'stated', 'units', '0', 'per', 'month'), 'demonstrated', null, 'planned', null))$$, '22023', 'invalid_production: a number or its period is missing or out of range', 'none is not an output');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', jsonb_build_object('answer', 'stated', 'units', '5', 'per', 'day'), 'demonstrated', null, 'planned', null))$$, '22023', 'invalid_production: a number or its period is missing or out of range', 'the period is on the list');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', '{"answer": "lots"}'::jsonb, 'demonstrated', null, 'planned', null))$$, '22023', 'invalid_production: an answer is not on the list', 'so is the answer');
select lives_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', jsonb_build_object('answer', 'stated', 'units', '20', 'per', 'month'), 'demonstrated', jsonb_build_object('answer', 'stated', 'units', '50', 'per', 'month', 'on_date', to_char(current_date + -30, 'YYYY-MM-DD')), 'planned', jsonb_build_object('answer', 'stated', 'units', '200', 'per', 'month', 'on_date', to_char(current_date + 90, 'YYYY-MM-DD'))))$$, 'an admin states all three');
select is((select string_agg((p ->> 'kind') || ':' || (p ->> 'units'), ',' order by p ->> 'kind') from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,production}') p), 'current:20,demonstrated:50,planned:200', 'and they stay apart');
reset role;
select set_config('request.jwt.claims', '', true);
select throws_ok($$update marketplace.production_declarations set units = 9000 where answer = 'stated'$$, 'P0001', 'locked_row: production_declarations cannot be changed', 'and no number is changed afterwards');
select pg_temp.act_as('00000000-0000-4000-8000-000000005402', 'aal1');
set local role authenticated;
select is((select p ->> 'on_date' from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,production}') p where p ->> 'kind' = 'current'), null, 'what is possible now has no other date');
select throws_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', null, jsonb_build_object('current', null, 'demonstrated', null, 'planned', null))$$, 'P0001', 'stale: somebody else has changed this since you opened it', 'nobody overwrites output they have not seen');
select lives_ok($$select public.set_production('00000000-0000-4000-8000-000000005461', (select max((p ->> 'id')::bigint) from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,production}') p), jsonb_build_object('current', '{"answer": "not_disclosed"}'::jsonb, 'demonstrated', null, 'planned', jsonb_build_object('answer', 'stated', 'units', '200', 'per', 'month', 'on_date', to_char(current_date + 90, 'YYYY-MM-DD'))))$$, 'an answer can be "not disclosed"');
select is((select p ->> 'units' from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,production}') p where p ->> 'kind' = 'current'), null, 'without a number');
select is((select p ->> 'answer' from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,production}') p where p ->> 'kind' = 'demonstrated'), null, 'one left out is not provided from then on');

-- The words: part of the draft
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005403', 'aal1');
set local role authenticated;
select lives_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"warranty": " Two years. ", "manufacturing_country": "GB", "sales_url": "https://arms.example/buy"}', '{european_union,united_kingdom,european_union}')$$, 'a contributor writes the terms');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005461') #>> '{document,warranty}', 'Two years.', 'they are in the draft');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{document,sales_regions}', '["european_union", "united_kingdom"]'::jsonb, 'with each region once');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{document,support}', 'null'::jsonb, 'what is missing stays missing');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005461') #>> '{document,format}', '3', 'in a new format');
select throws_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', 1, '{}', '{}')$$, 'P0001', null, 'an old form does not overwrite it');
select throws_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{}', '{worldwide,asia}')$$, '22023', 'invalid_sales_regions: choose from the list, and worldwide only alone', 'worldwide and a region contradict each other');
select throws_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{}', '{moon}')$$, '22023', 'invalid_sales_regions: choose from the list, and worldwide only alone', 'a region is on the list');
select throws_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"sales_url": "http://arms.example"}', '{}')$$, '22023', null, 'addresses start with https');
select throws_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"manufacturing_country": "Britain"}', '{}')$$, '22023', 'invalid_country_code: choose a country', 'a country is on a list');
select ok(not (public.solution_workspace('00000000-0000-4000-8000-000000005461') -> 'gaps') ?| array['warranty', 'support', 'price', 'openness'], 'none of it is required');

-- Openness
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"software": {"openness": "open", "licence": "MIT"}}')$$, '22023', 'open_incomplete: name the licence and where the source is published', 'open means that the source can be found');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"software": {"openness": "open", "repository_url": "https://code.example/arm"}}')$$, '22023', 'open_incomplete: name the licence and where the source is published', 'and under which licence');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"software": {"openness": "partly"}}')$$, '22023', 'openness_detail: say which part is open, or why it does not apply', 'partly says which part');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"firmware": {"openness": "not_applicable"}}')$$, '22023', 'openness_detail: say which part is open, or why it does not apply', 'not applicable says why');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"software": {"openness": "secure"}}')$$, '22023', 'invalid_openness: an answer is not on the list, or something is missing', 'an answer is on the list');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"cloud": {"openness": "closed"}}')$$, '22023', 'invalid_openness: an answer is not on the list, or something is missing', 'so is the part');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"software": {"openness": "open", "licence": "MIT", "repository_url": "https://code.example/arm", "last_release_on": "2099-01-01"}}')$$, '22023', 'invalid_release_date: a release is in the past', 'a release has happened');
select lives_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"software": {"openness": "open", "licence": "Apache-2.0", "repository_url": "https://code.example/arm", "upkeep": "active", "last_release": "v2.1", "last_release_on": "2026-11-02"}, "hardware": {"openness": "closed", "licence": "MIT"}, "firmware": {"openness": "not_disclosed", "detail": "ignored"}}')$$, 'a contributor states all three');
select is((select string_agg((p ->> 'part') || ':' || (p ->> 'openness') || ':' || coalesce(p ->> 'licence', '-'), ',' order by p ->> 'part') from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{document,openness}') p), 'firmware:not_disclosed:-,hardware:closed:-,software:open:Apache-2.0', 'a closed part has no licence to show');
select ok(public.solution_workspace('00000000-0000-4000-8000-000000005461') #>> '{document,openness}' !~ 'ignored', 'and nothing is said about one that is not disclosed');

-- A published page: today's numbers, and the words that were checked
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.solutions set summary = 'Sorts parts.', stage = 'pilot' where id = '00000000-0000-4000-8000-000000005461';
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at)
  values ('00000000-0000-4000-8000-000000005461', 1, marketplace.solution_document('00000000-0000-4000-8000-000000005461'), marketplace.company_document('00000000-0000-4000-8000-000000005451'), repeat('a', 64), '{}', 'published', 'submission-1', now());
select pg_temp.act_as('00000000-0000-4000-8000-000000005404', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('commerce-bench-arm') #>> '{solution,warranty}', 'Two years.', 'readers see the terms');
select is(public.marketplace_listing('commerce-bench-arm') #>> '{commercial,offer,price_answer}', 'on_request', 'and the price as it is now');
select is(public.marketplace_listing('commerce-bench-arm') #> '{commercial,offer,at}', to_jsonb(now()), 'with its date');
select ok(public.marketplace_listing('commerce-bench-arm')::text !~ 'commerce.test|00000000540', 'but not who gave it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005402', 'aal1');
set local role authenticated;
select lives_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', ((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'id')::bigint, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, 'an admin changes the price of a published listing');
select lives_ok($$select public.update_solution_terms('00000000-0000-4000-8000-000000005461', (public.solution_workspace('00000000-0000-4000-8000-000000005461') ->> 'revision')::int, '{"warranty": "None."}', '{}')$$, 'and the terms in the draft');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005404', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('commerce-bench-arm') #>> '{commercial,offer,price_min}', '12000.50', 'the new price is there at once');
select is(public.marketplace_listing('commerce-bench-arm') #>> '{solution,warranty}', 'Two years.', 'the new terms are not');
select is(public.marketplace_listing('commerce-bench-arm') ->> 'version', '1', 'the version is the same');
reset role;
select set_config('request.jwt.claims', '', true);
insert into t select 'v1', id from marketplace.solution_versions where solution_id = '00000000-0000-4000-8000-000000005461';
select pg_temp.act_as('00000000-0000-4000-8000-000000005405', 'aal2');
set local role authenticated;
select is(public.studio_listing((select v from t where k = 'v1')) #>> '{commercial,offer,currency}', 'GBP', 'a moderator sees the numbers too');

-- Time
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.commercial_offers (solution_id, price_answer, created_at) values ('00000000-0000-4000-8000-000000005461', 'not_disclosed', now() - interval '13 months');
insert into marketplace.production_declarations (solution_id, kind, answer, units, per, on_date, created_at)
  values ('00000000-0000-4000-8000-000000005461', 'planned', 'stated', 200, 'month', current_date - 1, now() - interval '2 months');
select pg_temp.act_as('00000000-0000-4000-8000-000000005404', 'aal1');
set local role authenticated;
select ok((public.marketplace_listing('commerce-bench-arm') #>> '{commercial,offer,old}')::boolean, 'numbers older than a year say so');
select ok((select p ->> 'passed' from jsonb_array_elements(public.marketplace_listing('commerce-bench-arm') #> '{commercial,production}') p where p ->> 'kind' = 'planned')::boolean and not (select p ->> 'old' from jsonb_array_elements(public.marketplace_listing('commerce-bench-arm') #> '{commercial,production}') p where p ->> 'kind' = 'planned')::boolean, 'and a plan whose date is over does too');
select ok(not (select p ->> 'passed' from jsonb_array_elements(public.marketplace_listing('commerce-bench-arm') #> '{commercial,production}') p where p ->> 'kind' = 'current')::boolean, 'only a plan can be over');

-- Limits, withdrawal and deletion
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.commercial_offers (solution_id) select '00000000-0000-4000-8000-000000005461' from generate_series(1, 20);
select pg_temp.act_as('00000000-0000-4000-8000-000000005402', 'aal1');
set local role authenticated;
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', ((public.solution_workspace('00000000-0000-4000-8000-000000005461') #> '{commercial,offer}') ->> 'id')::bigint, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, '53400', 'too_many_changes: twenty a day', 'twenty changes a day are enough');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.solution_versions set state = 'withdrawn', ended_at = now() where id = (select v from t where k = 'v1');
select pg_temp.act_as('00000000-0000-4000-8000-000000005404', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('commerce-bench-arm'), '{"state": "withdrawn"}'::jsonb, 'a withdrawn listing shows no numbers');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at)
  values ('00000000-0000-4000-8000-000000005461', 2, (marketplace.solution_document('00000000-0000-4000-8000-000000005461') - array['price_covers', 'customisation', 'warranty', 'maintenance', 'spare_parts', 'support', 'manufacturing_country', 'manufacturing_place', 'sales_regions', 'sales_notes', 'sales_url', 'openness']) || '{"format": 2}', marketplace.company_document('00000000-0000-4000-8000-000000005451'), repeat('b', 64), '{}', 'published', 'submission-1', now());
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement)
  values ('00000000-0000-4000-8000-000000005461', 3, marketplace.solution_document('00000000-0000-4000-8000-000000005461'), marketplace.company_document('00000000-0000-4000-8000-000000005451'), repeat('c', 64), '{}', 'submitted', 'submission-1');
insert into t select 'v3', id from marketplace.solution_versions where solution_id = '00000000-0000-4000-8000-000000005461' and version_no = 3;
select pg_temp.act_as('00000000-0000-4000-8000-000000005405', 'aal2');
set local role authenticated;
select is(public.studio_listing((select v from t where k = 'v3')) -> 'changed', '["openness", "warranty"]'::jsonb, 'next to a copy from before we asked, only what was answered counts as changed');
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000005402', 'aal1');
set local role authenticated;
select throws_ok($$select public.set_commercial_offer('00000000-0000-4000-8000-000000005461', null, '{"pricing_model": "purchase", "price_answer": "stated", "price_min": "12000.50", "price_max": "18000", "currency": "GBP", "min_order_answer": "stated", "min_order": "2", "lead_time_answer": "stated", "lead_weeks_min": "6", "lead_weeks_max": "10"}')$$, '42501', null, 'nothing can be changed while the marketplace is off');
select throws_ok($$select public.update_solution_openness('00000000-0000-4000-8000-000000005461', 1, '{}')$$, '42501', null, 'in any form');
reset role;
select set_config('request.jwt.claims', '', true);
delete from marketplace.solutions where id = '00000000-0000-4000-8000-000000005461';
select is((select count(*) from marketplace.commercial_offers where solution_id = '00000000-0000-4000-8000-000000005461') + (select count(*) from marketplace.production_declarations where solution_id = '00000000-0000-4000-8000-000000005461') + (select count(*) from marketplace.solution_openness where solution_id = '00000000-0000-4000-8000-000000005461'), 0::bigint, 'everything goes with the solution');

select * from finish();
rollback;
