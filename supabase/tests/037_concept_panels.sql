-- STU-09, third slice: a concept's science panels and the elements they cite.
-- Staff:  E ...3701 editor   L ...3702 senior_editor + creation_approval   U ...3703 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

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

create or replace function pg_temp.propose(p_name text)
returns text language sql as $$
  select public.studio_propose_concept(jsonb_build_object('code_name', p_name, 'hazard', 'standard',
    'premise', 'FICTIONAL. A small robot that rings at dusk.', 'rationale', 'It shows how panels cite elements.'))::text;
$$;
create or replace function pg_temp.approve(p_concept text)
returns void language sql as $$
  select public.studio_decide_concept('accept', 'standard', p_concept::uuid, 'A reason that is long enough.',
    (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c where c ->> 'id' = p_concept));
$$;
create or replace function pg_temp.element(p_concept text)
returns text language sql as $$
  select public.studio_save_concept_element(p_concept::uuid,
    '{"type": "component", "body": "A made-up bell.", "tier_code": "fictional"}')::text;
$$;
create or replace function pg_temp.panel(p_over jsonb default '{}', p_id text default null)
returns text language sql as $$
  select public.studio_save_concept_panel(current_setting('t.concept')::uuid, jsonb_build_object(
    'topic', 'Why small bells are quiet', 'body', 'A small bell moves little air, so it is quiet.',
    'would_need', 'A small bell would have to move more air.',
    'elements', jsonb_build_array(current_setting('t.element'))) || p_over, p_id::uuid)::text;
$$;
create or replace function pg_temp.missing()
returns text language sql as $$
  select public.studio_concept(current_setting('t.concept')::uuid) ->> 'panels_missing';
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003701', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003702', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003703');
update editorial.staff_roles set capabilities = '{creation_approval}'
 where user_id = '00000000-0000-4000-8000-000000003702';

select pg_temp.act_as('00000000-0000-4000-8000-000000003701');
select set_config('t.concept', pg_temp.propose('Test Bell'), true);
select set_config('t.other', pg_temp.propose('Test Gong'), true);
select set_config('t.element', '00000000-0000-4000-8000-00000000ffff', true);

-- access
select ok(not has_function_privilege('anon', 'public.studio_save_concept_panel(uuid, jsonb, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_delete_concept_panel(uuid)', 'execute'),
  'anon reaches none of the functions');
select ok(not has_table_privilege('authenticated', 'content.concept_panels', 'insert')
          and not has_table_privilege('authenticated', 'content.concept_panels', 'update'),
  'panels are written only through the functions');
select throws_like($$select pg_temp.panel()$$, 'concept_not_draft%', 'a proposal has no panels yet');
select pg_temp.act_as('00000000-0000-4000-8000-000000003702');
select pg_temp.approve(current_setting('t.concept'));
select pg_temp.approve(current_setting('t.other'));
select pg_temp.act_as('00000000-0000-4000-8000-000000003703');
select throws_ok($$select pg_temp.panel()$$, '42501', null, 'a learner cannot write one');

-- what a panel needs
select pg_temp.act_as('00000000-0000-4000-8000-000000003701');
select set_config('t.element', pg_temp.element(current_setting('t.concept')), true);
select set_config('t.foreign', pg_temp.element(current_setting('t.other')), true);
select is(pg_temp.missing(), '1', 'a concept needs a panel');
select throws_like($$select pg_temp.panel(jsonb_build_object('body', repeat('word ', 201)))$$, 'invalid_panel%',
  'a panel has at most 200 words');
select throws_like($$select pg_temp.panel('{"would_need": ""}')$$, 'invalid_panel%', 'it says what would have to be true');
select throws_like($$select pg_temp.panel('{"elements": []}')$$, 'panel_citation_required%', 'and cites an element');
select throws_like($$select pg_temp.panel(jsonb_build_object('elements', jsonb_build_array(current_setting('t.foreign'))))$$,
  'invalid_citation%', 'of its own concept');

-- writing, changing, deleting
select set_config('t.panel', pg_temp.panel(), true);
select is(pg_temp.missing(), '0', 'one panel is enough for a brief');
update content.speculative_concepts set development_level = 'fully_developed_interactive'
 where id = current_setting('t.concept')::uuid;
select is(pg_temp.missing(), '2', 'a fully developed concept needs three');
select pg_temp.panel('{"topic": "Bells at dusk"}', current_setting('t.panel'));
select is((select string_agg(topic, ',') from content.concept_panels where concept_id = current_setting('t.concept')::uuid),
  'Bells at dusk', 'a panel can be changed');
select throws_like($$select public.studio_delete_concept_element(current_setting('t.element')::uuid)$$, 'element_cited%',
  'an element that a panel cites cannot be deleted');
select public.studio_delete_concept_panel(current_setting('t.panel')::uuid);
select throws_like($$select public.studio_delete_concept_panel(current_setting('t.panel')::uuid)$$, 'panel_not_found%',
  'a panel is deleted once');
select lives_ok($$select public.studio_delete_concept_element(current_setting('t.element')::uuid)$$,
  'then the element can go too');

select * from finish();
rollback;
