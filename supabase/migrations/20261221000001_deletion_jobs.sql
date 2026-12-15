-- RobotID scheduled deletion jobs (#DL123, #DL165; database_design.md §10.1, §10.6; ADR-016).
--
-- Until now nothing ran ops.purge_pending_deletions(), so a reader who deleted their account was
-- never erased once the grace window ended, and account.erase_account() left the auth.users row
-- (with the email address) behind for ever.
--
-- * ops.auth_user_deletions: the Auth user ids still to remove. account.erase_account() enqueues
--   every erasure (self-service purge, underage removal, erasure on request).
-- * ops.delete_auth_user(): removes one auth.users row (GoTrue's own tables cascade) and the queue
--   row. The deletion runs here, as the migration owner, instead of through the Auth admin API: no
--   service_role key is needed in any runtime, and the path is covered by pgTAP. ADR-016.
-- * ops.purge_auth_users(): drains the queue, gives up on a row after five attempts, logs to
--   ops.job_runs.
-- * ops.schedule_maintenance(): creates the two pg_cron schedules (idempotent). It is called once
--   here and can be re-run after a restore. Without pg_cron it does nothing and says so.

-- ---------------------------------------------------------------------------
-- Queue
-- ---------------------------------------------------------------------------
create table ops.auth_user_deletions (
  user_id         uuid primary key,
  queued_at       timestamptz not null default now(),
  attempts        int not null default 0 check (attempts >= 0),
  last_attempt_at timestamptz null,
  -- SQLSTATE only: never the driver's message, which can quote a row.
  last_error_code text null check (last_error_code ~ '^[0-9A-Z]{5}$'),
  constraint ck_auth_user_deletions__time_order
    check (last_attempt_at is null or last_attempt_at >= queued_at)
);
create index ix_auth_user_deletions__queued on ops.auth_user_deletions (queued_at);

alter table ops.auth_user_deletions enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table ops.auth_user_deletions force row level security;
  end if;
end
$$;
-- Only the definer functions below touch it; no role is granted anything.
revoke all on table ops.auth_user_deletions from public, anon, authenticated;

-- The purge cannot work without DELETE on auth.users. Fail the migration rather than deploy a job
-- that would keep every deleted reader's email address for ever.
do $$
begin
  if not pg_catalog.has_table_privilege(current_user, 'auth.users', 'delete') then
    raise exception 'the migration role % cannot delete from auth.users; the auth-user purge cannot run',
      current_user;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Remove one Auth user
-- ---------------------------------------------------------------------------
create or replace function ops.delete_auth_user(p_user_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    return false;
  end if;
  -- auth.identities, auth.sessions, auth.refresh_tokens and auth.mfa_factors cascade.
  delete from auth.users u where u.id = p_user_id;
  delete from ops.auth_user_deletions q where q.user_id = p_user_id;
  return true;
exception
  when others then
    -- Leave the row queued for the daily job; record only the SQLSTATE, never the message.
    update ops.auth_user_deletions q
       set attempts = q.attempts + 1,
           last_attempt_at = pg_catalog.now(),
           last_error_code = sqlstate
     where q.user_id = p_user_id;
    return false;
end;
$$;

-- ---------------------------------------------------------------------------
-- Daily drain
-- ---------------------------------------------------------------------------
create or replace function ops.purge_auth_users()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_run   uuid;
  v_count int := 0;
  v_stuck int := 0;
  r       record;
begin
  insert into ops.job_runs (job_name) values ('purge_auth_users') returning id into v_run;

  for r in
    select q.user_id
      from ops.auth_user_deletions q
     where q.attempts < 5
     order by q.queued_at
     for update skip locked
  loop
    if ops.delete_auth_user(r.user_id) then
      v_count := v_count + 1;
    end if;
  end loop;

  select pg_catalog.count(*)::int into v_stuck
    from ops.auth_user_deletions q where q.attempts >= 5;

  update ops.job_runs
     set status = 'succeeded',
         ended_at = pg_catalog.clock_timestamp(),
         rows_affected = v_count,
         error_text = case when v_stuck > 0
                           then pg_catalog.format('%s auth user(s) still queued after five attempts', v_stuck)
                           else null end
   where id = v_run;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- pg_cron
-- ---------------------------------------------------------------------------
-- `supabase db lint` checks every function body and cannot resolve `cron.job` where pg_cron is not
-- installed, so enable it here when the deploy role may. Where it cannot (a hosted project without
-- the extension enabled), this is only a notice: no schedules are created until it is enabled and
-- `select ops.schedule_maintenance()` is run.
do $$
begin
  if not exists (select 1 from pg_catalog.pg_extension e where e.extname = 'pg_cron') then
    begin
      create extension pg_cron;
      raise notice 'enabled pg_cron for the deletion jobs';
    exception when others then
      raise notice 'pg_cron could not be enabled here (%); enable it, then run select ops.schedule_maintenance()', sqlstate;
    end;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Schedules
-- ---------------------------------------------------------------------------
-- pg_cron jobs run as the role that created them (the migration owner). Both commands call
-- SECURITY DEFINER functions, so the effective privileges are the owner's either way.
create or replace function ops.schedule_maintenance()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_preload text := coalesce(pg_catalog.current_setting('shared_preload_libraries', true), '');
begin
  if not exists (select 1 from pg_catalog.pg_namespace n where n.nspname = 'cron')
     or not exists (select 1 from pg_catalog.pg_extension e where e.extname = 'pg_cron') then
    raise notice 'ops.schedule_maintenance: pg_cron is not installed here; enable it, then run this again';
    return 0;
  end if;
  if v_preload not like '%pg_cron%' then
    raise notice 'ops.schedule_maintenance: pg_cron is installed but not preloaded; the jobs would never run, so nothing was scheduled';
    return 0;
  end if;

  -- Replacing rather than adding: re-running must not duplicate the jobs.
  perform cron.unschedule(j.jobid) from cron.job j
   where j.jobname in ('purge-pending-deletions', 'purge-auth-users');

  -- 03:17 UTC: accounts whose grace window ended. 03:47 UTC: their Auth rows.
  perform cron.schedule('purge-pending-deletions', '17 3 * * *', 'select ops.purge_pending_deletions()');
  perform cron.schedule('purge-auth-users', '47 3 * * *', 'select ops.purge_auth_users()');
  return 2;
end;
$$;

select ops.schedule_maintenance();

-- ---------------------------------------------------------------------------
-- Enqueue every erasure, and complete the immediate paths at once
-- ---------------------------------------------------------------------------
create or replace function account.erase_account(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_screen_id uuid;
begin
  select u.age_screen_id into v_screen_id
    from account.users u where u.id = p_user_id
   for update;
  if not found then
    return false;
  end if;

  -- The Auth row is removed after the RobotID rows: the Auth API is not on this path, so the
  -- daily job (or the immediate caller) deletes it. Nothing else keeps the user id.
  insert into ops.auth_user_deletions (user_id) values (p_user_id)
  on conflict (user_id) do nothing;

  -- Close the user's open erasure request(s) before the link is nulled by the FK.
  update account.data_subject_requests d
     set status = 'closed',
         completed_at = pg_catalog.now(),
         responded_at = coalesce(d.responded_at, pg_catalog.now()),
         outcome_note = coalesce(d.outcome_note, 'Erasure completed.')
   where d.user_id = p_user_id
     and d.kind = 'erasure'
     and d.completed_at is null;

  -- Cascades: user_profiles, consent_records (and learning.* in later slices).
  -- SET NULL: data_subject_requests.user_id, age_screen_records.user_id, audit columns.
  delete from account.users u where u.id = p_user_id;

  -- The passed age-screen record lives only as long as the account (§12).
  delete from account.age_screen_records a where a.id = v_screen_id;

  return true;
end;
$$;

-- Explicit erasure request, completed by an admin: erase now, Auth row included.
create or replace function account.erase_on_request(p_request_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_req account.data_subject_requests%rowtype;
  v_new account.data_subject_requests%rowtype;
begin
  perform editorial.assert_admin_mfa();
  select * into v_req from account.data_subject_requests d where d.id = p_request_id for update;
  if not found or v_req.kind <> 'erasure' or v_req.status = 'closed' then
    raise exception 'request_not_found: no open erasure request with that id' using errcode = 'P0002';
  end if;
  if v_req.user_id is null then
    raise exception 'no_account: the request is not linked to an account' using errcode = '22023';
  end if;
  if exists (select 1 from editorial.staff_roles s where s.user_id = v_req.user_id and s.revoked_at is null) then
    raise exception 'staff_accounts_are_offboarded_by_admins: remove the staff role first' using errcode = '42501';
  end if;
  perform account.revoke_sessions(v_req.user_id);
  perform account.erase_account(v_req.user_id);
  -- Erase on request is immediate: do not leave the Auth row for the daily job.
  perform ops.delete_auth_user(v_req.user_id);
  update account.data_subject_requests d
     set handled_by = auth.uid(), outcome_note = coalesce(d.outcome_note, 'Erased on request.')
   where d.id = p_request_id
  returning * into v_new;
  perform account.log_dsr_change(p_request_id, 'status_change', pg_catalog.to_jsonb(v_req), pg_catalog.to_jsonb(v_new));
  return true;
end;
$$;

-- Underage removal (#DL165): immediate, no grace window, Auth row included.
create or replace function ops.remove_underage_account(p_user_id uuid, p_reason_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := auth.uid();
  v_signal  uuid;
  v_removal uuid;
begin
  if v_actor is null or not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: remove_underage_account requires a senior editor or admin'
      using errcode = '42501';
  end if;
  if p_user_id is null or p_user_id = v_actor then
    raise exception 'invalid_target' using errcode = '22023';
  end if;
  if p_reason_code is null or p_reason_code !~ '^[a-z][a-z0-9_]*$' then
    raise exception 'invalid_reason_code' using errcode = '22023';
  end if;
  if not exists (select 1 from account.users u where u.id = p_user_id) then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if exists (select 1 from editorial.staff_roles s where s.user_id = p_user_id and s.revoked_at is null) then
    raise exception 'staff_accounts_are_offboarded_by_admins' using errcode = '42501';
  end if;

  update account.users
     set status = 'removed_underage',
         deletion_requested_at = null,
         deletion_scheduled_for = null
   where id = p_user_id;

  perform account.revoke_sessions(p_user_id);
  perform account.erase_account(p_user_id);
  perform ops.delete_auth_user(p_user_id);

  insert into ops.child_use_signals (signal_on, signal_kind, count)
  values (current_date, 'account_removed_underage', 1)
  on conflict (signal_on, signal_kind)
  do update set count = ops.child_use_signals.count + 1
  returning id into v_signal;

  insert into ops.underage_account_removals (removed_on, reason_code, decided_by, signal_id)
  values (current_date, p_reason_code, v_actor, v_signal)
  returning id into v_removal;

  return v_removal;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function ops.delete_auth_user(uuid) from public, anon, authenticated;
revoke all on function ops.purge_auth_users() from public, anon, authenticated;
revoke all on function ops.schedule_maintenance() from public, anon, authenticated;

-- The cron job calls purge_auth_users(); schedule_maintenance stays owner-only.
grant execute on function ops.purge_auth_users() to ops_job;
