-- RobotID Stage 2, slice 1 — part of migration 0008 (database_design.md §7.13)
-- Only the provenance chain that content.claim_references needs:
-- agents → activities → sources → source_snapshots (immutable).
-- discovery_leads, gap_records, entity_mentions, merge_candidates, claim_proposals and
-- claim_proposal_references arrive in a later slice.

create table staging.agents (
  id             uuid primary key default gen_random_uuid(),
  kind           staging.agent_kind not null,
  name           text not null check (char_length(name) between 1 and 200),
  model_version  text null,
  user_id        uuid null references account.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  created_by     uuid null references account.users(id) on delete set null
);
create unique index uq_agents__kind_name_model on staging.agents (kind, name, coalesce(model_version, ''));
create trigger tg_agents__created
  before insert on staging.agents
  for each row execute function util.set_created_columns();

create table staging.activities (
  id                 uuid primary key default gen_random_uuid(),
  kind               staging.activity_kind not null,
  agent_id           uuid not null references staging.agents(id) on delete restrict,
  prompt_version     text null,
  input_snapshot_id  uuid null,  -- FK added after source_snapshots
  started_at         timestamptz not null default now(),
  ended_at           timestamptz null,
  budget_spent       numeric null,
  token_usage        int null,
  created_at         timestamptz not null default now(),
  created_by         uuid null references account.users(id) on delete set null,
  constraint ck_activities__time_order check (ended_at is null or ended_at >= started_at)
);
create index ix_activities__agent on staging.activities (agent_id);
create trigger tg_activities__created
  before insert on staging.activities
  for each row execute function util.set_created_columns();

create table staging.sources (
  id                     uuid primary key default gen_random_uuid(),
  url                    text not null check (url ~ '^https?://'),
  url_normalised         text not null,
  publisher              text null,
  title                  text null,
  origin_group_id        uuid null,
  tier                   staging.source_tier not null,
  published_at           timestamptz null,
  is_state_linked_media  boolean not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid null references account.users(id) on delete set null,
  updated_by             uuid null references account.users(id) on delete set null,
  constraint uq_sources__url_normalised unique (url_normalised)
);
create trigger tg_sources__audit
  before insert or update on staging.sources
  for each row execute function util.set_audit_columns();

create table staging.source_snapshots (
  id                     uuid primary key default gen_random_uuid(),
  source_id              uuid not null references staging.sources(id) on delete restrict,
  retrieved_at           timestamptz not null default now(),
  fetch_mode             staging.fetch_mode not null,
  http_etag              text null,
  http_last_modified     text null,
  content_sha256         text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  normalised_text        text null,
  archived_url           text null,
  prov_was_generated_by  uuid not null references staging.activities(id) on delete restrict,
  created_at             timestamptz not null default now(),
  created_by             uuid null references account.users(id) on delete restrict,  -- immutable row
  constraint uq_source_snapshots__source_hash unique (source_id, content_sha256)
);
create index ix_source_snapshots__prov on staging.source_snapshots (prov_was_generated_by);
create trigger tg_source_snapshots__created
  before insert on staging.source_snapshots
  for each row execute function util.set_created_columns();
create trigger tg_source_snapshots__append_only
  before update or delete on staging.source_snapshots
  for each row execute function util.append_only();

alter table staging.activities
  add constraint fk_activities__input_snapshot_id
  foreign key (input_snapshot_id) references staging.source_snapshots(id) on delete restrict;
create index ix_activities__input_snapshot on staging.activities (input_snapshot_id);
