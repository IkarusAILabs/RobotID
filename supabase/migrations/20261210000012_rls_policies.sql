-- RobotID Stage 2, slice 1 — Row Level Security and table grants (database_design.md §9; ADR-004)
-- RLS is enabled (and forced) on every table in every RobotID schema. Deny by default:
-- a role reaches a row only through an explicit grant AND a matching policy.
-- Policies use (select auth.uid()) / (select util.has_staff_role(...)) so they are
-- evaluated once per statement.

-- ===========================================================================
-- 1. Enable RLS on every table in the RobotID schemas (explicit statements, so that
--    tools/schema-lint can verify them statically), then force it.
-- ===========================================================================
alter table account.age_screen_records enable row level security;
alter table account.users enable row level security;
alter table account.user_profiles enable row level security;
alter table account.consent_records enable row level security;
alter table account.data_subject_requests enable row level security;
alter table editorial.staff_roles enable row level security;
alter table editorial.policy_parameters enable row level security;
alter table editorial.reviews enable row level security;
alter table editorial.profile_versions enable row level security;
alter table editorial.publication_events enable row level security;
alter table editorial.change_events enable row level security;
alter table staging.agents enable row level security;
alter table staging.activities enable row level security;
alter table staging.sources enable row level security;
alter table staging.source_snapshots enable row level security;
alter table content.maturity_labels enable row level security;
alter table content.deployment_statuses enable row level security;
alter table content.entities enable row level security;
alter table content.claims enable row level security;
alter table content.claim_references enable row level security;
alter table content.content_policy_flags enable row level security;
alter table content.asset_licences enable row level security;
alter table content.assets_3d enable row level security;
alter table ops.child_use_signals enable row level security;
alter table ops.job_runs enable row level security;
alter table ops.underage_account_removals enable row level security;

do $$
declare
  r record;
  v_can_force boolean;
begin
  -- FORCE subjects the table owner to RLS too. SECURITY DEFINER functions run as the
  -- owner, so FORCE is applied only when the owner bypasses RLS (Supabase's `postgres`
  -- has BYPASSRLS); otherwise the definer functions would be locked out.
  select (rolsuper or rolbypassrls) into v_can_force from pg_catalog.pg_roles where rolname = current_user;
  for r in
    select n.nspname, c.relname
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('account', 'content', 'learning', 'editorial', 'staging', 'ops')
       and c.relkind in ('r', 'p')
  loop
    if v_can_force then
      execute format('alter table %I.%I force row level security', r.nspname, r.relname);
    else
      raise warning 'RLS not forced on %.% (migration role lacks BYPASSRLS)', r.nspname, r.relname;
    end if;
  end loop;
end
$$;

-- ===========================================================================
-- 2. account (§9.2): learners see only their own rows; admins see all.
-- ===========================================================================
grant select, update (status) on account.users to authenticated;
create policy users_select_own on account.users
  for select to authenticated
  using (id = (select auth.uid()));
create policy users_select_admin on account.users
  for select to authenticated
  using ((select util.has_staff_role('admin')));
create policy users_update_status_admin on account.users
  for update to authenticated
  using ((select util.has_staff_role('admin')))
  with check ((select util.has_staff_role('admin')));

grant select on account.user_profiles to authenticated;
grant update (reduced_motion, prefer_2d, text_size, retrieval_reminders_opt_in, analytics_opt_out, show_content_notes)
  on account.user_profiles to authenticated;
create policy user_profiles_select_own on account.user_profiles
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_profiles_select_admin on account.user_profiles
  for select to authenticated
  using ((select util.has_staff_role('admin')));
create policy user_profiles_update_own on account.user_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select on account.age_screen_records to authenticated;
create policy age_screen_records_select_own on account.age_screen_records
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy age_screen_records_select_admin on account.age_screen_records
  for select to authenticated
  using ((select util.has_staff_role('admin')));

grant select on account.consent_records to authenticated;
create policy consent_records_select_own on account.consent_records
  for select to authenticated
  using (user_id = (select auth.uid()));

