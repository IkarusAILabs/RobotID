-- Profile placement: Universe categories and body form (migration 20261228000001).
-- Staff: E ...2601 editor   Learner: L ...2609
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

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

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000002601');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
values ('00000000-0000-4000-8000-000000002601', 'editor', '{}', '00000000-0000-4000-8000-000000002601');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002609');

select pg_temp.act_as('00000000-0000-4000-8000-000000002601');
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'canonical_name', 'Place Bot', 'slug', 'place-bot-026', 'deployment_status_code', 'prototype'))::text, true);
select set_config('t.hash0', editorial.entity_version_hash(current_setting('t.entity')::uuid), true);

-- 1-2: visitors and readers cannot set a placement
set local role anon;
select throws_like($$select public.studio_set_entity_placement(current_setting('t.entity')::uuid, array['industrial'], 'quadruped')$$,
  '%permission denied%', 'visitors cannot set a placement');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002609');
set local role authenticated;
select throws_like($$select public.studio_set_entity_placement(current_setting('t.entity')::uuid, array['industrial'], 'quadruped')$$,
  '%not_authorised%', 'signed-in readers cannot set a placement');
reset role;

-- 3-5: an editor sets categories (kept once each, in guide order) and a body form
select pg_temp.act_as('00000000-0000-4000-8000-000000002601');
set local role authenticated;
select lives_ok($$select public.studio_set_entity_placement(current_setting('t.entity')::uuid,
  array['research', 'humanoid', 'research'], 'humanoid')$$, 'an editor sets a placement');
select is(public.studio_entity_placement(current_setting('t.entity')::uuid),
  '{"body_form": "humanoid", "category_codes": ["humanoid", "research"]}'::jsonb,
  'categories are stored once each, in guide order');
reset role;
select isnt(editorial.entity_version_hash(current_setting('t.entity')::uuid), current_setting('t.hash0'),
  'a placement changes the version hash, so it needs review');

-- 6-7: unknown codes are refused
select pg_temp.act_as('00000000-0000-4000-8000-000000002601');
set local role authenticated;
select throws_like($$select public.studio_set_entity_placement(current_setting('t.entity')::uuid, array['weapons'], null)$$,
  'invalid_category%', 'an unknown category is refused');
select throws_like($$select public.studio_set_entity_placement(current_setting('t.entity')::uuid, '{}', 'tank')$$,
  'invalid_body_form%', 'an unknown body form is refused');

-- 8: clearing the placement gives back the hash the profile had before
select lives_ok($$select public.studio_set_entity_placement(current_setting('t.entity')::uuid, '{}', '')$$,
  'an editor clears a placement');
reset role;
select is(editorial.entity_version_hash(current_setting('t.entity')::uuid), current_setting('t.hash0'),
  'a profile without a placement keeps its earlier hash');

-- 10: the public snapshot carries the placement
select pg_temp.act_as('00000000-0000-4000-8000-000000002601');
set local role authenticated;
select public.studio_set_entity_placement(current_setting('t.entity')::uuid, array['industrial'], 'quadruped');
reset role;
select is((select s -> 'entity' -> 'categories' || jsonb_build_array(s -> 'entity' ->> 'body_form')
             from editorial.build_entity_snapshot(current_setting('t.entity')::uuid) s),
  '["industrial", "quadruped"]'::jsonb, 'the snapshot carries categories and body form');

-- 11: locked profiles cannot change (withdrawn here; published uses the same guard)
set local app.workflow_txn = 'on';
update content.entities set status = 'withdrawn' where id = current_setting('t.entity')::uuid;
set local app.workflow_txn = 'off';
select pg_temp.act_as('00000000-0000-4000-8000-000000002601');
set local role authenticated;
select throws_like($$select public.studio_set_entity_placement(current_setting('t.entity')::uuid, array['research'], null)$$,
  'profile_withdrawn%', 'a withdrawn profile''s placement cannot change');

-- 12-13: an import takes the placement from the file
select set_config('t.imported', public.studio_import_entity_draft(jsonb_build_object(
  'editor_confirmed_read', true,
  'entity', jsonb_build_object('canonical_name', 'Import Place Bot', 'slug', 'import-place-bot-026',
    'deployment_status_code', 'prototype', 'deployment_status_evidenced_on', '2026-12-20',
    'summary', 'A test robot.', 'non_affiliation_name', 'Example Maker',
    'categories', jsonb_build_array('mobility'), 'body_form', 'wheeled_delivery'),
  'sources', jsonb_build_array(jsonb_build_object('key', 'p', 'url', 'https://example.test/import-place-bot',
    'publisher', 'Example Maker', 'title', 'Page', 'tier', 'T2', 'fetch_mode', 'full', 'capture', 'server_copy',
    'text', 'The robot delivers parcels on pavements.')),
  'claims', jsonb_build_array(jsonb_build_object('property', 'capability', 'value_raw_text', 'Delivers parcels',
    'evidence_class', 'MD', 'confidence', 0.6, 'capability_status', 'claimed',
    'quotes', jsonb_build_array(jsonb_build_object('source', 'p', 'quote', 'delivers parcels on pavements'))))
))::text, true);
select is(public.studio_entity_placement(current_setting('t.imported')::uuid),
  '{"body_form": "wheeled_delivery", "category_codes": ["mobility"]}'::jsonb,
  'the import stores the file''s placement');
select throws_like($$select public.studio_import_entity_draft(jsonb_build_object(
  'editor_confirmed_read', true,
  'entity', jsonb_build_object('canonical_name', 'Bad Place Bot', 'slug', 'bad-place-bot-026',
    'deployment_status_code', 'prototype', 'deployment_status_evidenced_on', '2026-12-20',
    'summary', 'A test robot.', 'non_affiliation_name', 'Example Maker', 'categories', jsonb_build_array('weapons')),
  'sources', jsonb_build_array(jsonb_build_object('key', 'p', 'url', 'https://example.test/bad-place-bot',
    'publisher', 'Example Maker', 'title', 'Page', 'tier', 'T2', 'fetch_mode', 'full', 'capture', 'server_copy',
    'text', 'The robot delivers parcels on pavements.')),
  'claims', jsonb_build_array(jsonb_build_object('property', 'capability', 'value_raw_text', 'Delivers parcels',
    'evidence_class', 'MD', 'confidence', 0.6, 'capability_status', 'claimed',
    'quotes', jsonb_build_array(jsonb_build_object('source', 'p', 'quote', 'delivers parcels on pavements'))))
))$$, 'invalid_category%', 'an import with an unknown category saves nothing');
reset role;

select * from finish();
rollback;
