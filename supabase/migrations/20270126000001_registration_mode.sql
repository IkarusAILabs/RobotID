-- Who can open an account: the registration mode (docs/compliance/baseline.md, phase 0.1).
--
-- The website is not the only way in: anyone can call Supabase Auth directly with the public key.
-- So the rule is a trigger on auth.users, which every new account passes through, and the pages
-- only explain it. It runs on INSERT only: signing in to an existing account is not affected, and
-- no account or permission is changed by this migration.
--
--   disabled    nobody can open an account
--   restricted  only an address an admin has invited (the default, and what applies if the
--               setting is ever missing)
--   public      any adult, as before
--
-- Local development and CI seed the mode to public (supabase/seed.sql); hosted projects never
-- load the seed, so they start restricted.

-- ---------------------------------------------------------------------------
-- The setting, and a log of every change to any policy parameter
-- ---------------------------------------------------------------------------
alter table editorial.policy_parameters
  add constraint ck_policy_parameters__registration_mode check (
    key <> 'registration_mode'
    or (jsonb_typeof(value_json) = 'string' and value_json #>> '{}' in ('disabled', 'restricted', 'public')));

-- change_events.row_id is a uuid and this table has a text key, so the key is hashed into one;
-- the key itself is in the logged values.
create or replace function editorial.record_parameter_change()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.value_json = old.value_json and new.rationale = old.rationale then
    return null;
  end if;
  insert into editorial.change_events (
    event_source, schema_name, table_name, row_id, operation, changed_columns,
    old_values_json, new_values_json, actor_id, actor_role)
  values (
    'db_trigger', 'editorial', 'policy_parameters',
    pg_catalog.md5('policy_parameters:' || new.key)::uuid, pg_catalog.lower(tg_op),
    case when tg_op = 'UPDATE' then array['value_json', 'rationale'] end,
    case when tg_op = 'UPDATE' then
      pg_catalog.jsonb_build_object('key', old.key, 'value_json', old.value_json, 'rationale', old.rationale) end,
    pg_catalog.jsonb_build_object('key', new.key, 'value_json', new.value_json, 'rationale', new.rationale),
    util.actor_id(), coalesce(auth.role(), current_user::text));
  return null;
end;
$$;
revoke all on function editorial.record_parameter_change() from public, anon, authenticated;

create trigger tg_policy_parameters__change_event
  after insert or update on editorial.policy_parameters
  for each row execute function editorial.record_parameter_change();

insert into editorial.policy_parameters (key, value_json, rationale, source_ref) values
  ('registration_mode', '"restricted"'::jsonb,
   'Accounts are by invitation until the release gates for public registration are closed.',
   'docs/compliance/baseline.md');

-- ---------------------------------------------------------------------------
-- Invitations. An email address is personal data, so the row is deleted as soon as it is used or
-- withdrawn, and the log records that an invitation was made or withdrawn, never the address.
-- ---------------------------------------------------------------------------
create table account.registration_invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique
                check (email = pg_catalog.lower(pg_catalog.btrim(email)) and char_length(email) between 5 and 254),
  invited_by  uuid null references account.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '14 days',
  constraint ck_registration_invites__expiry check (expires_at > created_at)
);
comment on table account.registration_invites is
  'Addresses an admin has invited while registration is restricted. Deleted when used or withdrawn.';
create index ix_registration_invites__invited_by on account.registration_invites (invited_by);
alter table account.registration_invites enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table account.registration_invites force row level security;
  end if;
end
$$;
revoke all on account.registration_invites from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The rule
-- ---------------------------------------------------------------------------
create or replace function account.registration_mode()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.value_json #>> '{}' from editorial.policy_parameters p where p.key = 'registration_mode'),
    'restricted');
$$;

