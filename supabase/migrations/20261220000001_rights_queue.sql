-- RobotID data-rights queue for admins (AUTH-08, ST-16 /studio/admin/accounts) and the explicit
-- erasure request (PRF-05, #DL165; database_design.md §10.1 request_erasure, log_dp_request,
-- update_dp_request).
--
-- * account.request_erasure(): an explicit Art. 17 request from the Profile. Due within one month;
--   signing in does not cancel it. An admin completes it with account.erase_on_request().
-- * Admin queue (admin at aal2 only): list requests and complaints with deadlines and overdue
--   flags computed on read (no scheduled job yet), log requests received by email or post, move
--   a request forward, record an extension (not for complaints), erase on request.
-- * Every change is written to editorial.change_events with the status fields only: complaint
--   text and contact addresses never enter the audit log, which editors can read.

-- ---------------------------------------------------------------------------
-- Reader: explicit erasure request
-- ---------------------------------------------------------------------------
create or replace function account.request_erasure()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_ref text;
begin
  if v_uid is null or not exists (select 1 from account.users u where u.id = v_uid) then
    raise exception 'not_signed_in: an erasure request needs a signed-in account' using errcode = '42501';
  end if;
  -- One open explicit request at a time: asking again returns the same reference.
  select d.reference into v_ref from account.data_subject_requests d
   where d.user_id = v_uid and d.kind = 'erasure' and d.channel = 'web_form' and d.status <> 'closed';
  if v_ref is not null then
    return v_ref;
  end if;
  insert into account.data_subject_requests
    (user_id, kind, channel, status, requested_at, acknowledged_at, due_by, created_by)
  values
    (v_uid, 'erasure', 'web_form', 'acknowledged', v_now, v_now, v_now + interval '1 month', v_uid)
  returning reference into v_ref;
  return v_ref;
end;
$$;

