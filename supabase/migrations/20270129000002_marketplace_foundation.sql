-- The ground for the marketplace (ADR-018, ADR-019): its schema, the switch that keeps it closed,
-- the staff check and the log. No company, listing or page comes with it.
--
--   off      nothing is returned to anyone (the default, and what applies if the setting is missing)
--   preview  people an admin has invited, and the members of their companies
--   on       everyone; admin_set_marketplace_mode refuses it until the marketplace can open
--
-- The database holds the switch because the API can be called without the website.

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------
create schema if not exists marketplace;
comment on schema marketplace is
  'RobotID marketplace: what suppliers and buyers write (personal data). Written only through functions.';
revoke all on schema marketplace from public;
revoke all on schema marketplace from anon, authenticated;
grant usage on schema marketplace to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- The switch
-- ---------------------------------------------------------------------------
alter table editorial.policy_parameters
  add constraint ck_policy_parameters__marketplace_mode check (
    key <> 'marketplace_mode'
    or (jsonb_typeof(value_json) = 'string' and value_json #>> '{}' in ('off', 'preview', 'on')));

insert into editorial.policy_parameters (key, value_json, rationale, source_ref) values
  ('marketplace_mode', '"off"'::jsonb,
   'Nobody uses the marketplace until the assessments listed in ADR-011 and ADR-018 are done.',
   'architecture/adr/ADR-018-marketplace-scope-and-switch.md');

create or replace function marketplace.mode()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.value_json #>> '{}' from editorial.policy_parameters p where p.key = 'marketplace_mode'),
    'off');
$$;

-- ---------------------------------------------------------------------------
-- Staff who moderate listings or review evidence. util.has_capability() looks at the flag only;
-- has_staff_role() adds the authenticator app (aal2). Off closes the marketplace to staff as well.
-- ---------------------------------------------------------------------------
create or replace function util.has_marketplace_capability(p_capability editorial.staff_capability)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_capability::text in ('marketplace_moderation', 'evidence_review')
     and marketplace.mode() <> 'off'
     and util.has_staff_role('editor')
     and util.has_capability(auth.uid(), p_capability);
$$;

-- ---------------------------------------------------------------------------
-- The log. Codes and account IDs only: no names, addresses or free text. company_id has no foreign
-- key, because the log outlives a deleted company. Account IDs do have one, so that erasing an
-- account unlinks it here.
-- ---------------------------------------------------------------------------
create table marketplace.audit_events (
  id               bigint generated always as identity primary key,
  occurred_at      timestamptz not null default now(),
  event            text not null,
  company_id       uuid null,
  actor_id         uuid null references account.users(id) on delete set null,
  subject_user_id  uuid null references account.users(id) on delete set null,
  from_code        text null check (from_code ~ '^[a-z_]{1,30}$'),
  to_code          text null check (to_code ~ '^[a-z_]{1,30}$'),
  constraint ck_audit_events__event check (event in ('mode_changed'))
);
comment on table marketplace.audit_events is
  'Append-only log of marketplace actions. Fixed events and codes; never a name, address or free text.';
create index ix_audit_events__company on marketplace.audit_events (company_id, id desc);
create index ix_audit_events__actor on marketplace.audit_events (actor_id);
create index ix_audit_events__subject on marketplace.audit_events (subject_user_id);

alter table marketplace.audit_events enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.audit_events force row level security;
  end if;
end
$$;
revoke all on table marketplace.audit_events from public, anon, authenticated;
grant select on table marketplace.audit_events to authenticated;

create policy audit_events_select_marketplace_staff on marketplace.audit_events
  for select to authenticated
  using ((select util.has_marketplace_capability('marketplace_moderation'))
      or (select util.has_marketplace_capability('evidence_review')));

-- Nothing in a row can change, except that erasing an account removes its ID.
create or replace function marketplace.guard_audit_events()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if (new.actor_id is null or new.actor_id is not distinct from old.actor_id)
       and (new.subject_user_id is null or new.subject_user_id is not distinct from old.subject_user_id)
       and pg_catalog.to_jsonb(new) - 'actor_id' - 'subject_user_id'
           = pg_catalog.to_jsonb(old) - 'actor_id' - 'subject_user_id' then
      return new;
    end if;
  end if;
  raise exception 'append_only: marketplace.audit_events rows cannot be changed or removed'
    using errcode = 'P0001';
end;
$$;
create trigger tg_audit_events__append_only
  before update or delete on marketplace.audit_events
  for each row execute function marketplace.guard_audit_events();
create trigger tg_audit_events__no_truncate
  before truncate on marketplace.audit_events
  for each statement execute function util.append_only();

create or replace function marketplace.record_event(
  p_event text, p_company_id uuid, p_subject_user_id uuid, p_from text, p_to text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into marketplace.audit_events (event, company_id, actor_id, subject_user_id, from_code, to_code)
  values (p_event, p_company_id,
          (select u.id from account.users u where u.id = util.actor_id()),
          p_subject_user_id, p_from, p_to);
$$;

-- ---------------------------------------------------------------------------
-- RPCs: an admin reads and changes the mode
-- ---------------------------------------------------------------------------
create or replace function public.admin_marketplace()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_admin_mfa();
  return pg_catalog.jsonb_build_object(
    'mode', marketplace.mode(),
    'reason', (select p.rationale from editorial.policy_parameters p where p.key = 'marketplace_mode'),
    'changed_at', (select p.updated_at from editorial.policy_parameters p where p.key = 'marketplace_mode'));
end;
$$;

create or replace function public.admin_set_marketplace_mode(p_mode text, p_reason text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  v_before text;
begin
  perform editorial.assert_admin_mfa();
  if p_mode is null or p_mode not in ('off', 'preview', 'on') then
    raise exception 'invalid_mode: choose off or preview' using errcode = '22023';
  end if;
  if p_mode = 'on' then
    raise exception 'not_ready: the marketplace cannot be opened to everyone yet' using errcode = 'P0001';
  end if;
  if pg_catalog.char_length(v_reason) not between 10 and 500 then
    raise exception 'reason_required: give a reason of 10 to 500 characters' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.mode'));
  v_before := marketplace.mode();
  insert into editorial.policy_parameters (key, value_json, rationale, source_ref)
  values ('marketplace_mode', pg_catalog.to_jsonb(p_mode), v_reason, 'Studio: marketplace')
  on conflict (key) do update
    set value_json = excluded.value_json, rationale = excluded.rationale, source_ref = excluded.source_ref;
  if v_before <> p_mode then
    perform marketplace.record_event('mode_changed', null, null, v_before, p_mode);
  end if;
  return p_mode;
end;
$$;

revoke all on function
  marketplace.mode(), marketplace.guard_audit_events(),
  marketplace.record_event(text, uuid, uuid, text, text),
  util.has_marketplace_capability(editorial.staff_capability),
  public.admin_marketplace(), public.admin_set_marketplace_mode(text, text)
  from public, anon, authenticated;
-- Row-level security policies call it as the signed-in user; it only answers about the caller.
grant execute on function util.has_marketplace_capability(editorial.staff_capability) to authenticated;
grant execute on function public.admin_marketplace(), public.admin_set_marketplace_mode(text, text)
  to authenticated;
