-- Data-protection requests of every kind, with an identity check, an owner, how the answer was sent
-- and a history (docs/compliance/rights-requests.md). Extends 20261220000001.
--
-- * New kinds: access, portability, restriction, objection. The privacy page takes them all.
-- * Nothing but a complaint can be answered, and nobody erased, before the identity check is decided.
-- * Free text only where the request cannot be understood without it. What a person sent to prove who
--   they are is never stored: only that it was checked, and how.
-- * The history comes from the permanent log, which holds status fields and staff IDs, no free text.

alter table account.data_subject_requests
  add column identity_status  text not null default 'not_checked'
    check (identity_status in ('not_checked', 'asked', 'confirmed', 'not_needed', 'failed')),
  add column identity_method  text null
    check (identity_method in ('signed_in', 'account_email', 'other')),
  add column owner_user_id    uuid null references account.users(id) on delete set null,
  add column response_channel text null
    check (response_channel in ('contact_address', 'account_email', 'post', 'profile_download', 'none'));

alter table account.data_subject_requests
  add constraint ck_dsr__identity_method check ((identity_status = 'confirmed') = (identity_method is not null)),
  drop constraint ck_dsr__free_text_only_for_complaints,
  add constraint ck_dsr__free_text_only_where_needed check (
    details is null or kind in ('complaint', 'rectification', 'restriction', 'objection'));

-- Erasure requests from the profile were made by someone signed in to that account.
update account.data_subject_requests
   set identity_status = 'confirmed', identity_method = 'signed_in'
 where kind = 'erasure' and channel in ('web_form', 'self_service');

-- ---------------------------------------------------------------------------
-- Asking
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
    (user_id, kind, channel, status, requested_at, acknowledged_at, due_by, created_by, identity_status, identity_method)
  values
    (v_uid, 'erasure', 'web_form', 'acknowledged', v_now, v_now, v_now + interval '1 month', v_uid, 'confirmed', 'signed_in')
  returning reference into v_ref;
  return v_ref;
end;
$$;

create or replace function account.submit_rights_request(
  p_kind text, p_details text default null, p_contact_email text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user  uuid;
  v_now   timestamptz := pg_catalog.now();
  v_text  text := nullif(pg_catalog.btrim(p_details), '');
  v_email text := nullif(pg_catalog.btrim(p_contact_email), '');
  v_ref   text;
begin
  if p_kind is null or p_kind not in ('access', 'portability', 'rectification', 'erasure', 'restriction', 'objection') then
    raise exception 'invalid_kind' using errcode = '22023';
  end if;
  select u.id into v_user from account.users u where u.id = auth.uid();
  if p_kind = 'erasure' and v_user is not null then
    return account.request_erasure();
  end if;
  if p_kind in ('rectification', 'restriction', 'objection') then
    if v_text is null or pg_catalog.char_length(v_text) not between 10 and 4000 then
      raise exception 'request_details_required' using errcode = '22023';
    end if;
  elsif v_text is not null then
    raise exception 'details_not_needed' using errcode = '22023';
  end if;
  if v_email is null and v_user is null then
    raise exception 'contact_email_required' using errcode = '22023';
  end if;
  if v_email is not null and (pg_catalog.char_length(v_email) > 254
                              or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception 'invalid_contact_email' using errcode = '22023';
  end if;
  if v_user is not null then
    if (select pg_catalog.count(*) from account.data_subject_requests d
         where d.user_id = v_user and d.kind not in ('complaint', 'export')
           and d.requested_at > v_now - interval '1 day') >= 5 then
      raise exception 'rate_limited: at most 5 requests per account per day' using errcode = '53400';
    end if;
  elsif (select pg_catalog.count(*) from account.data_subject_requests d
          where d.user_id is null and d.kind not in ('complaint', 'export') and d.channel = 'web_form'
            and d.requested_at > v_now - interval '1 hour') >= 60 then
    raise exception 'rate_limited: too many requests from visitors in the last hour' using errcode = '53400';
  end if;

  insert into account.data_subject_requests
    (user_id, kind, channel, status, requested_at, due_by, contact_email, details, created_by,
     identity_status, identity_method)
  values
    (v_user, p_kind::account.dsr_kind, 'web_form', 'received', v_now, v_now + interval '1 month', v_email, v_text, v_user,
     case when v_user is null then 'not_checked' else 'confirmed' end,
     case when v_user is not null then 'signed_in' end)
  returning reference into v_ref;
  return v_ref;
end;
$$;

-- ---------------------------------------------------------------------------
-- The log and the history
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
                         'due_by', 'extended_until', 'responded_at', 'completed_at', 'handled_by',
                         'identity_status', 'identity_method', 'owner_user_id', 'response_channel'];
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

-- What staff did with a request, oldest first. Only status fields are in the log.
create or replace function account.dp_request_history(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'at', c.occurred_at,
           'by', (select a.email from auth.users a where a.id = c.actor_id),
           'status', c.new_values_json ->> 'status', 'status_before', c.old_values_json ->> 'status',
           'identity', c.new_values_json ->> 'identity_status', 'identity_before', c.old_values_json ->> 'identity_status',
           'owner_changed', (c.new_values_json ->> 'owner_user_id') is distinct from (c.old_values_json ->> 'owner_user_id'),
           'extended', (c.new_values_json ->> 'extended_until') is distinct from (c.old_values_json ->> 'extended_until'))
         order by c.occurred_at, c.id), '[]'::jsonb)
    from editorial.change_events c
   where c.schema_name = 'account' and c.table_name = 'data_subject_requests' and c.row_id = p_id;
$$;

