-- Companies, their members and invitations (ADR-019). Reachable only while marketplace_mode is
-- preview or on (ADR-018); it is off by default, so this changes nothing for anyone yet.
--
-- * A person who may set up a company names it and becomes its owner. In preview that needs an
--   invitation from an admin; with the mode on, any active account may.
-- * Members are contributors, admins or owners, per company. What each may do is in ADR-019.
-- * Every company keeps an owner. Whatever gives, changes or removes admin or owner rights, and
--   deleting a company, needs an owner who has used the authenticator app (aal2).
-- * Invited addresses are deleted when used, declined or withdrawn, and expired ones every night,
--   whatever the mode is. The log says that it happened, never the address.
-- * No client role can write to these tables; every change is a function below.

create type marketplace.company_role as enum ('contributor', 'admin', 'owner');
grant usage on type marketplace.company_role to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table marketplace.companies (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (char_length(name) between 2 and 120),
  legal_name           text null check (char_length(legal_name) between 1 and 200),
  registration_number  text null check (char_length(registration_number) between 1 and 40),
  summary              text null check (char_length(summary) between 1 and 300),
  description          text null check (char_length(description) between 1 and 4000),
  website_url          text null check (website_url ~ '^https://' and char_length(website_url) <= 300),
  contact_email        text null check (char_length(contact_email) between 5 and 254),
  country_code         text not null check (country_code ~ '^[A-Z]{2}$'),
  town                 text null check (char_length(town) between 1 and 100),
  -- no_owner: the last owner's account was erased. Nobody can use the company.
  status               text not null default 'active' check (status in ('active', 'no_owner')),
  -- Counts saves, so that two people editing at once cannot overwrite each other unseen.
  revision             int not null default 1 check (revision >= 1),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
comment on table marketplace.companies is
  'Companies on the marketplace, as they describe themselves. RobotID has not checked any of it.';

create table marketplace.company_members (
  company_id  uuid not null references marketplace.companies(id) on delete cascade,
  user_id     uuid not null references account.users(id) on delete cascade,
  role        marketplace.company_role not null,
  created_at  timestamptz not null default now(),
  constraint pk_company_members primary key (company_id, user_id)
);
create index ix_company_members__user on marketplace.company_members (user_id);

create table marketplace.company_invites (
  id          uuid primary key default gen_random_uuid(),
  -- Null: an admin's invitation to set up a new company.
  company_id  uuid null references marketplace.companies(id) on delete cascade,
  email       text not null
                check (email = pg_catalog.lower(pg_catalog.btrim(email)) and char_length(email) between 5 and 254),
  role        marketplace.company_role null,
  invited_by  uuid null references account.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '14 days',
  constraint uq_company_invites__company_email unique nulls not distinct (company_id, email),
  constraint ck_company_invites__role check (
    (company_id is null and role is null)
    or (company_id is not null and role is not null and role <> 'owner')),
  constraint ck_company_invites__expiry check (expires_at > created_at)
);
comment on table marketplace.company_invites is
  'Invited addresses. Deleted when used, declined or withdrawn, and expired ones every night.';
create index ix_company_invites__email on marketplace.company_invites (email);
create index ix_company_invites__invited_by on marketplace.company_invites (invited_by);

alter table marketplace.companies enable row level security;
alter table marketplace.company_members enable row level security;
alter table marketplace.company_invites enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.companies force row level security;
    alter table marketplace.company_members force row level security;
    alter table marketplace.company_invites force row level security;
  end if;
end
$$;
revoke all on table marketplace.companies, marketplace.company_members, marketplace.company_invites
  from public, anon, authenticated;
-- Invitations hold addresses of people who have not agreed to anything: no direct reading at all.
grant select on table marketplace.companies, marketplace.company_members to authenticated;

alter table marketplace.audit_events drop constraint ck_audit_events__event;
alter table marketplace.audit_events add constraint ck_audit_events__event check (event in (
  'mode_changed',
  'founder_invited', 'founder_invite_withdrawn', 'founder_invite_declined',
  'company_created', 'company_updated', 'company_deleted', 'company_lost_owner',
  'member_invited', 'invite_withdrawn', 'invite_declined', 'member_joined',
  'role_changed', 'member_removed', 'member_left'));

-- ---------------------------------------------------------------------------
-- Who may do what. has_company_role is the only check of company rights.
-- ---------------------------------------------------------------------------
create or replace function util.has_company_role(p_company_id uuid, p_min marketplace.company_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select marketplace.mode() <> 'off'
     and util.is_active_learner()
     and exists (
       select 1
         from marketplace.company_members m
         join marketplace.companies c on c.id = m.company_id
        where m.company_id = p_company_id
          and m.user_id = auth.uid()
          and m.role >= p_min
          and c.status = 'active');
$$;

-- Marketplace staff, except for a company they belong to.
create or replace function util.can_review_company(p_company_id uuid, p_capability editorial.staff_capability)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select util.has_marketplace_capability(p_capability)
     and not exists (select 1 from marketplace.company_members m
                      where m.company_id = p_company_id and m.user_id = auth.uid());
$$;

create policy companies_select_members on marketplace.companies
  for select to authenticated using (util.has_company_role(id, 'contributor'));
create policy companies_select_marketplace_staff on marketplace.companies
  for select to authenticated
  using (util.can_review_company(id, 'marketplace_moderation') or util.can_review_company(id, 'evidence_review'));
create policy company_members_select_members on marketplace.company_members
  for select to authenticated using (util.has_company_role(company_id, 'contributor'));
-- The log follows the same rule: nobody reads, as staff, the log of a company they belong to. Events
-- without a company, such as the switch, need the capability only.
drop policy audit_events_select_marketplace_staff on marketplace.audit_events;
create policy audit_events_select_marketplace_staff on marketplace.audit_events
  for select to authenticated
  using (util.can_review_company(company_id, 'marketplace_moderation')
      or util.can_review_company(company_id, 'evidence_review'));
create policy audit_events_select_company_admins on marketplace.audit_events
  for select to authenticated using (company_id is not null and util.has_company_role(company_id, 'admin'));

-- The message is the same whether the company does not exist, is closed or belongs to someone else.
create or replace function marketplace.assert_company_role(
  p_company_id uuid, p_min marketplace.company_role, p_mfa boolean)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not util.has_company_role(p_company_id, p_min) then
    raise exception 'not_authorised: you cannot do this for that company' using errcode = '42501';
  end if;
  if p_mfa and coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'mfa_required: use your authenticator app first' using errcode = '42501';
  end if;
end;
$$;

-- One order for everybody: accounts first, then the company. Erasing an account locks its row and
-- then its companies, and the log refers to accounts, so the other order could deadlock.
create or replace function marketplace.lock_rows(p_company_id uuid, p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform 1 from account.users u where u.id in (auth.uid(), p_user_id) order by u.id for key share;
  perform 1 from marketplace.companies c where c.id = p_company_id for update;
end;
$$;

-- Serialises every change to one company, then checks again: another owner may have just changed the
-- caller's role. p_user_id is the member the change is about, if any.
create or replace function marketplace.lock_company(
  p_company_id uuid, p_min marketplace.company_role, p_mfa boolean, p_user_id uuid default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_company_role(p_company_id, p_min, p_mfa);
  perform marketplace.lock_rows(p_company_id, p_user_id);
  perform marketplace.assert_company_role(p_company_id, p_min, p_mfa);
end;
$$;

-- The caller's sign-in address, once confirmed: an invitation is matched to it.
create or replace function marketplace.my_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(pg_catalog.lower(pg_catalog.btrim(u.email)), '')
    from auth.users u
   where u.id = auth.uid() and u.email_confirmed_at is not null;
$$;

create or replace function marketplace.workspace_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select util.is_active_learner()
     and case marketplace.mode()
           when 'on' then true
           when 'preview' then
             exists (select 1 from marketplace.company_members m where m.user_id = auth.uid())
             or exists (select 1 from marketplace.company_invites i
                         where i.email = marketplace.my_email() and i.expires_at > pg_catalog.now())
           else false
         end;
$$;

-- Another owner who can still sign in. One who has asked for deletion does not count.
create or replace function marketplace.has_other_owner(p_company_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from marketplace.company_members m
      join account.users u on u.id = m.user_id
     where m.company_id = p_company_id and m.role = 'owner' and m.user_id <> p_user_id
       and u.status = 'active');
$$;

-- ---------------------------------------------------------------------------
-- Checking what people type. Plain text only; the error names the field, never the value.
-- ---------------------------------------------------------------------------
create or replace function marketplace.clean_line(p_value text, p_field text, p_max int)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := nullif(pg_catalog.btrim(pg_catalog.regexp_replace(coalesce(p_value, ''), '[[:space:]]+', ' ', 'g')), '');
begin
  if pg_catalog.char_length(v) > p_max or v ~ '[[:cntrl:]]' then
    raise exception 'invalid_%: too long, or not plain text', p_field using errcode = '22023';
  end if;
  return v;
end;
$$;

create or replace function marketplace.clean_email(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := nullif(pg_catalog.lower(pg_catalog.btrim(coalesce(p_value, ''))), '');
begin
  if v !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or pg_catalog.char_length(v) > 254 then
    raise exception 'invalid_email: enter one email address' using errcode = '22023';
  end if;
  return v;
end;
$$;

create or replace function marketplace.clean_name(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := marketplace.clean_line(p_value, 'name', 120);
begin
  if v is null or pg_catalog.char_length(v) < 2 then
    raise exception 'invalid_name: enter the company name' using errcode = '22023';
  end if;
  return v;
end;
$$;

create or replace function marketplace.clean_country(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_value, '')));
begin
  if v !~ '^[A-Z]{2}$' then
    raise exception 'invalid_country_code: choose a country' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- The caller's companies and invitations
-- ---------------------------------------------------------------------------
create or replace function public.my_workspace()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not marketplace.workspace_open() then
    return pg_catalog.jsonb_build_object('open', false);
  end if;
  v_email := marketplace.my_email();
  return pg_catalog.jsonb_build_object(
    'open', true,
    'can_create', marketplace.mode() = 'on' or exists (
      select 1 from marketplace.company_invites i
       where i.company_id is null and i.email = v_email and i.expires_at > pg_catalog.now()),
    'companies', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', c.id, 'name', c.name, 'status', c.status, 'role', m.role,
               'only_owner', m.role = 'owner' and not marketplace.has_other_owner(c.id, v_uid))
             order by pg_catalog.lower(c.name), c.id)
        from marketplace.company_members m
        join marketplace.companies c on c.id = m.company_id
       where m.user_id = v_uid), '[]'::jsonb),
    'invites', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', i.id, 'company', c.name, 'role', i.role, 'expires_at', i.expires_at)
             order by i.created_at, i.id)
        from marketplace.company_invites i
        join marketplace.companies c on c.id = i.company_id and c.status = 'active'
       where i.email = v_email and i.expires_at > pg_catalog.now()), '[]'::jsonb));
