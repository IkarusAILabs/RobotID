-- STU-09, second slice: a concept's three perspectives and its safeguards.
-- Staff:  E ...3601 editor   L ...3602 senior_editor + creation_approval   U ...3603 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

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

create or replace function pg_temp.write(p_perspective text, p_fields jsonb)
returns void language sql as $$
  select public.studio_save_concept_perspective(current_setting('t.concept')::uuid, p_fields, p_perspective);
$$;
create or replace function pg_temp.guard(p_over jsonb default '{}', p_id text default null)
returns text language sql as $$
  select public.studio_save_concept_safeguard(current_setting('t.concept')::uuid, jsonb_build_object(
    'type', 'regulatory', 'response', 'Operators register each lamp.', 'actor', 'The aviation regulator',
    'reference', 'Test Registration Rule 2020', 'exists_today', true) || p_over, p_id::uuid)::text;
$$;
create or replace function pg_temp.gaps(p_perspective text)
returns text language sql as $$
  select string_agg(g ->> 'part', ',' order by n)
    from jsonb_array_elements(public.studio_concept(current_setting('t.concept')::uuid) -> 'text_gaps') with ordinality as t(g, n)
   where g ->> 'perspective' = p_perspective;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003601', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003602', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003603');
update editorial.staff_roles set capabilities = '{creation_approval}'
 where user_id = '00000000-0000-4000-8000-000000003602';

select pg_temp.act_as('00000000-0000-4000-8000-000000003601');
select set_config('t.concept', public.studio_propose_concept(jsonb_build_object(
  'code_name', 'Test Beacon', 'hazard', 'standard', 'premise', 'FICTIONAL. A small robot that marks a safe path.',
  'rationale', 'It shows how one idea looks three ways.'))::text, true);

-- access
select ok(not has_function_privilege('anon', 'public.studio_save_concept_perspective(uuid, jsonb, text)', 'execute')
          and not has_function_privilege('anon', 'public.studio_save_concept_safeguard(uuid, jsonb, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_delete_concept_safeguard(uuid)', 'execute'),
  'anon reaches none of the functions');
select ok(not has_table_privilege('authenticated', 'content.concept_perspectives', 'insert')
          and not has_table_privilege('authenticated', 'content.concept_perspectives', 'update')
          and not has_table_privilege('authenticated', 'content.futures_mitigations', 'insert'),
  'the texts are written only through the functions');
select throws_like($$select pg_temp.write('dream', '{}')$$, 'concept_not_draft%', 'a proposal has no texts yet');
select throws_like($$select pg_temp.guard()$$, 'concept_not_draft%', 'nor safeguards');

select pg_temp.act_as('00000000-0000-4000-8000-000000003602');
select public.studio_decide_concept('accept', 'elevated', current_setting('t.concept')::uuid, 'A reason that is long enough.',
  (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
    where c ->> 'id' = current_setting('t.concept')));
select pg_temp.act_as('00000000-0000-4000-8000-000000003603');
select throws_ok($$select pg_temp.write('dream', '{}')$$, '42501', null, 'a learner cannot write one');

-- what is missing at first
select pg_temp.act_as('00000000-0000-4000-8000-000000003601');
select is(pg_temp.gaps('dream'),
  'positive_applications,human_benefits,scientific_opportunities,societal_value,environmental_opportunities,companion',
  'a Dream needs its sections, and what could go wrong');
select is(pg_temp.gaps('nightmare'),
  'potential_misuse,safety_failures,privacy_concerns,governance_failures,accountability_problems,'
  || 'societal_consequences,protective_considerations,companion,content_note,safeguards',
  'a sensitive Nightmare also needs a content note and safeguards');
select is(pg_temp.gaps('dual_use'),
  'shared_foundations,beneficial_application,harmful_application,governance_instruments,who_benefits,who_bears_risk',
  'Dual use needs both sides, and who benefits and bears the risk');

-- writing
select pg_temp.write('dream', '{"sections": {"human_benefits": " People find the way. ", "societal_value": " "}, "companion": "Who has no lamp?"}');
select is((select sections_json::text from content.concept_perspectives
            where concept_id = current_setting('t.concept')::uuid and perspective = 'dream'),
  '{"human_benefits": "People find the way."}', 'an unfinished text is saved, without its empty sections');
select is(pg_temp.gaps('dream'), 'positive_applications,scientific_opportunities,societal_value,environmental_opportunities',
  'and the rest stays on the list');
select pg_temp.write('dream', '{"sections": {"human_benefits": "It helps."}}');
select is(jsonb_array_length(public.studio_concept(current_setting('t.concept')::uuid) -> 'perspectives'), 1,
  'saving again changes the same text');
select throws_like($$select pg_temp.write('dream', '{"sections": {"potential_misuse": "x"}}')$$, 'invalid_perspective%',
  'a section belongs to its perspective');
select throws_like($$select pg_temp.write('dream', '{"who_benefits": "Everyone."}')$$, 'invalid_perspective%',
  'only Dual use has the benefit and risk table');
select throws_like($$select pg_temp.write('other', '{}')$$, 'invalid_perspective%', 'there are three perspectives');
select throws_like($$select pg_temp.write('nightmare', jsonb_build_object('content_note', repeat('x', 501)))$$,
  'perspective_too_long%', 'a content note is short');
select throws_ok($$update content.concept_perspectives set sections_json = '{"recipe": "x"}'
  where concept_id = current_setting('t.concept')::uuid$$, '23514', null, 'no other section, even in a direct change');

-- safeguards
select throws_like($$select pg_temp.guard('{"reference": ""}')$$, 'safeguard_reference_required%',
  'one that exists today cites a real instrument');
select throws_like($$select pg_temp.guard('{"actor": ""}')$$, 'invalid_safeguard%', 'every safeguard says who acts');
select throws_like($$select pg_temp.guard('{"type": "hope"}')$$, 'invalid_safeguard%', 'and what kind it is');
select set_config('t.guard', pg_temp.guard(), true);
select pg_temp.guard('{"type": "engineering", "exists_today": false, "reference": ""}');
select ok(pg_temp.gaps('nightmare') like '%,safeguards', 'two safeguards are not enough');
select pg_temp.guard('{"type": "organisational"}');
select ok(pg_temp.gaps('nightmare') not like '%safeguards%', 'three are');
select pg_temp.guard('{"actor": "The city"}', current_setting('t.guard'));
select is((select actor from content.futures_mitigations where id = current_setting('t.guard')::uuid), 'The city',
  'a safeguard can be changed');
select public.studio_delete_concept_safeguard(current_setting('t.guard')::uuid);
select throws_like($$select pg_temp.guard('{}', current_setting('t.guard'))$$, 'safeguard_not_found%', 'a deleted one cannot');
select is(jsonb_array_length(public.studio_concept(current_setting('t.concept')::uuid) -> 'safeguards'), 2,
  'the other two are left');

select * from finish();
rollback;
