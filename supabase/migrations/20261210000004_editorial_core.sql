-- RobotID Stage 2, slice 1 — migration 0007 (database_design.md §7.12, §4, §8)
-- editorial core: staff_roles, policy_parameters, reviews, profile_versions,
-- publication_events, change_events; util.has_staff_role, util.is_active_learner,
-- util.record_change_event.

-- ===========================================================================
-- editorial.staff_roles — three roles + capability flags (§4, §19 X6, #DL101)
-- ===========================================================================
create table editorial.staff_roles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references account.users(id) on delete restrict,
  role          editorial.staff_role not null,
  capabilities  editorial.staff_capability[] not null default '{}',
  granted_by    uuid not null references account.users(id) on delete restrict,
  granted_at    timestamptz not null default now(),
  revoked_at    timestamptz null,
  revoked_by    uuid null references account.users(id) on delete restrict,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid null references account.users(id) on delete set null,
  updated_by    uuid null references account.users(id) on delete set null,
  constraint ck_staff_roles__revoked_by check (revoked_at is null or revoked_by is not null)
);
create unique index uq_staff_roles__active_user on editorial.staff_roles (user_id) where revoked_at is null;
create trigger tg_staff_roles__audit
  before insert or update on editorial.staff_roles
  for each row execute function util.set_audit_columns();

-- ===========================================================================
-- util.has_staff_role (§4): editor ⊂ senior_editor ⊂ admin for *permissions*.
-- Approval rights (second approver = senior_editor exactly) are checked separately
-- in editorial.publish_entity.
-- ===========================================================================
create or replace function util.has_staff_role(p_min editorial.staff_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from editorial.staff_roles s
    where s.user_id = auth.uid()
      and s.revoked_at is null
      and case p_min
            when 'editor'        then s.role in ('editor', 'senior_editor', 'admin')
            when 'senior_editor' then s.role in ('senior_editor', 'admin')
            when 'admin'         then s.role = 'admin'
          end
  );
$$;

-- Exact role / capability of a given user (used by publish checks; not a permission helper).
create or replace function util.staff_role_of(p_user_id uuid)
returns editorial.staff_role
language sql
stable
security definer
set search_path = ''
as $$
  select s.role from editorial.staff_roles s
  where s.user_id = p_user_id and s.revoked_at is null
  limit 1;
$$;

create or replace function util.has_capability(p_user_id uuid, p_capability editorial.staff_capability)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from editorial.staff_roles s
    where s.user_id = p_user_id and s.revoked_at is null
      and p_capability = any (s.capabilities)
  );
$$;

-- learner = active account with a linked passed age screen (§4)
create or replace function util.is_active_learner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from account.users u
    join account.age_screen_records a on a.id = u.age_screen_id
    where u.id = auth.uid()
      and u.status = 'active'
      and a.outcome = 'passed'
  );
$$;