end;
$$;

create or replace function public.company_workspace(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_role  marketplace.company_role;
  v_admin boolean;
begin
  perform marketplace.assert_company_role(p_company_id, 'contributor', false);
  select m.role into v_role
    from marketplace.company_members m where m.company_id = p_company_id and m.user_id = v_uid;
  v_admin := v_role >= 'admin';
  return pg_catalog.jsonb_build_object(
    'company', (
      select pg_catalog.jsonb_build_object(
               'id', c.id, 'name', c.name, 'legal_name', c.legal_name,
               'registration_number', c.registration_number, 'summary', c.summary,
               'description', c.description, 'website_url', c.website_url,
               'contact_email', c.contact_email, 'country_code', c.country_code, 'town', c.town,
               'revision', c.revision, 'updated_at', c.updated_at)
        from marketplace.companies c where c.id = p_company_id),
    'role', v_role,
    'members', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'user_id', m.user_id, 'email', u.email, 'role', m.role, 'since', m.created_at,
               'me', m.user_id = v_uid)
             order by m.role desc, pg_catalog.lower(u.email), m.user_id)
        from marketplace.company_members m
        join auth.users u on u.id = m.user_id
       where m.company_id = p_company_id), '[]'::jsonb),
    'invites', case when v_admin then coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', i.id, 'email', i.email, 'role', i.role, 'expires_at', i.expires_at,
               'expired', i.expires_at <= pg_catalog.now())
             order by i.created_at desc, i.id)
        from marketplace.company_invites i where i.company_id = p_company_id), '[]'::jsonb) end,
    -- People who have left are not named any more.
    'history', case when v_admin then coalesce((
      select pg_catalog.jsonb_agg(h.item order by h.id desc)
        from (select e.id, pg_catalog.jsonb_build_object(
                       'id', e.id, 'at', e.occurred_at, 'event', e.event,
                       'from', e.from_code, 'to', e.to_code,
                       'actor', (select u.email from marketplace.company_members m
                                   join auth.users u on u.id = m.user_id
                                  where m.company_id = p_company_id and m.user_id = e.actor_id),
                       'subject', (select u.email from marketplace.company_members m
                                     join auth.users u on u.id = m.user_id
                                    where m.company_id = p_company_id and m.user_id = e.subject_user_id)) as item
                from marketplace.audit_events e
               where e.company_id = p_company_id
               order by e.id desc
               limit 50) h), '[]'::jsonb) end);
