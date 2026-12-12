-- RobotID Stage 2, slice 1 — migrations 0004/0005 (database_design.md §2.4, §7.1, §8)
-- Generic util trigger functions and the `account` tables.
-- account functions (age screen, deletion, complaints) are in 20261210000010.

-- ===========================================================================
-- util: generic helpers that do not depend on RobotID tables
-- ===========================================================================

-- Acting user: the JWT subject, else the `app.actor_id` setting a definer function sets.
-- SECURITY DEFINER so roles without USAGE on `auth` (research_service, ops_job) can call it
-- from the audit triggers.
create or replace function util.actor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    auth.uid(),
    nullif(pg_catalog.current_setting('app.actor_id', true), '')::uuid
  );
$$;

-- "+ audit": created_* fixed on insert, updated_* refreshed on every write; client values ignored.
create or replace function util.set_audit_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.now();
    new.created_by := util.actor_id();
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  new.updated_at := pg_catalog.now();
  new.updated_by := util.actor_id();
  return new;
end;
$$;

-- "+ created" (append-only tables): created_* set on insert only.
create or replace function util.set_created_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := pg_catalog.now();
  new.created_by := coalesce(new.created_by, util.actor_id());
  return new;
end;
$$;

-- tg_*__append_only (§8): raises on UPDATE/DELETE.
create or replace function util.append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'append_only: %.% rows cannot be %d', tg_table_schema, tg_table_name, lower(tg_op)
    using errcode = 'P0001';
end;
$$;

-- tg_*__status_guard (§7 conventions, §8): workflow status may change only inside
-- editorial.publish_entity() / editorial.transition_status(), which set app.workflow_txn = 'on'.
-- New rows may start only in an initial state.
create or replace function util.workflow_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status::text not in ('draft', 'proposal') then
      raise exception 'status_guard: new %.% rows must start as draft or proposal', tg_table_schema, tg_table_name
        using errcode = 'P0001';
    end if;
  elsif new.status is distinct from old.status then
    raise exception 'status_guard: status changes must go through editorial.transition_status / editorial.publish_entity'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- account.age_screen_records (§7.1) — outcome only, NO date-of-birth column (I11)
-- ===========================================================================
create table account.age_screen_records (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid null,                                -- FK added after account.users
  outcome          account.age_screen_outcome not null,
  screen_version   text not null check (char_length(screen_version) between 1 and 50),
  terms_version    text not null check (char_length(terms_version) between 1 and 50),
  screened_at      timestamptz not null default now(),
  claimed_at       timestamptz null,
  client_hint_hash text null check (client_hint_hash is null or client_hint_hash ~ '^[0-9a-f]{64}$'),
  constraint ck_age_screen_records__failed_never_claimed check (outcome = 'passed' or user_id is null),
  constraint ck_age_screen_records__claim_pair check ((user_id is null) or (claimed_at is not null))
);
comment on table account.age_screen_records is
  'Neutral age-screen outcomes. The date of birth is computed with and then discarded; it is never stored (IIA #1; U18 B5; DL08, DL103, DL162).';
create index ix_age_screen_records__screened_at on account.age_screen_records (screened_at);

-- ===========================================================================
-- account.users (§7.1)
-- ===========================================================================
create table account.users (
  id                       uuid primary key references auth.users(id) on delete cascade,
  status                   account.user_status not null default 'active',
  is_anonymous_session     boolean not null default false,
  age_screen_id            uuid not null,
  terms_version_accepted   text not null,
  terms_accepted_at        timestamptz not null,
  last_active_on           date null,
  deletion_requested_at    timestamptz null,
  deletion_scheduled_for   timestamptz null,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  created_by               uuid null,
  updated_by               uuid null,
  constraint uq_users__age_screen_id unique (age_screen_id),
  constraint fk_users__age_screen_id foreign key (age_screen_id)
    references account.age_screen_records(id) on delete restrict,
  -- #DL123: both deletion columns are non-null iff status = 'pending_deletion'
  constraint ck_users__pending_deletion check (
    (status = 'pending_deletion') = (deletion_requested_at is not null and deletion_scheduled_for is not null)
    and ((deletion_requested_at is null) = (deletion_scheduled_for is null))),
  -- #DL165: self-service erasure always completes within one month of the request
  constraint ck_users__deletion_within_one_month check (
    deletion_scheduled_for is null or deletion_scheduled_for < deletion_requested_at + interval '28 days')
);
comment on table account.users is
  'RobotID account row per auth.users row; created only by tg_auth_users__create_account after a passed age screen. No email, name or DOB columns.';