grant select on account.data_subject_requests to authenticated;
grant update (status, acknowledged_at, responded_at, completed_at, outcome_note,
              extended_until, extension_reason, handled_by)
  on account.data_subject_requests to authenticated;
create policy dsr_select_own on account.data_subject_requests
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy dsr_select_admin on account.data_subject_requests
  for select to authenticated
  using ((select util.has_staff_role('admin')));
create policy dsr_update_admin on account.data_subject_requests
  for update to authenticated
  using ((select util.has_staff_role('admin')))
  with check ((select util.has_staff_role('admin')));

-- ===========================================================================
-- 3. editorial
-- ===========================================================================
grant select, insert, update on editorial.staff_roles to authenticated;
create policy staff_roles_select_own on editorial.staff_roles
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy staff_roles_select_admin on editorial.staff_roles
  for select to authenticated
  using ((select util.has_staff_role('admin')));
create policy staff_roles_insert_admin on editorial.staff_roles
  for insert to authenticated
  with check ((select util.has_staff_role('admin')));
create policy staff_roles_update_admin on editorial.staff_roles
  for update to authenticated
  using ((select util.has_staff_role('admin')))
  with check ((select util.has_staff_role('admin')));

grant select, insert, update on editorial.policy_parameters to authenticated;
create policy policy_parameters_select_staff on editorial.policy_parameters
  for select to authenticated
  using ((select util.has_staff_role('editor')));
create policy policy_parameters_insert_admin on editorial.policy_parameters
  for insert to authenticated
  with check ((select util.has_staff_role('admin')));
create policy policy_parameters_update_admin on editorial.policy_parameters
  for update to authenticated
  using ((select util.has_staff_role('admin')))
  with check ((select util.has_staff_role('admin')));

-- Until editorial.record_review ships, staff record their own reviews directly
-- (reviewer_id must be the caller; external reviews are recorded by staff).
grant select, insert on editorial.reviews to authenticated;
create policy reviews_select_staff on editorial.reviews
  for select to authenticated
  using ((select util.has_staff_role('editor')));
create policy reviews_insert_staff on editorial.reviews
  for insert to authenticated
  with check (
    (select util.has_staff_role('editor'))
    and ((reviewer_kind = 'staff' and reviewer_id = (select auth.uid()))
         or (reviewer_kind = 'external' and reviewer_id is null)));

grant select on editorial.profile_versions to authenticated, pub_view_owner;
create policy profile_versions_select_staff on editorial.profile_versions
  for select to authenticated
  using ((select util.has_staff_role('editor')));
-- Every version row is a published snapshot (written only by publish_entity).
create policy profile_versions_select_published on editorial.profile_versions
  for select to pub_view_owner
  using (true);

grant select on editorial.publication_events to authenticated, pub_view_owner;
create policy publication_events_select_staff on editorial.publication_events
  for select to authenticated
  using ((select util.has_staff_role('editor')));
create policy publication_events_select_published on editorial.publication_events
  for select to pub_view_owner
  using (true);

grant select on editorial.change_events to authenticated;
create policy change_events_select_staff on editorial.change_events
  for select to authenticated
  using ((select util.has_staff_role('editor')));

-- ===========================================================================
-- 4. staging — research_service writes here only (I9; ADR-005)
-- ===========================================================================
grant select on staging.agents, staging.activities to authenticated;
grant select, insert on staging.agents, staging.activities to research_service;
grant update (ended_at, budget_spent, token_usage) on staging.activities to research_service;
create policy agents_select_staff on staging.agents
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy agents_select_research on staging.agents
  for select to research_service using (true);
create policy agents_insert_research on staging.agents
  for insert to research_service with check (true);
create policy activities_select_staff on staging.activities
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy activities_select_research on staging.activities
  for select to research_service using (true);
create policy activities_insert_research on staging.activities
  for insert to research_service with check (true);
create policy activities_update_research on staging.activities
  for update to research_service using (ended_at is null) with check (true);

