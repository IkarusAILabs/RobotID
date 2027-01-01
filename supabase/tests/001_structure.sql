-- Structural invariants (database_design.md §17 "Structural"; I3, I11; §3 exposure model)
begin;
create extension if not exists pgtap with schema extensions;

select plan(38);

-- 1–6 (and marketplace, at the end): the seven RobotID data schemas exist
select has_schema('account',   'schema account exists');
select has_schema('content',   'schema content exists');
select has_schema('learning',  'schema learning exists');
select has_schema('editorial', 'schema editorial exists');
select has_schema('staging',   'schema staging exists');
select has_schema('ops',       'schema ops exists');

-- 7: RLS enabled on every table in the seven schemas
select is(
  (select count(*)
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('account', 'content', 'learning', 'editorial', 'staging', 'ops', 'marketplace')
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity),
  0::bigint,
  'RLS is enabled on every table in account, content, learning, editorial, staging, ops and marketplace');

-- 8: RLS forced (applied whenever the table owner bypasses RLS, see migration 0012)
select ok(
  (select coalesce(bool_and(c.relforcerowsecurity), true)
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('account', 'content', 'learning', 'editorial', 'staging', 'ops', 'marketplace')
      and c.relkind in ('r', 'p'))
  or not (select r.rolsuper or r.rolbypassrls
            from pg_catalog.pg_roles r
           where r.oid = (select c.relowner from pg_catalog.pg_class c where c.oid = 'content.entities'::regclass)),
  'RLS is forced on every RobotID table');

-- 9: the schema has exactly the tables it documents
select is(
  (select count(*)
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('account', 'content', 'learning', 'editorial', 'staging', 'ops', 'marketplace')
      and c.relkind in ('r', 'p')),
  93::bigint,
  'the schema has the 93 documented tables (26 in slice 1, plus editorial.corrections, error_reports, '
  || 'source_read_confirmations, the two connections tables and '
  || 'member_documents, the six practice-quiz tables, the five assessed-check tables, the auth-user '
  || 'deletion queue, the six badge tables, content.assets_2d, the five case-study tables, the two autonomy tables, content.speculative_concepts, the three concept-element tables, content.concept_perspectives, content.futures_mitigations, content.concept_panels, content.concept_assets, content.concept_evidence_flags, account.registration_invites, marketplace.audit_events, and marketplace.companies, company_members, company_invites, taxonomy_terms, solutions and the four solution tables, solution_versions, company_checks, preview_decisions, company_suspensions, content_reports, objections, the five tables for evidence, the three for commercial terms and openness, and enquiries)');

-- 10: public holds no tables (views and RPC wrappers only)
select is(
  (select count(*)
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')),
  0::bigint,
  'public holds no tables');

-- 11–13: the age screen stores the outcome only (I11)
select hasnt_column('account', 'age_screen_records', 'date_of_birth', 'age_screen_records has no date_of_birth column');
select hasnt_column('account', 'age_screen_records', 'dob', 'age_screen_records has no dob column');
select is(
  (select count(*)
     from information_schema.columns
    where table_schema in ('account', 'content', 'learning', 'editorial', 'staging', 'ops', 'marketplace', 'public')
      and (column_name ilike '%birth%' or column_name ilike 'dob%' or column_name ilike '%\_dob' escape '\')),
  0::bigint,
  'no column anywhere stores a date of birth');

-- 14–16: account shape
select col_not_null('account', 'users', 'age_screen_id', 'account.users.age_screen_id is NOT NULL');
select has_column('account', 'users', 'deletion_scheduled_for', 'account.users has deletion_scheduled_for');
select is(
  (select column_default from information_schema.columns
    where table_schema = 'account' and table_name = 'user_profiles' and column_name = 'analytics_opt_out'),
  'false',
  'user_profiles.analytics_opt_out defaults to false (#DL163)');

-- 17: no numeric threat / danger / ranking column anywhere (I3)
select is(
  (select count(*)
     from information_schema.columns
    where table_schema in ('account', 'content', 'learning', 'editorial', 'staging', 'ops', 'marketplace', 'public')
      and column_name ~ '(threat|danger|risk_score|rank_score|leaderboard)'),
  0::bigint,
  'no threat, danger, risk-score, rank-score or leaderboard column exists (I3)');

-- 18–21: custom roles (§4)
select has_role('pub_view_owner',   'role pub_view_owner exists');
select has_role('scoring_service',  'role scoring_service exists');
select has_role('ops_job',          'role ops_job exists');
select has_role('research_service', 'role research_service exists');

-- 22–24: schema exposure (§3; I9)
select ok(not has_schema_privilege('research_service', 'content', 'usage'),
  'research_service has no USAGE on content (writes only to staging)');
select ok(not has_schema_privilege('anon', 'content', 'usage'), 'anon has no USAGE on content');
select ok(not has_schema_privilege('anon', 'account', 'usage'), 'anon has no USAGE on account');

-- 25–26: view ownership model (§3, §9.3)
select is(
  (select count(*)
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('robots', 'evidence_profiles', 'published_claims', 'claim_sources')
      and c.relkind = 'v'
      and pg_catalog.pg_get_userbyid(c.relowner) = 'pub_view_owner'),
  4::bigint,
  'published views are owned by pub_view_owner');
select ok(
  (select 'security_invoker=true' = any (coalesce(c.reloptions, '{}'))
     from pg_catalog.pg_class c where c.oid = 'public.my_settings'::regclass),
  'public.my_settings is security_invoker');

-- 27–30: key triggers exist
select has_trigger('editorial', 'reviews', 'tg_reviews__append_only', 'reviews are append-only');
select has_trigger('content', 'assets_3d', 'tg_assets_3d__no_3d_on_sensitive', 'assets_3d carries the I4 trigger');
select has_trigger('content', 'content_policy_flags', 'tg_content_policy_flags__no_3d_on_sensitive',
  'content_policy_flags carries the I4 trigger');
select has_trigger('auth', 'users', 'tg_auth_users__create_account', 'auth.users creates account rows after an age screen');

-- 31: every SECURITY DEFINER function in the RobotID schemas pins search_path
select is(
  (select count(*)
     from pg_catalog.pg_proc p
     join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('account', 'content', 'learning', 'editorial', 'staging', 'ops', 'marketplace', 'util')
      and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')),
  0::bigint,
  'every SECURITY DEFINER function sets search_path');

-- 32–36: narrow EXECUTE grants (§10)
select ok(has_function_privilege('anon', 'public.record_age_screen(date, text, text, text)', 'execute'),
  'anon may record an age screen');
select ok(not has_function_privilege('anon', 'public.delete_my_account(text)', 'execute'),
  'anon may not call delete_my_account');
select ok(not has_function_privilege('anon', 'editorial.publish_entity(content.content_kind, uuid, text)', 'execute'),
  'anon may not call publish_entity');
select ok(not has_function_privilege('authenticated', 'account.erase_account(uuid)', 'execute'),
  'authenticated may not call the internal erasure function');
select ok(has_function_privilege('ops_job', 'ops.purge_pending_deletions()', 'execute'),
  'ops_job may run purge_pending_deletions');

-- 37–38: the marketplace schema (ADR-019)
select has_schema('marketplace', 'schema marketplace exists');
select ok(not has_schema_privilege('anon', 'marketplace', 'usage'), 'anon has no USAGE on marketplace');

select * from finish();
rollback;
