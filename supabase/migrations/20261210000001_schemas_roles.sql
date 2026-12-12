-- RobotID Stage 2, slice 1 — migration 0001/0002 (database_design.md §3, §4, §16)
-- Schemas, custom roles, and default-privilege hardening.
-- `public` holds only views and RPC wrappers; no tables are created there.

-- ---------------------------------------------------------------------------
-- Extensions. gen_random_uuid() and sha256() are core in PG 13+/11+, so the slice
-- needs no extension. pgcrypto is normally preinstalled by Supabase in `extensions`.
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Schemas
-- ---------------------------------------------------------------------------
create schema if not exists account;
create schema if not exists content;
create schema if not exists learning;
create schema if not exists editorial;
create schema if not exists staging;
create schema if not exists ops;
create schema if not exists util;

comment on schema account   is 'RobotID identity, age-screen records, consent, data-subject requests (personal data).';
comment on schema content   is 'RobotID catalogue, evidence, policy flags and assets. Public reading only via public views.';
comment on schema learning  is 'RobotID learner-generated data (own rows only). Tables arrive in a later slice.';
comment on schema editorial is 'RobotID approval gate, publication history and audit trail.';
comment on schema staging   is 'RobotID Research Engine outputs (research_service writes only here).';
comment on schema ops       is 'RobotID operational and aggregate data; not exposed to anon/authenticated.';
comment on schema util      is 'RobotID helper functions; not exposed through the Data API.';

-- ---------------------------------------------------------------------------
-- Roles (§4). NOLOGIN in migrations; research_service gets LOGIN + password out of band.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'pub_view_owner') then
    create role pub_view_owner nologin noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'scoring_service') then
    create role scoring_service nologin noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'ops_job') then
    create role ops_job nologin noinherit nobypassrls;
  end if;
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'research_service') then
    create role research_service nologin noinherit nobypassrls connection limit 10;
  end if;
end
$$;

-- The migration role must be able to SET ROLE to pub_view_owner to hand it view ownership
-- (ALTER VIEW ... OWNER TO). Harmless when the migration role is a superuser.
grant pub_view_owner to current_user;

-- ---------------------------------------------------------------------------
-- Lock schemas down. Nothing is reachable unless granted explicitly below or later.
-- ---------------------------------------------------------------------------
revoke all on schema account, content, learning, editorial, staging, ops, util from public;
revoke all on schema account, content, learning, editorial, staging, ops, util from anon, authenticated;

-- Exposure model (§3): anon → public only; authenticated → public + account/content/learning/
-- editorial/staging behind RLS (but the Data API exposes only `public`, see config.toml).
grant usage on schema account, content, learning, editorial, staging to authenticated;
-- util.has_staff_role() is called inside RLS policies evaluated as `authenticated`.
grant usage on schema util to authenticated;

grant usage on schema content, editorial, staging to pub_view_owner;
grant usage on schema staging to research_service;
grant usage on schema ops to ops_job;
grant usage on schema learning to scoring_service;

-- service_role (migrations / break-glass) keeps full reach.
grant usage on schema account, content, learning, editorial, staging, ops, util to service_role;

-- Supabase grants ALL on new public tables/functions to anon/authenticated by default.
-- RobotID grants every public object explicitly instead (§3, §20 D3).
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public;
-- Functions in the RobotID schemas are revoked from PUBLIC one by one (and again in the
-- hardening migration), so pgTAP and other extension functions are unaffected.
