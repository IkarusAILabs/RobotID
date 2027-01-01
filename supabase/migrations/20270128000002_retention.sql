-- Retention periods, a clean-up job that is switched off, and a watch for deletions that do not
-- finish (docs/compliance/account-deletion.md; database_design.md §12).
--
-- * One setting, `retention`, holds the periods, who approved them and the switch. The periods are
--   PROPOSALS. The database refuses to switch the clean-up on without a named approver and a date,
--   and changing a period withdraws the approval and switches it off.
-- * ops.purge_expired() removes only what is older than its period, and does nothing while off.
-- * ops.purge_pending_deletions() used to stop at the first account it could not erase, which undid
--   the whole run: nobody due that day was erased and nothing recorded it. Each account now stands
--   alone, and a failure is counted.
-- * ops.maintenance_problems() finds deletions that are late. Admins see it in the Studio; /health
--   says only "ok" or "attention", so the live-site check fails and someone is told.

-- ---------------------------------------------------------------------------
-- The setting
-- ---------------------------------------------------------------------------
alter table editorial.policy_parameters
  add constraint ck_policy_parameters__retention check (
    key <> 'retention'
    or coalesce(
      jsonb_typeof(value_json -> 'periods') = 'object'
      and jsonb_typeof(value_json -> 'enabled') = 'boolean'
      and (value_json -> 'enabled' = 'false'::jsonb
           or (char_length(btrim(value_json ->> 'approved_by')) >= 3
               and (value_json ->> 'approved_on') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')),
      false));

insert into editorial.policy_parameters (key, value_json, rationale, source_ref) values
  ('retention',
   '{"enabled": false, "approved_by": null, "approved_on": null,
     "periods": {"failed_age_screen": 30, "invitation": 30, "auth_log": 90, "job_log": 90,
                 "error_report": 12, "request_text": 12, "request_record": 72}}'::jsonb,
   'Proposed periods. Nobody has approved them, so the clean-up is off.',
   'docs/compliance/data-inventory.md');

-- What can be cleaned up, in which unit, and the shortest and longest period that may be set.
create or replace function ops.retention_kinds()
returns table (kind text, unit text, min_period integer, max_period integer)
language sql
immutable
security definer
set search_path = ''
as $$
  values ('failed_age_screen', 'days', 1, 365),
         ('invitation', 'days', 1, 365),
         ('auth_log', 'days', 30, 730),
         ('job_log', 'days', 30, 730),
         ('error_report', 'months', 1, 84),
         ('request_text', 'months', 1, 84),
         ('request_record', 'months', 12, 120);
$$;

create or replace function ops.retention_setting()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select p.value_json from editorial.policy_parameters p where p.key = 'retention';
$$;

-- Everything of a kind from before this moment has passed its period. Raises rather than guesses.
create or replace function ops.retention_cutoff(p_kind text)
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind   record;
  v_period text := ops.retention_setting() -> 'periods' ->> p_kind;
begin
  select k.* into v_kind from ops.retention_kinds() k where k.kind = p_kind;
  if not found or v_period is null or v_period !~ '^[0-9]{1,4}$'
     or v_period::integer not between v_kind.min_period and v_kind.max_period then
    raise exception 'invalid_retention_period: %', p_kind using errcode = '22023';
  end if;
  return pg_catalog.now() - case v_kind.unit
    when 'days' then pg_catalog.make_interval(days => v_period::integer)
    else pg_catalog.make_interval(months => v_period::integer) end;
end;
$$;

-- The one place that says which rows are past their period: the job removes them and the Studio
-- counts them, so what an admin is shown is what would go.
create or replace function ops.expired_ids(p_kind text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cutoff timestamptz := ops.retention_cutoff(p_kind);
begin
  case p_kind
    -- Refused screens, and passed ones nobody opened an account with.
    when 'failed_age_screen' then return query
      select a.id from account.age_screen_records a
       where a.user_id is null and a.screened_at < v_cutoff
         and not exists (select 1 from account.users u where u.age_screen_id = a.id);
    when 'invitation' then return query
      select i.id from account.registration_invites i where i.expires_at < v_cutoff;
    when 'auth_log' then return query
      select l.id from auth.audit_log_entries l where l.created_at < v_cutoff;
    when 'job_log' then return query
      select j.id from ops.job_runs j where j.ended_at < v_cutoff;
    when 'error_report' then return query
      select r.id from editorial.error_reports r
       where r.status in ('actioned', 'declined') and r.handled_at < v_cutoff;
    when 'request_text' then return query
      select d.id from account.data_subject_requests d
       where d.status = 'closed' and coalesce(d.completed_at, d.responded_at, d.requested_at) < v_cutoff
         and (d.details is not null or d.contact_email is not null or d.outcome_note is not null
              or d.extension_reason <> 'Removed');
    when 'request_record' then return query
      select d.id from account.data_subject_requests d
       where d.status = 'closed' and coalesce(d.completed_at, d.responded_at, d.requested_at) < v_cutoff;
  end case;
end;
$$;

create or replace function ops.expired_count(p_kind text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (select pg_catalog.count(*)::integer from ops.expired_ids(p_kind));
exception when others then
  return null;  -- shown as "could not be counted"
end;
$$;

-- ---------------------------------------------------------------------------
-- The clean-up
-- ---------------------------------------------------------------------------
create or replace function ops.purge_expired()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_run    uuid;
  v_ids    uuid[];
  v_n      integer;
  v_total  integer := 0;
  v_done   text[] := '{}';
  v_failed text[] := '{}';
  k        record;
begin
  if not coalesce((ops.retention_setting() ->> 'enabled')::boolean, false) then
    return 0;
  end if;
  insert into ops.job_runs (job_name) values ('purge_expired') returning id into v_run;

  for k in select r.kind from ops.retention_kinds() r loop
    begin
      -- At most 1,000 of a kind in one run: a mistake in a setting cannot empty a table overnight.
      select coalesce(pg_catalog.array_agg(e.id), '{}'::uuid[]) into v_ids
        from (select x.id from ops.expired_ids(k.kind) x(id) limit 1000) e;
      v_n := 0;
      if k.kind = 'failed_age_screen' then
        delete from account.age_screen_records a where a.id = any (v_ids);
      elsif k.kind = 'invitation' then
        delete from account.registration_invites i where i.id = any (v_ids);
      elsif k.kind = 'auth_log' then
        delete from auth.audit_log_entries l where l.id = any (v_ids);
      elsif k.kind = 'job_log' then
        delete from ops.job_runs j where j.id = any (v_ids);
      elsif k.kind = 'error_report' then
        delete from editorial.error_reports r where r.id = any (v_ids);
      elsif k.kind = 'request_text' then
        -- The row stays: it shows that a request was made and answered in time.
        update account.data_subject_requests d
           set details = null, contact_email = null, outcome_note = null,
               extension_reason = case when d.extension_reason is null then null else 'Removed' end
         where d.id = any (v_ids);
      elsif k.kind = 'request_record' then
        delete from account.data_subject_requests d where d.id = any (v_ids);
      end if;
      get diagnostics v_n = row_count;
      v_total := v_total + v_n;
      if v_n > 0 then
        v_done := v_done || pg_catalog.format('%s %s', v_n, k.kind);
      end if;
    exception when others then
      -- One kind failing must not stop the others. SQLSTATE only: a message can quote a row.
      v_failed := v_failed || pg_catalog.format('%s %s', k.kind, sqlstate);
    end;
  end loop;

  update ops.job_runs j
     set status = case when pg_catalog.cardinality(v_failed) > 0 then 'failed' else 'succeeded' end,
         ended_at = pg_catalog.clock_timestamp(), rows_affected = v_total,
         error_text = nullif(pg_catalog.array_to_string(v_failed, ', '), '')
   where j.id = v_run;

  -- The lasting record: how many of each kind, and nothing about whose they were.
  if v_total > 0 then
    insert into editorial.change_events (
      event_source, schema_name, table_name, row_id, operation, actor_role, diff_summary)
    values ('db_trigger', 'ops', 'retention', v_run, 'delete', 'system',
            'Retention clean-up: ' || pg_catalog.array_to_string(v_done, ', '));
  end if;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------------
-- Deleting accounts: one failure no longer stops the rest
-- ---------------------------------------------------------------------------
create or replace function ops.purge_pending_deletions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run    uuid;
  v_count  int := 0;
  v_failed int := 0;
  v_codes  text[] := '{}';
  r        record;
begin
  insert into ops.job_runs (job_name) values ('purge_pending_deletions') returning id into v_run;

  for r in
    select u.id
      from account.users u
     where u.status = 'pending_deletion'
       and u.deletion_scheduled_for <= pg_catalog.now()
     order by u.deletion_scheduled_for
     for update skip locked
  loop
    begin
      if account.erase_account(r.id) then
        v_count := v_count + 1;
      end if;
    exception when others then
      -- Only this account is undone, and it is tried again tomorrow. SQLSTATE only.
      v_failed := v_failed + 1;
      if not sqlstate = any (v_codes) then
        v_codes := v_codes || sqlstate;
      end if;
    end;
  end loop;

  update ops.job_runs j
     set status = case when v_failed > 0 then 'failed' else 'succeeded' end,
         ended_at = pg_catalog.clock_timestamp(), rows_affected = v_count,
         error_text = case when v_failed > 0 then
           pg_catalog.format('%s account(s) could not be erased: %s', v_failed,
                             pg_catalog.array_to_string(v_codes, ', ')) end
   where j.id = v_run;
  return v_count;
end;
$$;

-- A past Studio role is part of the record of who published what, and keeps the account from being
-- erased. Say so when deletion is asked for, instead of promising an erasure that cannot happen.
create or replace function account.delete_my_account(p_confirmation text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_now    timestamptz := pg_catalog.now();
  v_days   int;
  v_sched  timestamptz;
  v_status account.user_status;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'DELETE' then
    raise exception 'confirmation_required: pass the text DELETE' using errcode = '22023';
  end if;
  if exists (select 1 from editorial.staff_roles s where s.user_id = v_uid and s.revoked_at is null) then
    raise exception 'staff_accounts_are_offboarded_by_admins' using errcode = '42501';
  end if;
  if exists (select 1 from editorial.staff_roles s where s.user_id = v_uid) then
    raise exception 'former_staff_account: an admin has to handle this one' using errcode = '42501';
  end if;

  select u.status into v_status from account.users u where u.id = v_uid for update;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'active' then
    raise exception 'account_not_active' using errcode = 'P0001';
  end if;

  select (p.value_json #>> '{}')::int into v_days
    from editorial.policy_parameters p where p.key = 'account_deletion_grace_days';
  -- Defence in depth on top of the policy_parameters CHECK: never beyond 27 days.
  v_days := least(greatest(coalesce(v_days, 14), 1), 27);
  v_sched := v_now + pg_catalog.make_interval(days => v_days);

  update account.users
     set status = 'pending_deletion',
         deletion_requested_at = v_now,
         deletion_scheduled_for = v_sched
   where id = v_uid;

  insert into account.data_subject_requests
    (user_id, kind, channel, status, requested_at, acknowledged_at, due_by, created_by)
  values
    (v_uid, 'erasure', 'self_service', 'acknowledged', v_now, v_now, v_sched, v_uid);

  perform account.revoke_sessions(v_uid);
end;
$$;

-- ---------------------------------------------------------------------------
-- The watch
-- ---------------------------------------------------------------------------
-- Counts only, never whose. The jobs run once a day, so 36 hours means one was missed.
create or replace function ops.maintenance_problems()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_late     timestamptz := pg_catalog.now() - interval '36 hours';
  v_enabled  boolean := coalesce((ops.retention_setting() ->> 'enabled')::boolean, false);
  v_changed  timestamptz := (select p.updated_at from editorial.policy_parameters p where p.key = 'retention');
  v_accounts integer;
  v_sign_ins integer;
  v_requests integer;
  v_jobs     jsonb;
begin
  select pg_catalog.count(*)::integer into v_accounts from account.users u
   where u.status = 'pending_deletion' and u.deletion_scheduled_for < v_late;
  select pg_catalog.count(*)::integer into v_sign_ins from ops.auth_user_deletions q
   where q.queued_at < v_late or q.attempts >= 5;
  select pg_catalog.count(*)::integer into v_requests from account.data_subject_requests d
   where d.kind = 'erasure' and d.channel <> 'self_service' and d.status <> 'closed'
     and coalesce(d.extended_until, d.due_by) < pg_catalog.now();
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'job', n.name, 'last_run', l.started_at, 'rows', l.rows_affected, 'error', l.error_text,
           -- Just switched on: its first run is still to come.
           'state', case when coalesce(l.started_at < v_late, true)
                              and n.name = 'purge_expired' and v_changed > v_late then 'waiting'
                         when coalesce(l.started_at < v_late, true) then 'late'
                         when l.status = 'succeeded' then 'ok' else 'failed' end)
         order by n.ord)
    into v_jobs
    from (values (1, 'purge_pending_deletions'), (2, 'purge_auth_users'), (3, 'purge_expired')) n(ord, name)
    left join lateral (select j.started_at, j.status, j.rows_affected, j.error_text
                         from ops.job_runs j where j.job_name = n.name
                        order by j.started_at desc limit 1) l on true
   where n.name <> 'purge_expired' or v_enabled;
  return pg_catalog.jsonb_build_object(
    'overdue_accounts', v_accounts, 'stuck_sign_ins', v_sign_ins, 'overdue_requests', v_requests, 'jobs', v_jobs,
    'attention', v_accounts > 0 or v_sign_ins > 0 or v_requests > 0
      or exists (select 1 from pg_catalog.jsonb_array_elements(v_jobs) x where x ->> 'state' in ('late', 'failed')));
end;
$$;

create or replace function public.maintenance_state()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when (ops.maintenance_problems() ->> 'attention')::boolean then 'attention' else 'ok' end;
$$;

-- ---------------------------------------------------------------------------
-- Studio: admins at aal2. tg_policy_parameters__change_event logs every change with its reason.
-- ---------------------------------------------------------------------------
create or replace function ops.save_retention(p_value jsonb, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  if pg_catalog.char_length(v_reason) not between 10 and 500 then
    raise exception 'reason_required: give a reason of 10 to 500 characters' using errcode = '22023';
  end if;
  update editorial.policy_parameters p
     set value_json = p_value, rationale = v_reason, source_ref = 'Studio: data retention'
   where p.key = 'retention';
end;
$$;

create or replace function public.admin_retention()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_set jsonb := ops.retention_setting();
begin
  perform editorial.assert_admin_mfa();
  return pg_catalog.jsonb_build_object(
    'enabled', v_set -> 'enabled', 'approved_by', v_set -> 'approved_by', 'approved_on', v_set -> 'approved_on',
    'reason', (select p.rationale from editorial.policy_parameters p where p.key = 'retention'),
    'kinds', (select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                       'kind', k.kind, 'unit', k.unit, 'min', k.min_period, 'max', k.max_period,
                       'period', v_set -> 'periods' -> k.kind, 'waiting', ops.expired_count(k.kind)))
                from ops.retention_kinds() k),
    'health', ops.maintenance_problems());
end;
$$;

create or replace function public.admin_set_retention_periods(p_periods jsonb, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_periods jsonb := '{}'::jsonb;
  v_text    text;
  k         record;
begin
  perform editorial.assert_admin_mfa();
  for k in select * from ops.retention_kinds() loop
    v_text := p_periods ->> k.kind;
    if v_text is null or v_text !~ '^[0-9]{1,4}$' or v_text::integer not between k.min_period and k.max_period then
      raise exception 'invalid_period: % must be % to % %', k.kind, k.min_period, k.max_period, k.unit
        using errcode = '22023';
    end if;
    v_periods := v_periods || pg_catalog.jsonb_build_object(k.kind, v_text::integer);
  end loop;
  -- New periods have not been approved by anyone, so the clean-up stops until they are.
  perform ops.save_retention(pg_catalog.jsonb_build_object(
    'enabled', false, 'approved_by', null, 'approved_on', null, 'periods', v_periods), p_reason);
end;
$$;

-- Records an approval given by a person. It does not switch anything on.
create or replace function public.admin_approve_retention(p_approver text, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_approver text := pg_catalog.btrim(coalesce(p_approver, ''));
begin
  perform editorial.assert_admin_mfa();
  if pg_catalog.char_length(v_approver) not between 3 and 120 then
    raise exception 'approver_required: say who approved the periods' using errcode = '22023';
  end if;
  perform ops.save_retention(ops.retention_setting() || pg_catalog.jsonb_build_object(
    'approved_by', v_approver, 'approved_on', pg_catalog.to_char(pg_catalog.now(), 'YYYY-MM-DD')), p_reason);
end;
$$;

create or replace function public.admin_set_retention_enabled(p_enabled boolean, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_set jsonb := ops.retention_setting();
begin
  perform editorial.assert_admin_mfa();
  if p_enabled is null then
    raise exception 'invalid_setting: choose on or off' using errcode = '22023';
  end if;
  if p_enabled and (v_set ->> 'approved_by') is null then
    raise exception 'approval_required: record who approved the periods first' using errcode = 'P0001';
  end if;
  perform ops.save_retention(v_set || pg_catalog.jsonb_build_object('enabled', p_enabled), p_reason);
end;
$$;

-- ---------------------------------------------------------------------------
-- Schedule: 04:17 UTC, after the two deletion jobs. It does nothing while the switch is off.
-- ---------------------------------------------------------------------------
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
   where j.jobname in ('purge-pending-deletions', 'purge-auth-users', 'purge-expired');

  perform cron.schedule('purge-pending-deletions', '17 3 * * *', 'select ops.purge_pending_deletions()');
  perform cron.schedule('purge-auth-users', '47 3 * * *', 'select ops.purge_auth_users()');
  perform cron.schedule('purge-expired', '17 4 * * *', 'select ops.purge_expired()');
  return 3;
end;
$$;

select ops.schedule_maintenance();

revoke all on function
  ops.retention_kinds(), ops.retention_setting(), ops.retention_cutoff(text), ops.expired_ids(text),
  ops.expired_count(text), ops.purge_expired(), ops.maintenance_problems(), ops.save_retention(jsonb, text),
  public.maintenance_state(), public.admin_retention(), public.admin_set_retention_periods(jsonb, text),
  public.admin_approve_retention(text, text), public.admin_set_retention_enabled(boolean, text)
  from public, anon, authenticated;
grant execute on function ops.purge_expired() to ops_job;
grant execute on function public.maintenance_state() to anon, authenticated;
grant execute on function
  public.admin_retention(), public.admin_set_retention_periods(jsonb, text),
  public.admin_approve_retention(text, text), public.admin_set_retention_enabled(boolean, text)
  to authenticated;