create or replace function account.check_registration()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_mode text := account.registration_mode();
begin
  if v_mode = 'public' then
    return new;
  end if;
  if v_mode = 'disabled' then
    raise exception 'registration_closed: new accounts cannot be opened' using errcode = 'P0001';
  end if;
  -- Restricted. An anonymous session is an account too, and has no address to invite.
  if not coalesce((pg_catalog.to_jsonb(new) ->> 'is_anonymous')::boolean, false) then
    -- If a later step refuses the sign-up, the whole transaction is undone and the invitation stays.
    delete from account.registration_invites i
     where i.email = pg_catalog.lower(pg_catalog.btrim(new.email))
       and i.expires_at > pg_catalog.now();
    if found then
      return new;
    end if;
  end if;
  -- The message must not repeat the address.
  raise exception 'registration_invite_required: new accounts are by invitation' using errcode = 'P0001';
end;
$$;

create trigger tg_auth_users__check_registration
  before insert on auth.users
  for each row execute function account.check_registration();

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
create or replace function public.registration_mode()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select account.registration_mode();
$$;

create or replace function public.admin_registration()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_admin_mfa();
  return pg_catalog.jsonb_build_object(
    'mode', account.registration_mode(),
    'reason', (select p.rationale from editorial.policy_parameters p where p.key = 'registration_mode'),
    'changed_at', (select p.updated_at from editorial.policy_parameters p where p.key = 'registration_mode'),
    'invites', coalesce(
      (select pg_catalog.jsonb_agg(
                pg_catalog.jsonb_build_object('id', i.id, 'email', i.email, 'created_at', i.created_at,
                                              'expires_at', i.expires_at,
                                              'expired', i.expires_at <= pg_catalog.now())
                order by i.created_at desc, i.id)
         from account.registration_invites i),
      '[]'::jsonb));
end;
$$;

create or replace function public.admin_set_registration_mode(p_mode text, p_reason text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  perform editorial.assert_admin_mfa();
  if p_mode is null or p_mode not in ('disabled', 'restricted', 'public') then
    raise exception 'invalid_mode: choose disabled, restricted or public' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_reason) not between 10 and 500 then
    raise exception 'reason_required: give a reason of 10 to 500 characters' using errcode = '22023';
  end if;
  insert into editorial.policy_parameters (key, value_json, rationale, source_ref)
  values ('registration_mode', pg_catalog.to_jsonb(p_mode), v_reason, 'Studio: registration')
  on conflict (key) do update
    set value_json = excluded.value_json, rationale = excluded.rationale, source_ref = excluded.source_ref;
  return account.registration_mode();
end;
$$;

create or replace function account.record_invite_event(p_invite_id uuid, p_operation text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into editorial.change_events (
    event_source, schema_name, table_name, row_id, operation, actor_id, actor_role)
  values ('db_trigger', 'account', 'registration_invites', p_invite_id, p_operation,
          util.actor_id(), coalesce(auth.role(), current_user::text));
$$;

create or replace function public.admin_invite_reader(p_email text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_email, '')));
  v_id    uuid;
begin
  perform editorial.assert_admin_mfa();
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or pg_catalog.char_length(v_email) > 254 then
    raise exception 'invalid_email: enter one email address' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users u where pg_catalog.lower(u.email) = v_email) then
    raise exception 'account_exists: that address already has an account' using errcode = 'P0001';
  end if;
  -- Inviting the same address again starts its fourteen days afresh.
  insert into account.registration_invites (email, invited_by)
  values (v_email, auth.uid())
  on conflict (email) do update
    set invited_by = excluded.invited_by, created_at = excluded.created_at, expires_at = excluded.expires_at
  returning id into v_id;
  perform account.record_invite_event(v_id, 'insert');
  return v_id;
end;
$$;

create or replace function public.admin_withdraw_invite(p_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_admin_mfa();
  delete from account.registration_invites i where i.id = p_id;
  if not found then
    return false;
  end if;
  perform account.record_invite_event(p_id, 'delete');
  return true;
end;
$$;

revoke all on function
  account.registration_mode(), account.check_registration(), account.record_invite_event(uuid, text),
  public.registration_mode(), public.admin_registration(), public.admin_set_registration_mode(text, text),
  public.admin_invite_reader(text), public.admin_withdraw_invite(uuid)
  from public, anon, authenticated;
grant execute on function public.registration_mode() to anon, authenticated;
grant execute on function
  public.admin_registration(), public.admin_set_registration_mode(text, text),
  public.admin_invite_reader(text), public.admin_withdraw_invite(uuid)
  to authenticated;