grant select, insert, update on staging.sources to authenticated, research_service;
grant select on staging.sources to pub_view_owner;
create policy sources_select_staff on staging.sources
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy sources_insert_staff on staging.sources
  for insert to authenticated with check ((select util.has_staff_role('editor')));
create policy sources_update_staff on staging.sources
  for update to authenticated
  using ((select util.has_staff_role('editor'))) with check ((select util.has_staff_role('editor')));
create policy sources_select_research on staging.sources
  for select to research_service using (true);
create policy sources_insert_research on staging.sources
  for insert to research_service with check (true);
create policy sources_update_research on staging.sources
  for update to research_service using (true) with check (true);

grant select, insert on staging.source_snapshots to authenticated, research_service;
grant select on staging.source_snapshots to pub_view_owner;
create policy source_snapshots_select_staff on staging.source_snapshots
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy source_snapshots_insert_staff on staging.source_snapshots
  for insert to authenticated with check ((select util.has_staff_role('editor')));
create policy source_snapshots_select_research on staging.source_snapshots
  for select to research_service using (true);
create policy source_snapshots_insert_research on staging.source_snapshots
  for insert to research_service with check (true);

-- Published projections (public.claim_sources): only snapshots/sources cited by a
-- published claim. (Column projection — no normalised_text — is done by the view.)
create policy source_snapshots_select_published on staging.source_snapshots
  for select to pub_view_owner
  using (exists (
    select 1
      from content.claim_references r
      join content.claims c on c.id = r.claim_id
     where r.snapshot_id = source_snapshots.id
       and c.status = 'published'));
create policy sources_select_published on staging.sources
  for select to pub_view_owner
  using (exists (
    select 1 from staging.source_snapshots s where s.source_id = sources.id));

-- ===========================================================================
-- 5. content — lookups
-- ===========================================================================
grant select, insert, update on content.maturity_labels, content.deployment_statuses to authenticated;
grant select on content.maturity_labels, content.deployment_statuses to pub_view_owner;
create policy maturity_labels_select_published on content.maturity_labels
  for select to pub_view_owner using (true);
create policy maturity_labels_select_staff on content.maturity_labels
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy maturity_labels_insert_admin on content.maturity_labels
  for insert to authenticated with check ((select util.has_staff_role('admin')));
create policy maturity_labels_update_admin on content.maturity_labels
  for update to authenticated
  using ((select util.has_staff_role('admin'))) with check ((select util.has_staff_role('admin')));
create policy deployment_statuses_select_published on content.deployment_statuses
  for select to pub_view_owner using (true);
create policy deployment_statuses_select_staff on content.deployment_statuses
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy deployment_statuses_insert_admin on content.deployment_statuses
  for insert to authenticated with check ((select util.has_staff_role('admin')));
create policy deployment_statuses_update_admin on content.deployment_statuses
  for update to authenticated
  using ((select util.has_staff_role('admin'))) with check ((select util.has_staff_role('admin')));

-- ===========================================================================
-- 6. content — catalogue and evidence: S(P) via views; staff S I U D(d)
-- ===========================================================================
grant select, insert, update, delete on content.entities to authenticated;
grant select on content.entities to pub_view_owner;
create policy entities_select_published on content.entities
  for select to pub_view_owner
  using (status = 'published' and archived_at is null);
create policy entities_select_staff on content.entities
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy entities_insert_staff on content.entities
  for insert to authenticated with check ((select util.has_staff_role('editor')));
create policy entities_update_staff on content.entities
  for update to authenticated
  using ((select util.has_staff_role('editor'))) with check ((select util.has_staff_role('editor')));
create policy entities_delete_never_published on content.entities
  for delete to authenticated
  using ((select util.has_staff_role('editor')) and published_version_id is null);

grant select, insert, update, delete on content.claims to authenticated;
grant select on content.claims to pub_view_owner;
create policy claims_select_published on content.claims
  for select to pub_view_owner
  using (status = 'published' and rank = 'preferred');
create policy claims_select_staff on content.claims
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy claims_insert_staff on content.claims
  for insert to authenticated with check ((select util.has_staff_role('editor')));