-- ---------------------------------------------------------------------------
-- Audit without personal free text
-- ---------------------------------------------------------------------------
create or replace function account.log_dsr_change(p_id uuid, p_operation text, p_old jsonb, p_new jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_keep text[] := array['reference', 'kind', 'channel', 'status', 'requested_at', 'acknowledged_at', 'acknowledge_by',
                         'due_by', 'extended_until', 'responded_at', 'completed_at', 'handled_by'];
  v_old jsonb;
  v_new jsonb;
begin
  select pg_catalog.jsonb_object_agg(e.key, e.value) into v_old
    from pg_catalog.jsonb_each(coalesce(p_old, '{}'::jsonb)) e where e.key = any (v_keep);
  select pg_catalog.jsonb_object_agg(e.key, e.value) into v_new
    from pg_catalog.jsonb_each(coalesce(p_new, '{}'::jsonb)) e where e.key = any (v_keep);
  insert into editorial.change_events (event_source, schema_name, table_name, row_id, operation,
                                       old_values_json, new_values_json, actor_id, actor_role, diff_summary)
  values ('db_trigger', 'account', 'data_subject_requests', p_id, p_operation, v_old, v_new,
          auth.uid(), 'admin', 'data-subject request (free text omitted)');
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin queue
-- ---------------------------------------------------------------------------

-- p_queue: 'complaints' or 'requests' (erasure and rectification; exports close themselves).
-- p_include_closed: also requests closed in the last 90 days.
create or replace function account.admin_dp_requests(p_queue text, p_include_closed boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
begin
  perform editorial.assert_admin_mfa();
  if p_queue not in ('complaints', 'requests') then
    raise exception 'invalid_queue' using errcode = '22023';
  end if;
  return coalesce((
    select pg_catalog.jsonb_agg(x.item order by x.sort_key, x.requested_at)
      from (
        select d.requested_at,
               case when d.status = 'closed' then 1 else 0 end as sort_key,
               pg_catalog.jsonb_build_object(
                 'id', d.id, 'reference', d.reference, 'kind', d.kind, 'channel', d.channel, 'status', d.status,
                 'requested_at', d.requested_at, 'acknowledge_by', d.acknowledge_by,
                 'acknowledged_at', d.acknowledged_at, 'due_by', coalesce(d.extended_until, d.due_by),
                 'extended_until', d.extended_until, 'extension_reason', d.extension_reason,
                 'responded_at', d.responded_at, 'completed_at', d.completed_at,
                 'contact_email', d.contact_email, 'details', d.details, 'outcome_note', d.outcome_note,
                 'has_account', d.user_id is not null,
                 'account_pending_deletion', exists (select 1 from account.users u
                                                      where u.id = d.user_id and u.status = 'pending_deletion'),
                 'ack_overdue', d.kind = 'complaint' and d.acknowledged_at is null and v_now > d.acknowledge_by,
                 'overdue', d.status <> 'closed' and d.responded_at is null
                            and v_now > coalesce(d.extended_until, d.due_by),
                 'due_soon', d.status <> 'closed' and d.responded_at is null
                             and coalesce(d.extended_until, d.due_by) between v_now and v_now + interval '7 days') as item
          from account.data_subject_requests d
         where (case when p_queue = 'complaints' then d.kind = 'complaint'
                     else d.kind in ('erasure', 'rectification') end)
           and (d.status <> 'closed'
                or (p_include_closed and coalesce(d.completed_at, d.responded_at, d.requested_at) > v_now - interval '90 days'))
      ) x), '[]'::jsonb);
end;
$$;

-- Logs a request or complaint received by email or post. Deadlines run from the date received.
create or replace function account.log_dp_request(
  p_kind text, p_channel text, p_received_on date, p_details text default null,
  p_contact_email text default null, p_account_email text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_at    timestamptz;
  v_user  uuid;
  v_kind  account.dsr_kind;
  v_row   account.data_subject_requests%rowtype;
begin
  perform editorial.assert_admin_mfa();
  if p_kind not in ('complaint', 'erasure', 'rectification') then
    raise exception 'invalid_kind: log a complaint, an erasure or a rectification request' using errcode = '22023';
  end if;
  if p_channel not in ('email', 'post') then
    raise exception 'invalid_channel: requests logged here arrive by email or post' using errcode = '22023';
  end if;
  if p_received_on is null or p_received_on > current_date or p_received_on < current_date - 30 then
    raise exception 'invalid_received_on: give the date it arrived, within the last 30 days' using errcode = '22023';
  end if;
  v_kind := p_kind::account.dsr_kind;
  if v_kind = 'complaint' and (p_details is null or pg_catalog.btrim(p_details) = '') then
    raise exception 'complaint_details_required' using errcode = '22023';
  end if;
  if v_kind <> 'complaint' and (nullif(pg_catalog.btrim(p_details), '') is not null
                                or nullif(pg_catalog.btrim(p_contact_email), '') is not null) then
    raise exception 'details_only_for_complaints: record the request without free text' using errcode = '22023';
  end if;
  if nullif(pg_catalog.btrim(p_account_email), '') is not null then
    select u.id into v_user from auth.users u join account.users a on a.id = u.id
     where pg_catalog.lower(u.email) = pg_catalog.lower(pg_catalog.btrim(p_account_email));
    if v_user is null then
      raise exception 'account_not_found: no account uses that email address' using errcode = '22023';
    end if;
  end if;
  -- Received at noon London time on that day, so deadlines do not shift with the time of logging.
  v_at := (p_received_on::timestamp + interval '12 hours') at time zone 'Europe/London';

  insert into account.data_subject_requests
    (user_id, kind, channel, status, requested_at, acknowledge_by, due_by, contact_email, details, handled_by, created_by)
  values
    (v_user, v_kind, p_channel, 'received', v_at,
     case when v_kind = 'complaint' then v_at + interval '30 days' end, v_at + interval '1 month',
     nullif(pg_catalog.btrim(p_contact_email), ''), nullif(pg_catalog.btrim(p_details), ''), v_actor, v_actor)
  returning * into v_row;
  perform account.log_dsr_change(v_row.id, 'insert', null, pg_catalog.to_jsonb(v_row));
  return v_row.reference;
exception
  when check_violation then
    raise exception 'invalid_request: the details, email address or dates are not valid' using errcode = '22023';
end;
$$;

-- Moves a request forward and records the outcome; optionally records an extension.
-- Status order: received → acknowledged → in_progress → responded → closed (no going back).
create or replace function account.update_dp_request(
  p_id uuid, p_status text, p_outcome_note text default null,
  p_extended_until date default null, p_extension_reason text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old   account.data_subject_requests%rowtype;
  v_new   account.data_subject_requests%rowtype;
  v_order text[] := array['received', 'acknowledged', 'in_progress', 'responded', 'closed'];
  v_note  text := nullif(pg_catalog.btrim(p_outcome_note), '');
  v_now   timestamptz := pg_catalog.now();
begin
  perform editorial.assert_admin_mfa();
  select * into v_old from account.data_subject_requests d where d.id = p_id for update;
  if not found or v_old.kind = 'export' then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  if not (p_status = any (v_order)) then
    raise exception 'invalid_status' using errcode = '22023';
  end if;
  if pg_catalog.array_position(v_order, p_status) < pg_catalog.array_position(v_order, v_old.status) then
    raise exception 'status_backwards: a request cannot move back to an earlier status' using errcode = '22023';
  end if;
  if p_status in ('responded', 'closed') and coalesce(v_note, v_old.outcome_note) is null then
    raise exception 'outcome_required: record what was done before responding or closing' using errcode = '22023';
  end if;
  if v_note is not null and pg_catalog.char_length(v_note) > 2000 then
    raise exception 'outcome_too_long' using errcode = '22023';
  end if;
  if p_extended_until is not null then
    if v_old.kind = 'complaint' then
      raise exception 'no_extension_for_complaints' using errcode = '22023';
    end if;
    if nullif(pg_catalog.btrim(p_extension_reason), '') is null then
      raise exception 'extension_reason_required' using errcode = '22023';
    end if;
    -- Art. 12(3): up to two further months.
    if p_extended_until <= v_old.due_by::date or p_extended_until > (v_old.requested_at + interval '3 months')::date then
      raise exception 'invalid_extension: extend beyond the current deadline and at most three months from receipt'
        using errcode = '22023';
    end if;
  end if;

  update account.data_subject_requests d
     set status = p_status,
         acknowledged_at = case when p_status <> 'received' then coalesce(d.acknowledged_at, v_now) else d.acknowledged_at end,
         responded_at = case when p_status in ('responded', 'closed') then coalesce(d.responded_at, v_now) else d.responded_at end,
         completed_at = case when p_status = 'closed' then coalesce(d.completed_at, v_now) else d.completed_at end,
         outcome_note = coalesce(v_note, d.outcome_note),
         extended_until = case when p_extended_until is not null
                               then ((p_extended_until::timestamp + interval '12 hours') at time zone 'Europe/London')
                               else d.extended_until end,
         extension_reason = case when p_extended_until is not null then pg_catalog.btrim(p_extension_reason)
                                 else d.extension_reason end,
         handled_by = auth.uid()
   where d.id = p_id
  returning * into v_new;
  perform account.log_dsr_change(p_id, case when v_new.status <> v_old.status then 'status_change' else 'update' end,
                                 pg_catalog.to_jsonb(v_old), pg_catalog.to_jsonb(v_new));
end;
$$;

-- Completes an open erasure request at once: the account and everything linked to it are erased
-- (the same steps as the end of the self-service grace window). Not for staff accounts.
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
  update account.data_subject_requests d
     set handled_by = auth.uid(), outcome_note = coalesce(d.outcome_note, 'Erased on request.')
   where d.id = p_request_id
  returning * into v_new;
  perform account.log_dsr_change(p_request_id, 'status_change', pg_catalog.to_jsonb(v_req), pg_catalog.to_jsonb(v_new));
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public wrappers and grants
-- ---------------------------------------------------------------------------
create or replace function public.request_erasure()
returns text language sql volatile security definer set search_path = ''
as $$ select account.request_erasure(); $$;

create or replace function public.admin_dp_requests(p_queue text, p_include_closed boolean default false)
returns jsonb language sql stable security definer set search_path = ''
as $$ select account.admin_dp_requests(p_queue, p_include_closed); $$;

create or replace function public.admin_log_dp_request(
  p_kind text, p_channel text, p_received_on date, p_details text default null,
  p_contact_email text default null, p_account_email text default null)
returns text language sql volatile security definer set search_path = ''
as $$ select account.log_dp_request(p_kind, p_channel, p_received_on, p_details, p_contact_email, p_account_email); $$;

create or replace function public.admin_update_dp_request(
  p_id uuid, p_status text, p_outcome_note text default null,
  p_extended_until date default null, p_extension_reason text default null)
returns void language sql volatile security definer set search_path = ''
as $$ select account.update_dp_request(p_id, p_status, p_outcome_note, p_extended_until, p_extension_reason); $$;

create or replace function public.admin_erase_on_request(p_request_id uuid)
returns boolean language sql volatile security definer set search_path = ''
as $$ select account.erase_on_request(p_request_id); $$;

revoke all on function account.request_erasure() from public, anon, authenticated;
revoke all on function account.log_dsr_change(uuid, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function account.admin_dp_requests(text, boolean) from public, anon, authenticated;
revoke all on function account.log_dp_request(text, text, date, text, text, text) from public, anon, authenticated;
revoke all on function account.update_dp_request(uuid, text, text, date, text) from public, anon, authenticated;
revoke all on function account.erase_on_request(uuid) from public, anon, authenticated;
revoke all on function public.request_erasure() from public, anon, authenticated;
revoke all on function public.admin_dp_requests(text, boolean) from public, anon, authenticated;
revoke all on function public.admin_log_dp_request(text, text, date, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_update_dp_request(uuid, text, text, date, text) from public, anon, authenticated;
revoke all on function public.admin_erase_on_request(uuid) from public, anon, authenticated;

grant execute on function public.request_erasure() to authenticated;
grant execute on function public.admin_dp_requests(text, boolean) to authenticated;
grant execute on function public.admin_log_dp_request(text, text, date, text, text, text) to authenticated;
grant execute on function public.admin_update_dp_request(uuid, text, text, date, text) to authenticated;
grant execute on function public.admin_erase_on_request(uuid) to authenticated;
