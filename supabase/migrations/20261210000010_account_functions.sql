-- RobotID Stage 2, slice 1 — identity and privacy functions (database_design.md §10.1, §10.6;
-- #DL103/#DL162 age screen, #DL123/#DL165 deletion timing, #DL164 complaints).
-- All SECURITY DEFINER with search_path = '' and fully qualified names.
-- EXECUTE is revoked from PUBLIC and granted narrowly in 20261210000014_hardening.sql.

-- ===========================================================================
-- account.record_age_screen — computes the outcome and discards the date of birth (I11)
-- ===========================================================================
create or replace function account.record_age_screen(
  p_date_of_birth  date,
  p_screen_version text,
  p_terms_version  text,
  p_client_hint    text default null)
returns table (age_screen_id uuid, outcome account.age_screen_outcome)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_today   date := (pg_catalog.now() at time zone 'Europe/London')::date;
  v_outcome account.age_screen_outcome;
  v_id      uuid;
  v_hint    text;
begin
  if p_screen_version is null or p_terms_version is null then
    raise exception 'screen_version_and_terms_version_required' using errcode = '22023';
  end if;

  -- Future dates and implausible ages (> 120) never pass; the response shape is identical.
  if p_date_of_birth is null
     or p_date_of_birth > v_today
     or p_date_of_birth < (v_today - interval '120 years')::date then
    v_outcome := 'not_passed';
  elsif p_date_of_birth <= (v_today - interval '18 years')::date then
    v_outcome := 'passed';
  else
    v_outcome := 'not_passed';
  end if;
  -- The date of birth is not stored or logged anywhere beyond this point.

  if p_client_hint is not null then
    v_hint := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(
        p_client_hint || coalesce(pg_catalog.current_setting('app.hint_salt', true), ''), 'UTF8')),
      'hex');
  end if;

  insert into account.age_screen_records (outcome, screen_version, terms_version, client_hint_hash)
  values (v_outcome, p_screen_version, p_terms_version, v_hint)
  returning id into v_id;

  if v_outcome = 'not_passed' then
    insert into ops.child_use_signals (signal_on, signal_kind, count)
    values (v_today, 'failed_age_screens', 1)
    on conflict (signal_on, signal_kind)
    do update set count = ops.child_use_signals.count + 1;
  end if;

  return query select v_id, v_outcome;
end;
$$;

-- ===========================================================================
-- tg_auth_users__create_account (§7.1, §8): a passed, unclaimed, fresh age screen is
-- required for every auth user (learners, anonymous sessions, staff); else sign-up fails.
-- ===========================================================================
create or replace function account.complete_sign_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_screen_id uuid;
  v_screen    account.age_screen_records%rowtype;
  v_minutes   int;