end;
$$;

-- ---------------------------------------------------------------------------
-- Creating, changing and deleting a company
-- ---------------------------------------------------------------------------
create or replace function public.create_company(p_name text, p_country_code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_name    text;
  v_country text;
  v_id      uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not marketplace.workspace_open() then
    raise exception 'not_authorised: the workspace is not open to you' using errcode = '42501';
  end if;
  v_name := marketplace.clean_name(p_name);
  v_country := marketplace.clean_country(p_country_code);

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.create:' || v_uid::text));
  if (select count(*) from marketplace.company_members m where m.user_id = v_uid and m.role = 'owner') >= 5 then
    raise exception 'too_many_companies: one person can own five companies' using errcode = 'P0001';
  end if;
  -- An invitation is used up even when the mode is on, so that the address does not stay behind.
  delete from marketplace.company_invites i
   where i.company_id is null and i.email = marketplace.my_email() and i.expires_at > pg_catalog.now();
  if not found and marketplace.mode() <> 'on' then
    raise exception 'company_invite_required: setting up a company is by invitation' using errcode = '42501';
  end if;

  insert into marketplace.companies (name, country_code) values (v_name, v_country) returning id into v_id;
  insert into marketplace.company_members (company_id, user_id, role) values (v_id, v_uid, 'owner');
  perform marketplace.record_event('company_created', v_id, null, null, null);
  return v_id;
end;
$$;

-- An empty text clears a field. p_revision is the one the form was loaded with.
create or replace function public.update_company(
  p_company_id uuid, p_revision int, p_name text, p_legal_name text, p_registration_number text,
  p_summary text, p_description text, p_website_url text, p_contact_email text,
  p_country_code text, p_town text)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name     text;
  v_legal    text;
  v_number   text;
  v_summary  text;
  v_text     text := nullif(pg_catalog.btrim(pg_catalog.replace(coalesce(p_description, ''), E'\r\n', E'\n'), E' \t\n'), '');
  v_url      text;
  v_email    text;
  v_country  text;
  v_town     text;
  v_revision int;
begin
  perform marketplace.lock_company(p_company_id, 'admin', false);
  v_name := marketplace.clean_name(p_name);
  v_legal := marketplace.clean_line(p_legal_name, 'legal_name', 200);
  v_number := marketplace.clean_line(p_registration_number, 'registration_number', 40);
  v_summary := marketplace.clean_line(p_summary, 'summary', 300);
  v_url := marketplace.clean_line(p_website_url, 'website_url', 300);
  v_email := marketplace.clean_email(p_contact_email);
  v_country := marketplace.clean_country(p_country_code);
  v_town := marketplace.clean_line(p_town, 'town', 100);
  if pg_catalog.char_length(v_text) > 4000
     or pg_catalog.translate(v_text, E'\n\t', '') ~ '[[:cntrl:]]' then
    raise exception 'invalid_description: too long, or not plain text' using errcode = '22023';
  end if;
  -- https only, a host with a dot, and no sign-in name or quote marks in the address.
  if v_url !~ '^https://[^[:space:]/?#@<>"]+[.][^[:space:]/?#@<>".]+([/?#][^[:space:]<>"]*)?$' then
    raise exception 'invalid_website_url: enter an address that starts with https://' using errcode = '22023';
  end if;

  update marketplace.companies c
     set name = v_name, legal_name = v_legal, registration_number = v_number, summary = v_summary,
         description = v_text, website_url = v_url, contact_email = v_email,
         country_code = v_country, town = v_town,
         revision = c.revision + 1, updated_at = pg_catalog.now()
   where c.id = p_company_id and c.revision = p_revision
  returning c.revision into v_revision;
  if not found then
    raise exception 'stale: somebody else has changed this since you opened it' using errcode = 'P0001';
  end if;
  perform marketplace.record_event('company_updated', p_company_id, null, null, null);
  return v_revision;
end;
$$;

-- Nothing is published yet, so a company can go completely. The log keeps its ID and the date.
create or replace function public.delete_company(p_company_id uuid, p_name text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform marketplace.lock_company(p_company_id, 'owner', true);
  if not exists (select 1 from marketplace.companies c
                  where c.id = p_company_id and c.name = pg_catalog.btrim(coalesce(p_name, ''))) then
    raise exception 'name_mismatch: type the company name exactly' using errcode = '22023';
  end if;
  perform marketplace.record_event('company_deleted', p_company_id, null, null, null);
  delete from marketplace.companies c where c.id = p_company_id;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Invitations. The answer never says whether an address has an account.
-- ---------------------------------------------------------------------------
create or replace function public.invite_company_member(p_company_id uuid, p_email text, p_role text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_role  marketplace.company_role;
  v_id    uuid;
begin
  if p_role is null or p_role not in ('contributor', 'admin') then
    raise exception 'invalid_role: invite a contributor or an admin' using errcode = '22023';
  end if;
  v_role := p_role::marketplace.company_role;
  if v_role = 'admin' then
    perform marketplace.lock_company(p_company_id, 'owner', true);
  else
    perform marketplace.lock_company(p_company_id, 'admin', false);
  end if;
  v_email := marketplace.clean_email(p_email);
  if v_email is null then
    raise exception 'invalid_email: enter one email address' using errcode = '22023';
  end if;
  if exists (select 1 from marketplace.company_members m join auth.users u on u.id = m.user_id
              where m.company_id = p_company_id and pg_catalog.lower(u.email) = v_email) then
    raise exception 'already_member: that person is a member already' using errcode = 'P0001';
  end if;
  delete from marketplace.company_invites i
   where i.company_id = p_company_id and i.expires_at <= pg_catalog.now();
  -- Inviting an address again starts its fourteen days afresh. Replacing an invitation for an admin
  -- needs the same rights as making one.
  if exists (select 1 from marketplace.company_invites i
              where i.company_id = p_company_id and i.email = v_email and i.role = 'admin') then
    perform marketplace.assert_company_role(p_company_id, 'owner', true);
  end if;
  if (select count(*) from marketplace.company_invites i
       where i.company_id = p_company_id and i.email <> v_email) >= 20 then
    raise exception 'too_many_invites: twenty invitations are open already' using errcode = 'P0001';
  end if;
  insert into marketplace.company_invites (company_id, email, role, invited_by)
  values (p_company_id, v_email, v_role, auth.uid())
  on conflict (company_id, email) do update
    set role = excluded.role, invited_by = excluded.invited_by,
        created_at = excluded.created_at, expires_at = excluded.expires_at
  returning id into v_id;
  perform marketplace.record_event('member_invited', p_company_id, null, null, p_role);
  return v_id;
end;
$$;

create or replace function public.withdraw_company_invite(p_invite_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid;
  v_role    marketplace.company_role;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  select i.company_id into v_company
    from marketplace.company_invites i
   where i.id = p_invite_id and i.company_id is not null and util.has_company_role(i.company_id, 'admin');
  if not found then
    return false;
  end if;
  perform marketplace.lock_company(v_company, 'admin', false);
  -- Read again under the lock: an owner may have just turned it into an invitation for an admin.
  select i.role into v_role from marketplace.company_invites i where i.id = p_invite_id;
  if not found then
    return false;
  end if;
  if v_role = 'admin' then
    perform marketplace.assert_company_role(v_company, 'owner', true);
  end if;
  delete from marketplace.company_invites i where i.id = p_invite_id;
  if not found then
    return false;
  end if;
  perform marketplace.record_event('invite_withdrawn', v_company, null, null, v_role::text);
  return true;
end;
$$;

-- Accepts or declines an invitation sent to the caller's own address. Returns the company joined.
create or replace function public.answer_company_invite(p_invite_id uuid, p_accept boolean)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_email   text;
  v_company uuid;
  v_role    marketplace.company_role;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_accept is null then
    raise exception 'invalid_answer: accept or decline' using errcode = '22023';
  end if;
  if not marketplace.workspace_open() then
    raise exception 'not_authorised: the workspace is not open to you' using errcode = '42501';
  end if;
  v_email := marketplace.my_email();
  select i.company_id into v_company
    from marketplace.company_invites i where i.id = p_invite_id and i.email = v_email;
  -- The account, the company, then the invitation: the same order as every other function here.
  perform marketplace.lock_rows(v_company, v_uid);
  delete from marketplace.company_invites i
   where i.id = p_invite_id and i.email = v_email and i.expires_at > pg_catalog.now()
     and (i.company_id is null
          or exists (select 1 from marketplace.companies c where c.id = i.company_id and c.status = 'active'))
     and (i.company_id is not null or not p_accept)
  returning i.company_id, i.role into v_company, v_role;
  if not found then
    raise exception 'invite_not_found: that invitation is no longer valid' using errcode = 'P0002';
  end if;
  if not p_accept then
    perform marketplace.record_event(
      case when v_company is null then 'founder_invite_declined' else 'invite_declined' end,
      v_company, v_uid, null, v_role::text);
    return null;
  end if;
  insert into marketplace.company_members (company_id, user_id, role) values (v_company, v_uid, v_role)
  on conflict (company_id, user_id) do nothing;
  if found then
    perform marketplace.record_event('member_joined', v_company, v_uid, null, v_role::text);
  end if;
  return v_company;
end;
$$;

-- ---------------------------------------------------------------------------
-- Roles. Ownership is handed over by making someone else an owner, then stepping down.
-- ---------------------------------------------------------------------------
create or replace function public.change_company_role(p_company_id uuid, p_user_id uuid, p_role text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old marketplace.company_role;
  v_new marketplace.company_role;
begin
  if p_role is null or p_role not in ('contributor', 'admin', 'owner') then
    raise exception 'invalid_role: choose a role' using errcode = '22023';
  end if;
  v_new := p_role::marketplace.company_role;
  perform marketplace.lock_company(p_company_id, 'owner', true, p_user_id);
  select m.role into v_old
    from marketplace.company_members m where m.company_id = p_company_id and m.user_id = p_user_id;
  if not found then
    raise exception 'member_not_found: that person is not a member' using errcode = 'P0002';
  end if;
  if v_old = v_new then
    return false;
  end if;
  if v_old = 'owner' and not marketplace.has_other_owner(p_company_id, p_user_id) then
    raise exception 'last_owner: a company needs an owner' using errcode = 'P0001';
  end if;
  update marketplace.company_members m set role = v_new
   where m.company_id = p_company_id and m.user_id = p_user_id;
  perform marketplace.record_event('role_changed', p_company_id, p_user_id, v_old::text, v_new::text);
  return true;
end;
$$;

-- Removes someone, or lets the caller leave. Leaving works in a closed company as well, which
-- has_company_role() refuses, so that nobody is kept in one. The last to leave it deletes it.
create or replace function public.remove_company_member(p_company_id uuid, p_user_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_self boolean := coalesce(p_user_id = auth.uid(), false);
  v_role marketplace.company_role;
begin
  if v_self then
    if marketplace.mode() = 'off' or not util.is_active_learner()
       or not exists (select 1 from marketplace.company_members m
                       where m.company_id = p_company_id and m.user_id = p_user_id) then
      raise exception 'not_authorised: you cannot do this for that company' using errcode = '42501';
    end if;
    perform marketplace.lock_rows(p_company_id, p_user_id);
  else
    perform marketplace.lock_company(p_company_id, 'admin', false, p_user_id);
  end if;
  select m.role into v_role
    from marketplace.company_members m where m.company_id = p_company_id and m.user_id = p_user_id;
  if not found then
    raise exception 'member_not_found: that person is not a member' using errcode = 'P0002';
  end if;
  if not v_self and v_role <> 'contributor' then
    perform marketplace.assert_company_role(p_company_id, 'owner', true);
  end if;
  if v_role = 'owner' and not marketplace.has_other_owner(p_company_id, p_user_id) then
    raise exception 'last_owner: a company needs an owner' using errcode = 'P0001';
  end if;
  -- Giving up one's own ownership needs the authenticator app too.
  if v_role = 'owner' then
    perform marketplace.assert_company_role(p_company_id, 'owner', true);
  end if;
  delete from marketplace.company_members m where m.company_id = p_company_id and m.user_id = p_user_id;
  perform marketplace.record_event(
    case when v_self then 'member_left' else 'member_removed' end, p_company_id, p_user_id, v_role::text, null);
  if not exists (select 1 from marketplace.company_members m where m.company_id = p_company_id) then
    perform marketplace.record_event('company_deleted', p_company_id, null, null, null);
    delete from marketplace.companies c where c.id = p_company_id;
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admins invite people to set up a company
-- ---------------------------------------------------------------------------
create or replace function public.admin_company_invites()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_admin_mfa();
  return pg_catalog.jsonb_build_object(
    'companies', (select count(*) from marketplace.companies c),
    'invites', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', i.id, 'email', i.email, 'expires_at', i.expires_at,
               'expired', i.expires_at <= pg_catalog.now())
             order by i.created_at desc, i.id)
        from marketplace.company_invites i where i.company_id is null), '[]'::jsonb));
end;
$$;

create or replace function public.admin_invite_company(p_email text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_id    uuid;
begin
  perform editorial.assert_admin_mfa();
  if marketplace.mode() = 'off' then
    raise exception 'marketplace_off: open the preview first' using errcode = 'P0001';
  end if;
  v_email := marketplace.clean_email(p_email);
  if v_email is null then
    raise exception 'invalid_email: enter one email address' using errcode = '22023';
  end if;
  delete from marketplace.company_invites i
   where i.company_id is null and i.expires_at <= pg_catalog.now();
  insert into marketplace.company_invites (company_id, email, invited_by)
  values (null, v_email, auth.uid())
  on conflict (company_id, email) do update
    set invited_by = excluded.invited_by, created_at = excluded.created_at, expires_at = excluded.expires_at
  returning id into v_id;
  perform marketplace.record_event('founder_invited', null, null, null, null);
  return v_id;
end;
$$;

create or replace function public.admin_withdraw_company_invite(p_invite_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_admin_mfa();
  delete from marketplace.company_invites i where i.id = p_invite_id and i.company_id is null;
  if not found then
    return false;
  end if;
  perform marketplace.record_event('founder_invite_withdrawn', null, null, null, null);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Erasure. Every way of erasing an account deletes its account.users row, so the rule sits there:
-- a company that loses its last owner closes, and one that loses its last member is deleted. An owner
-- who is suspended or waiting for deletion still counts here, because closing cannot be undone from
-- the site: they may come back, and if they are erased the company closes then.
-- ---------------------------------------------------------------------------
create or replace function marketplace.release_companies()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in select m.company_id, m.role from marketplace.company_members m
            where m.user_id = old.id order by m.company_id loop
    perform 1 from marketplace.companies c where c.id = r.company_id for update;
    if not exists (select 1 from marketplace.company_members m
                    where m.company_id = r.company_id and m.user_id <> old.id) then
      perform marketplace.record_event('company_deleted', r.company_id, null, null, null);
      delete from marketplace.companies c where c.id = r.company_id;
    elsif r.role = 'owner' and not exists (select 1 from marketplace.company_members m
                    where m.company_id = r.company_id and m.user_id <> old.id and m.role = 'owner') then
      delete from marketplace.company_invites i where i.company_id = r.company_id;
      update marketplace.companies c
         set status = 'no_owner', contact_email = null, revision = c.revision + 1, updated_at = pg_catalog.now()
       where c.id = r.company_id;
      perform marketplace.record_event('company_lost_owner', r.company_id, null, null, null);
    end if;
  end loop;
  -- Invitations to this address, while the sign-in record is still there to say what it was.
  delete from marketplace.company_invites i
   using auth.users u
   where u.id = old.id and i.email = pg_catalog.lower(pg_catalog.btrim(u.email));
  return old;
end;
$$;
create trigger tg_users__release_companies
  before delete on account.users
  for each row execute function marketplace.release_companies();

-- ---------------------------------------------------------------------------
-- Expired invitations go every night, even while the marketplace is off and nobody can withdraw one
-- ---------------------------------------------------------------------------
create or replace function marketplace.purge_expired_invites()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_run   uuid;
  v_count int;
begin
  insert into ops.job_runs (job_name) values ('purge_expired_invites') returning id into v_run;
  -- Skipping locked rows: the next night takes them, and the job never waits for anyone.
  delete from marketplace.company_invites i
   where i.id in (select x.id from marketplace.company_invites x
                   where x.expires_at <= pg_catalog.now() for update skip locked);
  get diagnostics v_count = row_count;
  update ops.job_runs
     set status = 'succeeded', ended_at = pg_catalog.clock_timestamp(), rows_affected = v_count
   where id = v_run;
  return v_count;
end;
$$;

-- As in 20270128000002_retention.sql, with a fourth job. This replaces the whole function, so it has to
-- name every job.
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
   where j.jobname in ('purge-pending-deletions', 'purge-auth-users', 'purge-expired', 'purge-expired-invites');

  -- 03:17 UTC: accounts whose grace window ended. 03:47 UTC: their Auth rows. 04:17 UTC: data past its
  -- period, when that clean-up is on. 04:47 UTC: expired company invitations.
  perform cron.schedule('purge-pending-deletions', '17 3 * * *', 'select ops.purge_pending_deletions()');
  perform cron.schedule('purge-auth-users', '47 3 * * *', 'select ops.purge_auth_users()');
  perform cron.schedule('purge-expired', '17 4 * * *', 'select ops.purge_expired()');
  perform cron.schedule('purge-expired-invites', '47 4 * * *', 'select marketplace.purge_expired_invites()');
  return 4;
end;
$$;
select ops.schedule_maintenance();

-- ---------------------------------------------------------------------------
-- Export: the person's companies, invitations and entries in the log, whatever the mode is
-- ---------------------------------------------------------------------------
alter function account.export_my_data() rename to export_my_data_with_reflections;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_reflections();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'companies', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'company', c.name, 'role', m.role, 'since', m.created_at)
             order by m.created_at, c.id)
        from marketplace.company_members m
        join marketplace.companies c on c.id = m.company_id
       where m.user_id = auth.uid()), '[]'::jsonb),
    'company_invitations', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'company', c.name, 'role', i.role, 'invited_at', i.created_at, 'expires_at', i.expires_at)
             order by i.created_at, i.id)
        from marketplace.company_invites i
        left join marketplace.companies c on c.id = i.company_id
       where i.email = marketplace.my_email()), '[]'::jsonb),
    'company_activity', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'event', e.event, 'at', e.occurred_at, 'from', e.from_code, 'to', e.to_code,
               'by_you', coalesce(e.actor_id = auth.uid(), false))
             order by e.id)
        from marketplace.audit_events e
       where e.actor_id = auth.uid() or e.subject_user_id = auth.uid()), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  util.has_company_role(uuid, marketplace.company_role),
  util.can_review_company(uuid, editorial.staff_capability),
  marketplace.assert_company_role(uuid, marketplace.company_role, boolean),
  marketplace.lock_rows(uuid, uuid),
  marketplace.lock_company(uuid, marketplace.company_role, boolean, uuid),
  marketplace.purge_expired_invites(),
  marketplace.my_email(), marketplace.workspace_open(), marketplace.has_other_owner(uuid, uuid),
  marketplace.clean_line(text, text, int), marketplace.clean_email(text),
  marketplace.clean_name(text), marketplace.clean_country(text), marketplace.release_companies(),
  account.export_my_data(), account.export_my_data_with_reflections(),
  public.my_workspace(), public.company_workspace(uuid), public.create_company(text, text),
  public.update_company(uuid, int, text, text, text, text, text, text, text, text, text),
  public.delete_company(uuid, text), public.invite_company_member(uuid, text, text),
  public.withdraw_company_invite(uuid), public.answer_company_invite(uuid, boolean),
  public.change_company_role(uuid, uuid, text), public.remove_company_member(uuid, uuid),
  public.admin_company_invites(), public.admin_invite_company(text),
  public.admin_withdraw_company_invite(uuid)
  from public, anon, authenticated;
-- Called by row-level security as the signed-in user; both answer only about the caller.
grant execute on function
  util.has_company_role(uuid, marketplace.company_role),
  util.can_review_company(uuid, editorial.staff_capability)
  to authenticated;
grant execute on function
  public.my_workspace(), public.company_workspace(uuid), public.create_company(text, text),
  public.update_company(uuid, int, text, text, text, text, text, text, text, text, text),
  public.delete_company(uuid, text), public.invite_company_member(uuid, text, text),
  public.withdraw_company_invite(uuid), public.answer_company_invite(uuid, boolean),
  public.change_company_role(uuid, uuid, text), public.remove_company_member(uuid, uuid),
  public.admin_company_invites(), public.admin_invite_company(text),
  public.admin_withdraw_company_invite(uuid)
  to authenticated;
