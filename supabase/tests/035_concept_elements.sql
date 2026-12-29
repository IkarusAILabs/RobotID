-- STU-09, first slice: every element of a concept has a tier, and what is not fiction has a source.
-- Staff:  E ...3501 editor   L ...3502 senior_editor + creation_approval   U ...3503 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(28);

create or replace function pg_temp.mk_user(p_id uuid)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, raw_user_meta_data)
  values (p_id, replace(p_id::text, '-', '') || '@example.test',
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

create or replace function pg_temp.mk_staff(p_id uuid, p_role text)
returns void
language plpgsql
as $$
begin
  perform pg_temp.mk_user(p_id);
  insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
  values (p_id, p_role::editorial.staff_role, '{}', p_id);
end;
$$;

create or replace function pg_temp.act_as(p_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', 'aal2')::text end,
    true);
end;
$$;

create or replace function pg_temp.save(p_over jsonb default '{}', p_element text default null)
returns text language sql as $$
  select public.studio_save_concept_element(current_setting('t.concept')::uuid,
    jsonb_build_object('type', 'component', 'body', 'A made-up lamp.', 'tier_code', 'fictional') || p_over,
    p_element::uuid)::text;
$$;
create or replace function pg_temp.sourced(p_tier text, p_quote text default 'The lamp lit a path of 4 metres.')
returns jsonb language sql as $$
  select jsonb_build_object('tier_code', p_tier, 'snapshot_id', current_setting('t.snapshot'), 'quote', p_quote);
$$;
create or replace function pg_temp.gaps()
returns text language sql as $$
  select string_agg(g ->> 'code', ',' order by n)
    from jsonb_array_elements(public.studio_concept(current_setting('t.concept')::uuid) -> 'gaps') with ordinality as t(g, n);
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003501', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003502', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003503');
update editorial.staff_roles set capabilities = '{creation_approval}'
 where user_id = '00000000-0000-4000-8000-000000003502';

select pg_temp.act_as('00000000-0000-4000-8000-000000003501');
select set_config('t.concept', public.studio_propose_concept(jsonb_build_object(
  'code_name', 'Test Lamp', 'hazard', 'standard', 'premise', 'FICTIONAL. A small robot that lights the way.',
  'rationale', 'It shows how elements are labelled.'))::text, true);
select set_config('t.snapshot', public.studio_add_source_snapshot(
  'https://example.test/lamp-study', 'Test Lab', 'Lamp study', 'T1', date '2026-01-01',
  'Lamp study. The lamp lit a path of 4 metres. A larger one is planned.', 'full')::text, true);
select set_config('t.snippet', public.studio_add_source_snapshot(
  'https://example.test/lamp-news', 'Test News', 'Lamp news', 'T3', date '2026-01-01',
  'Lamp news. The lamp works in the rain.', 'snippet_only')::text, true);

-- 1-5: access, and the tiers
select ok(not has_function_privilege('anon', 'public.studio_concept(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_save_concept_element(uuid, jsonb, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_delete_concept_element(uuid)', 'execute'),
  'anon reaches none of the functions');
select ok(not has_table_privilege('authenticated', 'content.concept_elements', 'insert')
          and not has_table_privilege('authenticated', 'content.concept_elements', 'update')
          and not has_table_privilege('authenticated', 'content.concept_element_extrapolations', 'insert'),
  'elements are written only through the functions');
select is((select string_agg(short_code, ',' order by display_order) from content.classification_tiers),
  'RTF,RDC,ED,HE,FIC', 'there are five tiers');
select throws_like($$select pg_temp.save()$$, 'concept_not_draft%', 'a proposal has no elements yet');

select pg_temp.act_as('00000000-0000-4000-8000-000000003502');
select public.studio_decide_concept('accept', 'standard', current_setting('t.concept')::uuid, 'A reason that is long enough.',
  (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
    where c ->> 'id' = current_setting('t.concept')));
select pg_temp.act_as('00000000-0000-4000-8000-000000003503');
select throws_ok($$select pg_temp.save()$$, '42501', null, 'a learner cannot add an element');

-- 6-10: fiction
select pg_temp.act_as('00000000-0000-4000-8000-000000003501');
select set_config('t.fic', pg_temp.save(), true);
select is((select tier_code || '|' || coalesce(trl_band::text, '-') || '|' || coalesce(derived_maturity_label_code, '-')
             from content.concept_elements where id = current_setting('t.fic')::uuid),
  'fictional|-|-', 'a fictional element has no readiness and no maturity');
select is(pg_temp.gaps(), 'too_few_elements', 'it needs no source, but a concept needs six elements');
select throws_like($$select pg_temp.save('{"tier_code": ""}')$$, 'invalid_tier%', 'an element without a tier is refused');
select throws_like($$select pg_temp.save('{"type": "weapon"}')$$, 'invalid_element%', 'and one of an unknown kind');
select throws_like($$select pg_temp.save(pg_temp.sourced('fictional'))$$, 'fictional_no_source%',
  'a source would make fiction look real');

-- 11-18: sources and readiness
select throws_like($$select pg_temp.save(pg_temp.sourced('real_technology_foundation', 'The lamp lit 9 metres.'))$$,
  'quote_not_found%', 'the quote is word for word in the source');
select throws_like($$select pg_temp.save(pg_temp.sourced('real_technology_foundation') - 'quote')$$,
  'source_and_quote%', 'a source without a quote is refused');
select throws_like($$select pg_temp.save(pg_temp.sourced('research_demonstrated'))$$, 'invalid_tier%',
  'a research-demonstrated element says how ready it is');
select set_config('t.rdc', pg_temp.save(pg_temp.sourced('research_demonstrated') || '{"trl_band": "trl_3_4"}'), true);
select is((select quote_verified::text || '|' || derived_maturity_label_code from content.concept_elements
            where id = current_setting('t.rdc')::uuid), 'true|emerging', 'its quote is verified by the database');
select set_config('t.ed', pg_temp.save('{"tier_code": "emerging_development", "target": true}'), true);
select is(pg_temp.gaps(), 'too_few_elements,source_missing', 'an element may wait for its source, and is listed');
select pg_temp.save(jsonb_build_object('tier_code', 'emerging_development', 'snapshot_id', current_setting('t.snippet'),
  'quote', 'The lamp works in the rain.'), current_setting('t.ed'));
select is(pg_temp.gaps(), 'too_few_elements,source_not_read_in_full', 'a search summary is not enough');
select throws_like($$select pg_temp.save('{"target": true}')$$, 'invalid_target%',
  'only an emerging development can be a stated target');
select throws_ok($$update content.concept_elements set tier_code = 'real_technology_foundation'
  where id = current_setting('t.fic')::uuid$$, '23514', null, 'the readiness must fit the tier, even in a direct change');

-- 19-24: hypothetical elements
select set_config('t.he', pg_temp.save(pg_temp.sourced('hypothetical_extrapolation', 'A larger one is planned.')), true);
select is(pg_temp.gaps(), 'too_few_elements,source_not_read_in_full,basis_missing',
  'a hypothetical element says what it is projected from');
select throws_like($$select pg_temp.save(pg_temp.sourced('hypothetical_extrapolation')
  || jsonb_build_object('basis', jsonb_build_array(current_setting('t.fic'))), current_setting('t.he'))$$,
  'invalid_basis%', 'it is never projected from fiction');
select pg_temp.save(pg_temp.sourced('hypothetical_extrapolation', 'A larger one is planned.')
  || jsonb_build_object('basis', jsonb_build_array(current_setting('t.rdc'))), current_setting('t.he'));
select is(pg_temp.gaps(), 'too_few_elements,source_not_read_in_full', 'but from research');
select throws_like($$select pg_temp.save('{}', current_setting('t.rdc'))$$, 'element_in_use%',
  'what it is projected from cannot become fiction');
select throws_like($$select public.studio_delete_concept_element(current_setting('t.rdc')::uuid)$$, 'element_in_use%',
  'nor be deleted');
select throws_like($$select pg_temp.save(jsonb_build_object('basis', jsonb_build_array(current_setting('t.rdc'))))$$,
  'invalid_basis%', 'other tiers are not projected from anything');

-- 25-28: removing, and the whole list
select public.studio_delete_concept_element(current_setting('t.he')::uuid);
select lives_ok($$select public.studio_delete_concept_element(current_setting('t.rdc')::uuid)$$,
  'without the hypothetical element it can go');
select throws_like($$select public.studio_delete_concept_element(current_setting('t.he')::uuid)$$, 'element_not_found%',
  'an element is deleted once');
select is(jsonb_array_length(public.studio_concept(current_setting('t.concept')::uuid) -> 'elements'), 2,
  'two elements are left');
select is(public.studio_concept('00000000-0000-4000-8000-00000000ffff'), null, 'an unknown concept returns nothing');

select * from finish();
rollback;