begin
  begin
    v_screen_id := nullif(new.raw_user_meta_data ->> 'age_screen_id', '')::uuid;
  exception when invalid_text_representation then
    v_screen_id := null;
  end;
  if v_screen_id is null then
    raise exception 'age_screen_required: sign-up needs a passed age screen'
      using errcode = 'P0001';
  end if;

  select (p.value_json #>> '{}')::int into v_minutes
    from editorial.policy_parameters p where p.key = 'age_screen_token_minutes';
  v_minutes := coalesce(v_minutes, 30);

  select a.* into v_screen
    from account.age_screen_records a
   where a.id = v_screen_id
   for update;

  if not found
     or v_screen.outcome <> 'passed'
     or v_screen.user_id is not null
     or v_screen.claimed_at is not null
     or v_screen.screened_at < pg_catalog.now() - pg_catalog.make_interval(mins => v_minutes) then
    raise exception 'age_screen_invalid: the age screen is missing, not passed, already used or expired'
      using errcode = 'P0001';
  end if;

  insert into account.users (id, status, is_anonymous_session, age_screen_id,
                             terms_version_accepted, terms_accepted_at)
  values (new.id, 'active',
          coalesce((pg_catalog.to_jsonb(new) ->> 'is_anonymous')::boolean, false),
          v_screen_id, v_screen.terms_version, pg_catalog.now());

  update account.age_screen_records
     set user_id = new.id, claimed_at = pg_catalog.now()
   where id = v_screen_id;

  -- High-privacy defaults for everyone (Children's Code standard 7; ADR-015)
  insert into account.user_profiles (user_id) values (new.id);

  insert into account.consent_records (user_id, consent_kind, version, granted, source)
  values (new.id, 'terms_18_plus', v_screen.terms_version, true, 'sign_up');

  return new;
end;
$$;

create trigger tg_auth_users__create_account
  after insert on auth.users
  for each row execute function account.complete_sign_up();

-- ===========================================================================
-- Session revocation helper (best effort: auth.sessions belongs to GoTrue)
-- ===========================================================================
create or replace function account.revoke_sessions(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    delete from auth.sessions s where s.user_id = p_user_id;
  exception when insufficient_privilege or undefined_table or undefined_column then
    raise notice 'account.revoke_sessions: auth.sessions not writable here; the app revokes sessions via the Auth admin API';
  end;
end;
$$;

-- ===========================================================================
-- account.erase_account — the erasure steps shared by purge_pending_deletions,
-- remove_underage_account and (later) erase_on_request. Internal: no grants.
-- auth.users deletion is enqueued by the app (Edge Function delete-auth-user, §10.1).
-- ===========================================================================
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

-- ===========================================================================
-- account.delete_my_account (#DL123, #DL165): 14-day grace window (policy parameter,
-- CHECK-capped below 28 days), so self-service erasure completes within one month.
-- ===========================================================================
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

-- Signing in during the window cancels the request (called from /auth/callback).
create or replace function account.cancel_pending_deletion()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  update account.users
     set status = 'active',
         deletion_requested_at = null,
         deletion_scheduled_for = null
   where id = v_uid
     and status = 'pending_deletion';
  if not found then
    return false;
  end if;

  update account.data_subject_requests d
     set status = 'closed',
         responded_at = pg_catalog.now(),
         outcome_note = 'Cancelled: the account holder signed in during the grace window.'
   where d.user_id = v_uid
     and d.kind = 'erasure'
     and d.channel = 'self_service'
     and d.completed_at is null
     and d.status <> 'closed';
  return true;
end;
$$;

-- ===========================================================================
-- ops.purge_pending_deletions (§10.6): daily pg_cron job run as ops_job.
-- Erases only rows whose grace window has ended. Returns the number erased.
-- ===========================================================================
create or replace function ops.purge_pending_deletions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run   uuid;
  v_count int := 0;
  r       record;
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
    if account.erase_account(r.id) then
      v_count := v_count + 1;
    end if;
  end loop;

  update ops.job_runs
     set status = 'succeeded', ended_at = pg_catalog.clock_timestamp(), rows_affected = v_count
   where id = v_run;
  return v_count;
end;
$$;

-- ===========================================================================
-- ops.remove_underage_account (#DL165; U18 B6): immediate, no grace window,
-- never passes through pending_deletion; keeps no identifiers of the person.
-- ===========================================================================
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

-- ===========================================================================
-- account.submit_dp_complaint (#DL164; DUAA s.103 / DPA 2018 s.164A)
-- acknowledge_by = requested_at + 30 days; due_by = requested_at + 1 month.
-- Rate limiting (ops.rate_limits) arrives with that table in a later slice.
-- ===========================================================================
create or replace function account.submit_dp_complaint(p_details text, p_contact_email text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_user  uuid;
  v_now   timestamptz := pg_catalog.now();
  v_email text := nullif(pg_catalog.btrim(p_contact_email), '');
  v_ref   text;
begin
  if p_details is null or pg_catalog.char_length(pg_catalog.btrim(p_details)) = 0 then
    raise exception 'complaint_details_required' using errcode = '22023';
  end if;
  if pg_catalog.char_length(p_details) > 4000 then
    raise exception 'complaint_details_too_long' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid_contact_email' using errcode = '22023';
  end if;

  if v_uid is not null then
    select u.id into v_user from account.users u where u.id = v_uid;
  end if;

  insert into account.data_subject_requests
    (user_id, kind, channel, status, requested_at, acknowledge_by, due_by, contact_email, details, created_by)
  values
    (v_user, 'complaint', 'web_form', 'received', v_now,
     v_now + interval '30 days', v_now + interval '1 month', v_email, p_details, v_user)
  returning reference into v_ref;

  return v_ref;
end;
$$;