alter table account.age_screen_records
  add constraint fk_age_screen_records__user_id
  foreign key (user_id) references account.users(id) on delete set null;
create index ix_age_screen_records__user_id on account.age_screen_records (user_id);

create trigger tg_users__audit
  before insert or update on account.users
  for each row execute function util.set_audit_columns();

-- ===========================================================================
-- account.user_profiles (§7.1) — settings only; no avatar, bio or username
-- ===========================================================================
create table account.user_profiles (
  user_id                    uuid primary key references account.users(id) on delete cascade,
  reduced_motion             boolean not null default false,
  prefer_2d                  boolean not null default false,
  text_size                  text not null default 'default' check (text_size in ('default', 'large', 'x_large')),
  retrieval_reminders_opt_in boolean not null default false,
  analytics_opt_out          boolean not null default false,  -- #DL163
  show_content_notes         boolean not null default true,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  created_by                 uuid null,
  updated_by                 uuid null
);
create trigger tg_user_profiles__audit
  before insert or update on account.user_profiles
  for each row execute function util.set_audit_columns();

-- ===========================================================================
-- account.consent_records (§7.1) — append-only; current state = latest row per kind
-- ===========================================================================
create table account.consent_records (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references account.users(id) on delete cascade,
  consent_kind  text not null check (consent_kind in
                  ('terms_18_plus', 'privacy_notice', 'retrieval_reminders', 'learning_gain_study', 'analytics')),
  version       text not null,
  granted       boolean not null,
  recorded_at   timestamptz not null default now(),
  source        text not null check (source in ('sign_up', 'settings')),
  created_at    timestamptz not null default now(),
  created_by    uuid null
);
create index ix_consent_records__user on account.consent_records (user_id, consent_kind, recorded_at desc);
create trigger tg_consent_records__created
  before insert on account.consent_records
  for each row execute function util.set_created_columns();
-- UPDATE only: DELETE must stay possible for the erasure cascade.
create trigger tg_consent_records__append_only
  before update on account.consent_records
  for each row execute function util.append_only();

-- ===========================================================================
-- account.data_subject_requests (§7.1; revision 2.6, #DL164, #DL165)
-- ===========================================================================
create table account.data_subject_requests (
  id               uuid primary key default gen_random_uuid(),
  reference        text not null default ('DP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  user_id          uuid null references account.users(id) on delete set null,
  kind             account.dsr_kind not null,
  channel          text not null check (channel in ('self_service', 'web_form', 'email', 'post')),
  status           text not null default 'received'
                     check (status in ('received', 'acknowledged', 'in_progress', 'responded', 'closed')),
  requested_at     timestamptz not null default now(),
  acknowledged_at  timestamptz null,
  acknowledge_by   timestamptz null,
  due_by           timestamptz null,
  extended_until   timestamptz null,
  extension_reason text null,
  responded_at     timestamptz null,
  completed_at     timestamptz null,
  contact_email    text null check (contact_email is null or contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  details          text null check (details is null or char_length(details) between 1 and 4000),
  outcome_note     text null,
  handled_by       uuid null references account.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  created_by       uuid null references account.users(id) on delete set null,
  constraint uq_data_subject_requests__reference unique (reference),
  -- DPA 2018 s.164A: every complaint carries an acknowledgement deadline
  constraint ck_dsr__complaint_has_ack_deadline check (kind <> 'complaint' or acknowledge_by is not null),
  constraint ck_dsr__ack_within_30_days check (acknowledge_by is null or acknowledge_by <= requested_at + interval '30 days'),
  -- one month (Art. 12(3)); the extension is recorded separately. 32 days tolerates
  -- calendar-month and DST arithmetic in any session time zone.
  constraint ck_dsr__due_within_one_month check (due_by is null or due_by <= requested_at + interval '32 days'),
  constraint ck_dsr__extension_pair check ((extended_until is null) = (extension_reason is null)),
  constraint ck_dsr__free_text_only_for_complaints check (
    kind = 'complaint' or (details is null and contact_email is null))
);
create index ix_dsr__user on account.data_subject_requests (user_id);
create index ix_dsr__open_deadlines on account.data_subject_requests (kind, status, acknowledge_by, due_by)
  where status <> 'closed';
