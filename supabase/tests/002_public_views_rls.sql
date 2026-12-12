-- anon / learner / editor visibility: published rows only through public views;
-- base tables unreachable for anon; drafts invisible (database_design.md §9, §17 "RLS per role")
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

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

-- ---------------------------------------------------------------------------
-- Fixtures (as the test owner)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000000201');                  -- learner
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000202', 'editor');       -- editor

insert into staging.agents (id, kind, name) values
  ('00000000-0000-4000-8000-000000000210', 'human_editor', 'test agent 002');
insert into staging.activities (id, kind, agent_id) values
  ('00000000-0000-4000-8000-000000000211', 'fetch', '00000000-0000-4000-8000-000000000210');
insert into staging.sources (id, url, url_normalised, tier) values
  ('00000000-0000-4000-8000-000000000212', 'https://example.test/p', 'example.test/p-002', 'T2');
insert into staging.source_snapshots (id, source_id, fetch_mode, content_sha256, normalised_text, prov_was_generated_by)
values ('00000000-0000-4000-8000-000000000213', '00000000-0000-4000-8000-000000000212', 'full',
        encode(sha256(convert_to('Test snapshot: payload 10 kg.', 'UTF8')), 'hex'),
        'Test snapshot: payload 10 kg.', '00000000-0000-4000-8000-000000000211');

select set_config('app.workflow_txn', 'on', true);
insert into content.entities (id, kind, canonical_name, slug, model, deployment_status_code,
                              maturity_label_code, non_affiliation_name, status) values
  ('00000000-0000-4000-8000-000000000220', 'robot', 'Test Published', 'test-published-002', 'tp002',
   'commercially_available', 'existing', 'Test Maker', 'approved'),
  ('00000000-0000-4000-8000-000000000221', 'robot', 'Test Draft', 'test-draft-002', 'td002',
   'commercially_available', 'existing', 'Test Maker', 'draft');
insert into content.claims (id, entity_id, property, value_json, unit, value_raw_text, rank,
                            evidence_class, confidence, status, last_verified_at) values
  ('00000000-0000-4000-8000-000000000230', '00000000-0000-4000-8000-000000000220', 'payload_kg',
   '{"value": 10}', 'kg', '10 kg', 'preferred', 'MD', 0.8, 'approved', now()),
  ('00000000-0000-4000-8000-000000000231', '00000000-0000-4000-8000-000000000220', 'mass_kg',
   '{"value": 99}', 'kg', '99 kg', 'preferred', 'MD', 0.8, 'proposed', null);
insert into content.claim_references (claim_id, snapshot_id, quote_verbatim, quote_char_start, quote_char_end)
values ('00000000-0000-4000-8000-000000000230', '00000000-0000-4000-8000-000000000213', '10 kg', 23, 28);
update content.claims set status = 'published' where id = '00000000-0000-4000-8000-000000000230';
insert into editorial.profile_versions (id, content_kind, content_id, version_no, snapshot_json, snapshot_sha256)
select '00000000-0000-4000-8000-000000000240'::uuid, 'entity'::content.content_kind, '00000000-0000-4000-8000-000000000220'::uuid, 1, s,
       encode(sha256(convert_to(s::text, 'UTF8')), 'hex')
  from (select editorial.build_entity_snapshot('00000000-0000-4000-8000-000000000220') as s) x;
update content.entities
   set status = 'published', published_version_id = '00000000-0000-4000-8000-000000000240'
 where id = '00000000-0000-4000-8000-000000000220';
select set_config('app.workflow_txn', 'off', true);

-- 1
select hasnt_column('public', 'claim_sources', 'normalised_text', 'claim_sources never projects snapshot text');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
select pg_temp.act_as(null);
set local role anon;

select is((select count(*) from public.robots where id = '00000000-0000-4000-8000-000000000220'), 1::bigint,
  'anon sees the published robot');
select is((select count(*) from public.robots where id = '00000000-0000-4000-8000-000000000221'), 0::bigint,
  'anon does not see the draft robot');
select is((select count(*) from public.evidence_profiles where entity_id = '00000000-0000-4000-8000-000000000220'), 1::bigint,
  'anon sees the published evidence profile');
select is((select count(*) from public.evidence_profiles where entity_id = '00000000-0000-4000-8000-000000000221'), 0::bigint,
  'anon does not see a draft evidence profile');
select is((select count(*) from public.published_claims where id = '00000000-0000-4000-8000-000000000230'), 1::bigint,
  'anon sees the published claim');
select is((select count(*) from public.published_claims where id = '00000000-0000-4000-8000-000000000231'), 0::bigint,
  'anon does not see a proposed claim');
select is((select count(*) from public.claim_sources where claim_id = '00000000-0000-4000-8000-000000000230'), 1::bigint,
  'anon sees the source of the published claim');
select throws_ok('select count(*) from content.entities', '42501', null, 'anon cannot read content.entities');
select throws_ok('select count(*) from account.users', '42501', null, 'anon cannot read account.users');
select throws_ok('select count(*) from editorial.reviews', '42501', null, 'anon cannot read editorial.reviews');
select throws_ok('select count(*) from staging.sources', '42501', null, 'anon cannot read staging.sources');
select throws_ok('select count(*) from editorial.profile_versions', '42501', null, 'anon cannot read profile_versions directly');
select throws_ok($$select public.delete_my_account('DELETE')$$, '42501', null, 'anon cannot call delete_my_account');
select throws_ok($$insert into content.entities (kind, canonical_name, slug) values ('robot', 'x', 'x')$$,
  '42501', null, 'anon cannot insert into content.entities');

reset role;

-- ---------------------------------------------------------------------------
-- learner (authenticated, not staff)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000201');
set local role authenticated;

select is((select count(*) from public.robots where id = '00000000-0000-4000-8000-000000000220'), 1::bigint,
  'learner sees the published robot through the view');
select is((select count(*) from public.robots where id = '00000000-0000-4000-8000-000000000221'), 0::bigint,
  'learner does not see the draft robot');
select is((select count(*) from content.entities), 0::bigint, 'learner reads no base entity rows');
select is((select count(*) from content.claims), 0::bigint, 'learner reads no base claim rows');
select is((select count(*) from editorial.profile_versions), 0::bigint, 'learner reads no profile_versions rows');
select throws_ok($$insert into content.entities (kind, canonical_name, slug) values ('robot', 'x', 'learner-x')$$,
  '42501', null, 'learner cannot insert entities (RLS)');

reset role;

-- ---------------------------------------------------------------------------
-- editor
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000202');
set local role authenticated;

select is((select count(*) from content.entities where id = '00000000-0000-4000-8000-000000000221'), 1::bigint,
  'editor sees drafts');
select throws_ok($$update content.entities set status = 'published' where id = '00000000-0000-4000-8000-000000000221'$$,
  'P0001', null, 'editor cannot set status directly (status guard)');
select throws_ok($$insert into content.claims (entity_id, property, value_json, value_raw_text, evidence_class, confidence, status, last_verified_at)
                  values ('00000000-0000-4000-8000-000000000221', 'payload_kg', '{"value": 1}', '1 kg', 'MD', 0.8, 'published', now())$$,
  'P0001', null, 'editor cannot insert a published claim (status guard)');

reset role;

select * from finish();
rollback;