-- ---------------------------------------------------------------------------
-- The admin queue
-- ---------------------------------------------------------------------------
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
                 'identity_status', d.identity_status, 'identity_method', d.identity_method,
                 'response_channel', d.response_channel,
                 'owner_email', (select a.email from auth.users a where a.id = d.owner_user_id),
                 'mine', d.owner_user_id is not distinct from auth.uid(),
                 'history', account.dp_request_history(d.id),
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
                     else d.kind not in ('complaint', 'export') end)
           and (d.status <> 'closed'
                or (p_include_closed and coalesce(d.completed_at, d.responded_at, d.requested_at) > v_now - interval '90 days'))
      ) x), '[]'::jsonb);
end;
$$;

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
  if p_kind is null or p_kind not in ('complaint', 'access', 'portability', 'rectification', 'erasure', 'restriction', 'objection') then
    raise exception 'invalid_kind: choose what kind of request it is' using errcode = '22023';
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
  if p_kind in ('access', 'portability', 'erasure') and nullif(pg_catalog.btrim(p_details), '') is not null then
    raise exception 'details_not_needed: record this kind of request without free text' using errcode = '22023';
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

-- Who is dealing with a request, and whether we know who asked. p_owner: 'me', 'nobody' or null (no change).
create or replace function account.handle_dp_request(
  p_id uuid, p_identity text, p_identity_method text default null, p_owner text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old account.data_subject_requests%rowtype;
  v_new account.data_subject_requests%rowtype;
begin
  perform editorial.assert_admin_mfa();
  select * into v_old from account.data_subject_requests d where d.id = p_id for update;
  if not found or v_old.kind = 'export' or v_old.status = 'closed' then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  if p_identity is null or p_identity not in ('not_checked', 'asked', 'confirmed', 'not_needed', 'failed') then
    raise exception 'invalid_identity' using errcode = '22023';
  end if;
  if p_identity = 'confirmed' and coalesce(p_identity_method, '') not in ('signed_in', 'account_email', 'other') then
    raise exception 'identity_method_required: record how it was confirmed' using errcode = '22023';
  end if;
  if p_owner is not null and p_owner not in ('me', 'nobody') then
    raise exception 'invalid_owner' using errcode = '22023';
  end if;
  update account.data_subject_requests d
     set identity_status = p_identity,
         identity_method = case when p_identity = 'confirmed' then p_identity_method end,
         owner_user_id = case p_owner when 'me' then auth.uid() when 'nobody' then null else d.owner_user_id end,
         handled_by = auth.uid()
   where d.id = p_id
  returning * into v_new;
  perform account.log_dsr_change(p_id, 'update', pg_catalog.to_jsonb(v_old), pg_catalog.to_jsonb(v_new));
end;
$$;

drop function public.admin_update_dp_request(uuid, text, text, date, text);
drop function account.update_dp_request(uuid, text, text, date, text);
create or replace function account.update_dp_request(
  p_id uuid, p_status text, p_outcome_note text default null,
  p_extended_until date default null, p_extension_reason text default null,
  p_response_channel text default null)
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
  -- Nobody's data is sent, changed or erased for a stranger. Complaints need no identity check.
  if p_status in ('responded', 'closed') and v_old.kind <> 'complaint'
     and v_old.identity_status in ('not_checked', 'asked') then
    raise exception 'identity_not_decided: record the identity check first' using errcode = '22023';
  end if;
  if p_response_channel is not null
     and p_response_channel not in ('contact_address', 'account_email', 'post', 'profile_download', 'none') then
    raise exception 'invalid_response_channel' using errcode = '22023';
  end if;
  if p_status in ('responded', 'closed') and coalesce(p_response_channel, v_old.response_channel) is null then
    raise exception 'response_channel_required: record how the answer was sent' using errcode = '22023';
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
         response_channel = coalesce(p_response_channel, d.response_channel),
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
  if exists (select 1 from editorial.staff_roles s where s.user_id = v_req.user_id) then
    raise exception 'former_staff_account: the role is part of the publishing record' using errcode = '42501';
  end if;
  if v_req.identity_status not in ('confirmed', 'not_needed') then
    raise exception 'identity_not_decided: record the identity check first' using errcode = '22023';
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

-- ---------------------------------------------------------------------------
-- Public wrappers and grants
-- ---------------------------------------------------------------------------
create or replace function public.submit_rights_request(
  p_kind text, p_details text default null, p_contact_email text default null)
returns text language sql volatile security definer set search_path = ''
as $$ select account.submit_rights_request(p_kind, p_details, p_contact_email); $$;

create or replace function public.admin_handle_dp_request(
  p_id uuid, p_identity text, p_identity_method text default null, p_owner text default null)
returns void language sql volatile security definer set search_path = ''
as $$ select account.handle_dp_request(p_id, p_identity, p_identity_method, p_owner); $$;

create or replace function public.admin_update_dp_request(
  p_id uuid, p_status text, p_outcome_note text default null,
  p_extended_until date default null, p_extension_reason text default null,
  p_response_channel text default null)
returns void language sql volatile security definer set search_path = ''
as $$ select account.update_dp_request(p_id, p_status, p_outcome_note, p_extended_until, p_extension_reason, p_response_channel); $$;

revoke all on function
  account.submit_rights_request(text, text, text), account.dp_request_history(uuid),
  account.handle_dp_request(uuid, text, text, text),
  account.update_dp_request(uuid, text, text, date, text, text),
  public.submit_rights_request(text, text, text), public.admin_handle_dp_request(uuid, text, text, text),
  public.admin_update_dp_request(uuid, text, text, date, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_rights_request(text, text, text) to anon, authenticated;
grant execute on function
  public.admin_handle_dp_request(uuid, text, text, text),
  public.admin_update_dp_request(uuid, text, text, date, text, text)
  to authenticated;