-- ===========================================================================
-- editorial.policy_parameters (§7.12) — tunable numbers, admin-only writes
-- ===========================================================================
create table editorial.policy_parameters (
  key         text primary key check (key ~ '^[a-z][a-z0-9_]*$'),
  value_json  jsonb not null,
  rationale   text not null,
  source_ref  text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid null references account.users(id) on delete set null,
  updated_by  uuid null references account.users(id) on delete set null,
  -- #DL165: grace window CHECK-capped below 28 days so self-service erasure completes within one month
  constraint ck_policy_parameters__grace_days check (
    key <> 'account_deletion_grace_days'
    or (jsonb_typeof(value_json) = 'number' and (value_json #>> '{}')::numeric between 1 and 27)),
  constraint ck_policy_parameters__age_screen_minutes check (
    key <> 'age_screen_token_minutes'
    or (jsonb_typeof(value_json) = 'number' and (value_json #>> '{}')::numeric between 1 and 120))
);
create trigger tg_policy_parameters__audit
  before insert or update on editorial.policy_parameters
  for each row execute function util.set_audit_columns();

insert into editorial.policy_parameters (key, value_json, rationale, source_ref) values
  ('account_deletion_grace_days', '14'::jsonb,
   'Self-service deletion grace window, cancelled by signing in; subject to counsel confirmation.', '#DL123, #DL165'),
  ('age_screen_token_minutes', '30'::jsonb,
   'Maximum age of an unclaimed passed age-screen record at sign-up.', 'database_design.md §7.1, §15');

-- ===========================================================================
-- editorial.reviews (§7.12) — append-only, bound to target_version_hash
-- ===========================================================================
create table editorial.reviews (
  id                      uuid primary key default gen_random_uuid(),
  target_kind             content.content_kind not null,
  target_id               uuid not null,
  target_version_hash     text not null check (target_version_hash ~ '^[0-9a-f]{64}$'),
  review_stage            content.review_stage not null,
  decision                content.review_decision not null,
  reviewer_kind           text not null check (reviewer_kind in ('staff', 'external')),
  reviewer_id             uuid null references account.users(id) on delete restrict,
  external_reviewer_name  text null,
  external_reviewer_role  text null,
  checklist_json          jsonb not null default '{}'::jsonb,
  new_rank                content.claim_rank null,
  notes                   text null,
  decided_at              timestamptz not null default now(),
  created_at              timestamptz not null default now(),
  created_by              uuid null references account.users(id) on delete restrict,
  constraint ck_reviews__staff_has_reviewer check (reviewer_kind <> 'staff' or reviewer_id is not null),
  constraint ck_reviews__external_has_role check (reviewer_kind <> 'external' or external_reviewer_role is not null)
);
create index ix_reviews__target on editorial.reviews (target_kind, target_id, target_version_hash, review_stage);
create trigger tg_reviews__created
  before insert on editorial.reviews
  for each row execute function util.set_created_columns();
create trigger tg_reviews__append_only
  before update or delete on editorial.reviews
  for each row execute function util.append_only();

-- ===========================================================================
-- editorial.profile_versions (§7.12) — immutable snapshots
-- ===========================================================================
create table editorial.profile_versions (
  id                   uuid primary key default gen_random_uuid(),
  content_kind         content.content_kind not null,
  content_id           uuid not null,
  version_no           int not null check (version_no >= 1),
  snapshot_json        jsonb not null,
  snapshot_sha256      text not null check (snapshot_sha256 ~ '^[0-9a-f]{64}$'),
  claim_ids            uuid[] not null default '{}',
  claim_ranks          jsonb not null default '{}'::jsonb,
  approval_review_ids  uuid[] not null default '{}',
  created_at           timestamptz not null default now(),
  created_by           uuid null references account.users(id) on delete restrict,
  constraint uq_profile_versions__content_version unique (content_kind, content_id, version_no)
);
create trigger tg_profile_versions__created
  before insert on editorial.profile_versions
  for each row execute function util.set_created_columns();
create trigger tg_profile_versions__append_only
  before update or delete on editorial.profile_versions
  for each row execute function util.append_only();

-- ===========================================================================
-- editorial.publication_events (§7.12) — append-only
-- ===========================================================================
create table editorial.publication_events (
  id                  uuid primary key default gen_random_uuid(),
  profile_version_id  uuid not null references editorial.profile_versions(id) on delete restrict,
  event_kind          text not null check (event_kind in ('publish', 'rollback', 'withdraw', 'supersede')),
  published_by        uuid not null references account.users(id) on delete restrict,
  second_approver_id  uuid null references account.users(id) on delete restrict,
  change_summary      text not null check (char_length(change_summary) between 1 and 2000),
  rollback_of         uuid null references editorial.publication_events(id) on delete restrict,
  cache_tags          text[] not null default '{}',
  created_at          timestamptz not null default now(),
  constraint ck_publication_events__rollback_of check (event_kind <> 'rollback' or rollback_of is not null)
);
create index ix_publication_events__version on editorial.publication_events (profile_version_id);
create trigger tg_publication_events__append_only
  before update or delete on editorial.publication_events
  for each row execute function util.append_only();

-- ===========================================================================
-- editorial.change_events (§7.12) — append-only row-level audit.
-- Slice 1: a plain table (monthly range partitioning deferred, see README).
-- ===========================================================================
create table editorial.change_events (
  id               bigint generated always as identity primary key,
  occurred_at      timestamptz not null default now(),
  event_source     text not null check (event_source in ('db_trigger', 'research_engine')),
  schema_name      text not null,
  table_name       text not null,
  row_id           uuid not null,
  operation        text not null check (operation in ('insert', 'update', 'delete', 'status_change', 'source_changed')),
  changed_columns  text[] null,
  old_values_json  jsonb null,
  new_values_json  jsonb null,
  actor_id         uuid null,
  actor_role       text not null,
  source_id        uuid null,
  old_snapshot_id  uuid null,
  new_snapshot_id  uuid null,
  diff_summary     text null
);
create index ix_change_events__row on editorial.change_events (schema_name, table_name, row_id, occurred_at);
create trigger tg_change_events__append_only
  before update or delete on editorial.change_events
  for each row execute function util.append_only();

-- util.record_change_event (§8): AFTER INSERT/UPDATE/DELETE on content and editorial tables.
-- SECURITY DEFINER so writers need no grant on change_events.
create or replace function util.record_change_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old      jsonb;
  v_new      jsonb;
  v_changed  text[];
  v_op       text;
  v_claims   jsonb;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_old := pg_catalog.to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_new := pg_catalog.to_jsonb(new);
  end if;

  if tg_op = 'UPDATE' then
    select pg_catalog.array_agg(n.key order by n.key)
      into v_changed
      from pg_catalog.jsonb_each(v_new) n
     where n.value is distinct from (v_old -> n.key)
       and n.key not in ('updated_at', 'updated_by');
    if v_changed is null then
      return null;  -- nothing material changed
    end if;
    v_op := case when 'status' = any (v_changed) then 'status_change' else 'update' end;
  else
    v_op := pg_catalog.lower(tg_op);
  end if;

  begin
    v_claims := nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb;
  exception when others then
    v_claims := null;
  end;

  insert into editorial.change_events (
    event_source, schema_name, table_name, row_id, operation, changed_columns,
    old_values_json, new_values_json, actor_id, actor_role)
  values (
    'db_trigger', tg_table_schema, tg_table_name,
    (coalesce(v_new, v_old) ->> 'id')::uuid, v_op, v_changed,
    v_old, v_new, util.actor_id(),
    coalesce(v_claims ->> 'role', current_user::text));
  return null;
end;
$$;

-- Role changes are part of the audit trail (§11). (policy_parameters has a text key, so its
-- change logging waits for the uuid-free variant of this trigger in a later slice.)
create trigger tg_staff_roles__change_event
  after insert or update or delete on editorial.staff_roles
  for each row execute function util.record_change_event();
