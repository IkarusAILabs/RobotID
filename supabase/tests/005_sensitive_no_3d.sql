-- I4: an entity flagged sensitive_system_no_3d can never be linked to a live 3D asset,
-- whichever is recorded first (database_design.md §7.7, §8, Appendix A.6)
-- S ...510 (flagged first), N ...511 (asset first); licence ...520; asset A1 ...530
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

-- Test helpers (session-temporary; run as the migration/test role, never under `set role`).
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

create or replace function pg_temp.mk_staff(p_id uuid, p_role text, p_caps text[] default '{}')
returns void
language plpgsql
as $$
begin
  perform pg_temp.mk_user(p_id);
  insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
  values (p_id, p_role::editorial.staff_role, p_caps::editorial.staff_capability[], p_id);
end;
$$;

-- Sets the JWT claims for the rest of the transaction (null = anon). Call before `set local role`.
-- Sessions are MFA-verified (aal = aal2) so staff privileges apply (AUTH-07); aal1 is tested in 010.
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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000501', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000502', 'senior_editor');

insert into content.entities (id, kind, canonical_name, slug, model) values
  ('00000000-0000-4000-8000-000000000510', 'robot', 'Test Sensitive', 'test-s-005', 'ts005'),
  ('00000000-0000-4000-8000-000000000511', 'robot', 'Test Normal', 'test-n-005', 'tn005');
insert into content.asset_licences (id, licence_kind) values
  ('00000000-0000-4000-8000-000000000520', 'open_licence');

-- 1–2: flag first, then a 3D asset is refused
select lives_ok(
  $$insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('entity', '00000000-0000-4000-8000-000000000510', 'sensitive_system_no_3d', 'test: sensitive system')$$,
  'an entity without 3D assets can be flagged sensitive_system_no_3d');
select throws_like(
  $$insert into content.assets_3d (entity_id, asset_licence_id, storage_path, fidelity_label)
    values ('00000000-0000-4000-8000-000000000510', '00000000-0000-4000-8000-000000000520', 'models/s.glb', 'genuine_model')$$,
  '%sensitive_system_no_3d%', 'a 3D asset cannot be linked to a flagged entity');

-- 3–4: asset first, then the flag is refused
select lives_ok(
  $$insert into content.assets_3d (id, entity_id, asset_licence_id, storage_path, fidelity_label)
    values ('00000000-0000-4000-8000-000000000530', '00000000-0000-4000-8000-000000000511',
            '00000000-0000-4000-8000-000000000520', 'models/n.glb', 'genuine_model')$$,
  'a 3D asset can be linked to an unflagged entity');
select throws_like(
  $$insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('entity', '00000000-0000-4000-8000-000000000511', 'sensitive_system_no_3d', 'test')$$,
  '%sensitive_system_no_3d%', 'an entity with a live 3D asset cannot be flagged');

-- 5: re-pointing an asset at a flagged entity is refused
select throws_like(
  $$update content.assets_3d set entity_id = '00000000-0000-4000-8000-000000000510'
     where id = '00000000-0000-4000-8000-000000000530'$$,
  '%sensitive_system_no_3d%', 'an asset cannot be moved onto a flagged entity');

-- 6–8: archive the asset, flag, then un-archiving is refused
select lives_ok(
  $$update content.assets_3d set archived_at = now() where id = '00000000-0000-4000-8000-000000000530'$$,
  'the 3D asset can be archived');
select lives_ok(
  $$insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('entity', '00000000-0000-4000-8000-000000000511', 'sensitive_system_no_3d', 'test')$$,
  'after archiving, the entity can be flagged');
select throws_like(
  $$update content.assets_3d set archived_at = null where id = '00000000-0000-4000-8000-000000000530'$$,
  '%sensitive_system_no_3d%', 'an archived asset cannot be revived on a flagged entity');

-- 9: the flag applies to entities only
select throws_ok(
  $$insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('asset_2d', gen_random_uuid(), 'sensitive_system_no_3d', 'test')$$,
  '23514', null, 'sensitive_system_no_3d can only target an entity');

-- 10–11: only a senior editor may clear the flag
select pg_temp.act_as('00000000-0000-4000-8000-000000000501');
set local role authenticated;
select throws_ok(
  $$update content.content_policy_flags set cleared_at = now(), cleared_rationale = 'test'
     where target_id = '00000000-0000-4000-8000-000000000510' and flag = 'sensitive_system_no_3d'$$,
  '42501', null, 'an editor cannot clear sensitive_system_no_3d');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000502');
set local role authenticated;
select lives_ok(
  $$update content.content_policy_flags set cleared_at = now(), cleared_rationale = 'test: reassessed'
     where target_id = '00000000-0000-4000-8000-000000000510' and flag = 'sensitive_system_no_3d'$$,
  'a senior editor can clear sensitive_system_no_3d');
reset role;

-- 12: once cleared, a 3D asset may be linked
select lives_ok(
  $$insert into content.assets_3d (entity_id, asset_licence_id, storage_path, fidelity_label)
    values ('00000000-0000-4000-8000-000000000510', '00000000-0000-4000-8000-000000000520', 'models/s2.glb', 'genuine_model')$$,
  'after the flag is cleared a 3D asset can be linked');

select * from finish();
rollback;
