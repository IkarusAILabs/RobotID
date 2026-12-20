-- Connections: capability classes, claim links, snapshots, import (EP-17).
-- Staff: E ...2501 editor  S ...2502 senior_editor   Learner: L ...2509
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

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

select set_config('request.jwt.claims', '', true);

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002501', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002502', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002509');

-- A draft robot with a capability claim and a payload claim (written by the editor).
select pg_temp.act_as('00000000-0000-4000-8000-000000002501');
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'canonical_name', 'Link Bot', 'slug', 'link-bot-025', 'deployment_status_code', 'prototype'))::text, true);
select set_config('t.cap', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'capability', 'value_raw_text', 'Walks on legs', 'evidence_class', 'MD', 'confidence', 0.6,
  'capability_status', 'claimed'))::text, true);
select set_config('t.payload', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '5 kg', 'evidence_class', 'MD', 'confidence', 0.6))::text, true);

-- 1: the vocabulary starts with eight classes
select is((select count(*) from content.capability_nodes), 8::bigint, 'eight capability classes to start with');

-- 2-3: visitors and readers cannot link
set local role anon;
select throws_like($$select public.studio_link_capability(current_setting('t.cap')::uuid, 'legged-locomotion')$$,
  '%permission denied%', 'visitors cannot link claims to classes');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002509');
set local role authenticated;
select throws_like($$select public.studio_link_capability(current_setting('t.cap')::uuid, 'legged-locomotion')$$,
  '%not_authorised%', 'signed-in readers cannot link claims to classes');
reset role;

-- 4-6: an editor links a capability claim; other claims and unknown classes are refused
select pg_temp.act_as('00000000-0000-4000-8000-000000002501');
set local role authenticated;
select lives_ok($$select public.studio_link_capability(current_setting('t.cap')::uuid, 'legged-locomotion')$$,
  'an editor links a capability claim to a class');
select throws_like($$select public.studio_link_capability(current_setting('t.payload')::uuid, 'legged-locomotion')$$,
  'not_a_capability_claim%', 'only capability claims link to a class');
select throws_like($$select public.studio_link_capability(current_setting('t.cap')::uuid, 'flying')$$,
  'unknown_capability_class%', 'an unknown class is refused');

-- 7: the Studio reads the link back
select is(public.studio_claim_capabilities(current_setting('t.entity')::uuid) ->> current_setting('t.cap'),
  'legged-locomotion', 'the Studio shows the link');

-- 8-9: only senior editors change the vocabulary
select throws_like($$select public.studio_save_capability_node('swimming', 'Swimming', 'Moving through water.')$$,
  '%only a senior editor%', 'an editor cannot add a class');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002502');
set local role authenticated;
select lives_ok($$select public.studio_save_capability_node('swimming', 'Swimming', 'Moving through water.')$$,
  'a senior editor adds a class');
reset role;

-- 10-11: the snapshot carries the class and the capability status
select is((select c -> 'capability' ->> 'slug'
             from jsonb_array_elements(editorial.build_entity_snapshot(current_setting('t.entity')::uuid) -> 'claims') c
            where c ->> 'property' = 'capability'),
  null, 'claims not yet approved are not in the snapshot');
set local app.workflow_txn = 'on';
update content.claims set status = 'approved' where id = current_setting('t.cap')::uuid;
set local app.workflow_txn = 'off';
select is((select (c -> 'capability' ->> 'slug') || ':' || (c ->> 'capability_status')
             from jsonb_array_elements(editorial.build_entity_snapshot(current_setting('t.entity')::uuid) -> 'claims') c
            where c ->> 'property' = 'capability'),
  'legged-locomotion:claimed', 'an approved capability claim carries its class and status into the snapshot');

-- 12: links are locked once the profile cannot be edited (withdrawn here; published uses the same guard)
set local app.workflow_txn = 'on';
update content.entities set status = 'withdrawn' where id = current_setting('t.entity')::uuid;
set local app.workflow_txn = 'off';
select pg_temp.act_as('00000000-0000-4000-8000-000000002501');
set local role authenticated;
select throws_like($$select public.studio_link_capability(current_setting('t.cap')::uuid, null)$$,
  'profile_withdrawn%', 'a withdrawn profile''s links cannot change');
reset role;

-- 13b: an import links a capability claim to its class
select pg_temp.act_as('00000000-0000-4000-8000-000000002501');
set local role authenticated;
select set_config('t.imported', public.studio_import_entity_draft(jsonb_build_object(
  'editor_confirmed_read', true,
  'entity', jsonb_build_object('canonical_name', 'Import Link Bot', 'slug', 'import-link-bot-025',
    'deployment_status_code', 'prototype', 'deployment_status_evidenced_on', '2026-12-20',
    'summary', 'A test robot.', 'non_affiliation_name', 'Example Maker'),
  'sources', jsonb_build_array(jsonb_build_object('key', 'p', 'url', 'https://example.test/import-link-bot',
    'publisher', 'Example Maker', 'title', 'Page', 'tier', 'T2', 'fetch_mode', 'full', 'capture', 'server_copy',
    'text', 'The robot can sow and weed rows on its own.')),
  'claims', jsonb_build_array(jsonb_build_object('property', 'capability', 'value_raw_text', 'Sows and weeds',
    'evidence_class', 'MD', 'confidence', 0.6, 'capability_status', 'claimed', 'capability_node', 'farm-work',
    'quotes', jsonb_build_array(jsonb_build_object('source', 'p', 'quote', 'can sow and weed rows'))))
))::text, true);
reset role;
select is((select n.slug from content.claim_capabilities cc join content.capability_nodes n on n.id = cc.capability_node_id
             join content.claims c on c.id = cc.claim_id where c.entity_id = current_setting('t.imported')::uuid),
  'farm-work', 'an imported capability claim is linked to the class the file names');

-- 13: forced row-level security on both tables
select ok((select bool_and(c.relrowsecurity and c.relforcerowsecurity) from pg_catalog.pg_class c
            where c.oid in ('content.capability_nodes'::regclass, 'content.claim_capabilities'::regclass)),
  'both connections tables have forced row-level security');

select * from finish();
rollback;
