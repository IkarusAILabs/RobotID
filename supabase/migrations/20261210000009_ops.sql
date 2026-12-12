-- RobotID Stage 2, slice 1 — part of migration 0018 (database_design.md §7.14)
-- ops.child_use_signals, ops.job_runs, ops.underage_account_removals.
-- observatory_snapshots, analytics_events and rate_limits arrive in a later slice.

-- Aggregates only, no user IDs (U18 B6; DL08).
create table ops.child_use_signals (
  id           uuid primary key default gen_random_uuid(),
  signal_on    date not null,
  signal_kind  text not null check (signal_kind in
                 ('failed_age_screens', 'underage_complaint', 'usage_pattern', 'support_contact', 'account_removed_underage')),
  count        int not null default 0 check (count >= 0),
  note         text null,
  reviewed_by  uuid null references account.users(id) on delete set null,
  reviewed_at  timestamptz null,
  constraint uq_child_use_signals__day_kind unique (signal_on, signal_kind)
);

create table ops.job_runs (
  id             uuid primary key default gen_random_uuid(),
  job_name       text not null,
  started_at     timestamptz not null default now(),
  ended_at       timestamptz null,
  status         text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  rows_affected  int null check (rows_affected >= 0),
  error_text     text null,
  constraint ck_job_runs__time_order check (ended_at is null or ended_at >= started_at)
);
create index ix_job_runs__job on ops.job_runs (job_name, started_at desc);

-- No identifiers of the removed person are retained (§7.14; §20 D10).
create table ops.underage_account_removals (
  id           uuid primary key default gen_random_uuid(),
  removed_on   date not null default current_date,
  reason_code  text not null check (reason_code ~ '^[a-z][a-z0-9_]*$'),
  decided_by   uuid not null references account.users(id) on delete restrict,
  signal_id    uuid null references ops.child_use_signals(id) on delete set null
);
create index ix_underage_account_removals__decided_by on ops.underage_account_removals (decided_by);
create index ix_underage_account_removals__signal on ops.underage_account_removals (signal_id);
