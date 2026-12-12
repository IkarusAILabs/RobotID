-- RobotID Stage 2, slice 1 — part of migration 0006 (database_design.md §7.2, §15)
-- The two lookups content.entities needs: maturity_labels and deployment_statuses.
-- Their rows are reference data the schema depends on (FKs, derived maturity), so they
-- are inserted here rather than in seed.sql; later changes go through migrations (§15).
-- Codes match packages/content-schema/src/lookups.ts.

create table content.maturity_labels (
  code               text primary key check (code in ('existing', 'emerging', 'speculative')),
  name               text not null,
  description        text null,
  icon_key           text not null,
  typical_trl_bands  content.trl_band[] not null,
  display_order      smallint not null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid null references account.users(id) on delete set null,
  updated_by         uuid null references account.users(id) on delete set null
);
create trigger tg_maturity_labels__audit
  before insert or update on content.maturity_labels
  for each row execute function util.set_audit_columns();

create table content.deployment_statuses (
  code                   text primary key check (code ~ '^[a-z][a-z_]*$'),
  name                   text not null,
  description            text null,
  maps_to_maturity_code  text null references content.maturity_labels(code) on delete restrict,
  observatory_column     content.observatory_column null,
  display_suffix         text null,
  display_order          smallint not null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid null references account.users(id) on delete set null,
  updated_by             uuid null references account.users(id) on delete set null
);
create trigger tg_deployment_statuses__audit
  before insert or update on content.deployment_statuses
  for each row execute function util.set_audit_columns();

-- §15 / #DL19 / #DL116 (TRL bands provisional)
insert into content.maturity_labels (code, name, description, icon_key, typical_trl_bands, display_order) values
  ('existing',    'Existing',    'Deployed or commercially available today.',            'maturity-existing',
   array['trl_8_9']::content.trl_band[], 1),
  ('emerging',    'Emerging',    'Demonstrated in research, prototypes, tests or pilots.', 'maturity-emerging',
   array['trl_3_4', 'trl_5_7']::content.trl_band[], 2),
  ('speculative', 'Speculative', 'Announced, conceptual or not yet demonstrated.',        'maturity-speculative',
   array['trl_1_2_or_nd']::content.trl_band[], 3)
on conflict (code) do nothing;

insert into content.deployment_statuses
  (code, name, maps_to_maturity_code, observatory_column, display_suffix, display_order) values
  ('announced',              'Announced',              'speculative', null,           null,           1),
  ('concept',                'Concept',                'speculative', null,           null,           2),
  ('research',               'Research',               'emerging',    'research',     null,           3),
  ('research_concluded',     'Research concluded',     'emerging',    'research',     null,           4),
  ('prototype',              'Prototype',              'emerging',    'experimental', null,           5),
  ('testing',                'Testing',                'emerging',    'experimental', null,           6),
  ('pilot',                  'Pilot',                  'emerging',    'experimental', null,           7),
  ('commercially_available', 'Commercially available', 'existing',    'commercial',   null,           8),
  ('operational',            'Operational',            'existing',    'operational',  null,           9),
  ('discontinued',           'Discontinued',           'existing',    null,           'discontinued', 10),
  ('status_unclear',         'Status unclear',         null,          null,           null,           11)
on conflict (code) do nothing;