create policy claims_update_staff on content.claims
  for update to authenticated
  using ((select util.has_staff_role('editor'))) with check ((select util.has_staff_role('editor')));
create policy claims_delete_never_published on content.claims
  for delete to authenticated
  using ((select util.has_staff_role('editor')) and status not in ('published', 'superseded'));

grant select, insert, delete on content.claim_references to authenticated;
grant select on content.claim_references to pub_view_owner;
create policy claim_references_select_published on content.claim_references
  for select to pub_view_owner
  using (exists (select 1 from content.claims c
                  where c.id = claim_references.claim_id
                    and c.status = 'published' and c.rank = 'preferred'));
create policy claim_references_select_staff on content.claim_references
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy claim_references_insert_staff on content.claim_references
  for insert to authenticated with check ((select util.has_staff_role('editor')));
create policy claim_references_delete_unpublished on content.claim_references
  for delete to authenticated
  using ((select util.has_staff_role('editor'))
         and not exists (select 1 from content.claims c
                          where c.id = claim_references.claim_id and c.status in ('published', 'superseded')));

-- ===========================================================================
-- 7. content — policy flags, licences, 3D assets
-- ===========================================================================
grant select, insert, update on content.content_policy_flags to authenticated;
grant select on content.content_policy_flags to pub_view_owner;
create policy content_policy_flags_select_published on content.content_policy_flags
  for select to pub_view_owner
  using (cleared_at is null
         and flag in ('content_note', 'fictional_concept', 'ai_generated_media', 'policy_level_only'));
create policy content_policy_flags_select_staff on content.content_policy_flags
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy content_policy_flags_insert_staff on content.content_policy_flags
  for insert to authenticated with check ((select util.has_staff_role('editor')));
-- Clearing sensitive_system_no_3d additionally needs senior_editor (trigger).
create policy content_policy_flags_update_staff on content.content_policy_flags
  for update to authenticated
  using ((select util.has_staff_role('editor'))) with check ((select util.has_staff_role('editor')));

grant select, insert, update on content.asset_licences to authenticated;
grant select on content.asset_licences to pub_view_owner;
create policy asset_licences_select_published on content.asset_licences
  for select to pub_view_owner using (status = 'complete');
create policy asset_licences_select_staff on content.asset_licences
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy asset_licences_insert_staff on content.asset_licences
  for insert to authenticated with check ((select util.has_staff_role('editor')));
create policy asset_licences_update_staff on content.asset_licences
  for update to authenticated
  using ((select util.has_staff_role('editor'))) with check ((select util.has_staff_role('editor')));

grant select, insert, update, delete on content.assets_3d to authenticated;
grant select on content.assets_3d to pub_view_owner;
create policy assets_3d_select_published on content.assets_3d
  for select to pub_view_owner using (status = 'published' and archived_at is null);
create policy assets_3d_select_staff on content.assets_3d
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy assets_3d_insert_staff on content.assets_3d
  for insert to authenticated with check ((select util.has_staff_role('editor')));
create policy assets_3d_update_staff on content.assets_3d
  for update to authenticated
  using ((select util.has_staff_role('editor'))) with check ((select util.has_staff_role('editor')));
create policy assets_3d_delete_never_published on content.assets_3d
  for delete to authenticated
  using ((select util.has_staff_role('editor')) and published_version_id is null);

-- ===========================================================================
-- 8. ops — not exposed to anon/authenticated (no schema USAGE). ops_job runs the
-- maintenance functions; staff read through Studio RPCs in a later slice.
-- ===========================================================================
grant select, insert, update on ops.job_runs, ops.child_use_signals to ops_job;
grant select on ops.underage_account_removals to ops_job;
create policy job_runs_ops_job on ops.job_runs
  for all to ops_job using (true) with check (true);
create policy child_use_signals_ops_job on ops.child_use_signals
  for all to ops_job using (true) with check (true);
create policy underage_account_removals_select_ops_job on ops.underage_account_removals
  for select to ops_job using (true);
