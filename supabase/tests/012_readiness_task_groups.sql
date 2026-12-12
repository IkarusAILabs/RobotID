-- Readiness kinds of work (RDY-02, RDY-08): the task_group tag on claims.
-- Staff: E ...1201 editor; L ...1202 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001201', 'editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001202');

select ok('warehousing_logistics' = any (util.work_task_groups()), 'the list of kinds of work includes warehousing');

select pg_temp.act_as('00000000-0000-4000-8000-000000001201');
set local role authenticated;

select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'canonical_name', 'Tote Mover 012', 'slug', 'tote-mover-012', 'kind', 'robot',
  'deployment_status_code', 'commercially_available', 'non_affiliation_name', 'Maker'))::text, true);

select set_config('t.tagged', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'deployment', 'value_raw_text', 'Moves totes in warehouses', 'evidence_class', 'MD',
  'confidence', 0.6, 'task_group', 'warehousing_logistics'))::text, true);
select set_config('t.plain', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '30 kg', 'evidence_class', 'MD', 'confidence', 0.6,
  'task_group', ''))::text, true);

select throws_ok(
  format($$select public.studio_add_claim(%L, '{"property":"deployment","value_raw_text":"x","evidence_class":"MD","confidence":0.6,"task_group":"bank_robbery"}')$$,
         current_setting('t.entity')),
  '22023', null, 'an unknown kind of work is refused');

select is(
  (select c ->> 'qualifiers_json' from jsonb_array_elements(public.studio_entity(current_setting('t.entity')::uuid) -> 'claims') c
    where c ->> 'id' = current_setting('t.tagged'))::jsonb,
  '{"task_group": "warehousing_logistics"}'::jsonb,
  'the Studio shows the tag on the claim');
select is(
  (select c ->> 'qualifiers_json' from jsonb_array_elements(public.studio_entity(current_setting('t.entity')::uuid) -> 'claims') c
    where c ->> 'id' = current_setting('t.plain'))::jsonb,
  '{}'::jsonb,
  'an empty tag stores no qualifier');
reset role;

-- The tag is part of the reviewed version: changing it changes the hash the reviews bind to.
select set_config('app.workflow_txn', 'on', true);
update content.claims set status = 'approved' where id = current_setting('t.tagged')::uuid;
select set_config('t.hash1', editorial.entity_version_hash(current_setting('t.entity')::uuid), true);
update content.claims set qualifiers_json = '{"task_group": "manufacturing"}' where id = current_setting('t.tagged')::uuid;
select isnt(editorial.entity_version_hash(current_setting('t.entity')::uuid), current_setting('t.hash1'),
  'changing the kind of work changes the version hash');
select set_config('app.workflow_txn', 'off', true);

select is(
  (select c -> 'qualifiers_json' ->> 'task_group'
     from jsonb_array_elements(editorial.build_entity_snapshot(current_setting('t.entity')::uuid) -> 'claims') c
    where c ->> 'id' = current_setting('t.tagged')),
  'manufacturing', 'the published snapshot carries the tag');

select pg_temp.act_as('00000000-0000-4000-8000-000000001202');
set local role authenticated;
select throws_ok($$select util.work_task_groups()$$, '42501', null, 'learners cannot call the util function directly');
reset role;

select * from finish();
rollback;
