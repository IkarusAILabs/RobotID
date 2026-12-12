-- RobotID Stage 2, slice 1 — part of migration 0011 (database_design.md §7.7, §8, Appendix A.6)
-- content.content_policy_flags, content.asset_licences, content.assets_3d and the
-- sensitive_system_no_3d invariant (I4), enforced in both directions.
-- assets_2d, concept_assets and signposting_resources arrive in a later slice.

-- ===========================================================================
-- content.content_policy_flags (§7.7)
-- ===========================================================================
create table content.content_policy_flags (
  id                 uuid primary key default gen_random_uuid(),
  target_kind        content.content_kind not null,
  target_id          uuid not null,
  flag               content.policy_flag not null,
  rationale          text not null check (char_length(rationale) between 1 and 2000),
  set_at             timestamptz not null default now(),
  cleared_at         timestamptz null,
  cleared_rationale  text null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid null references account.users(id) on delete set null,
  updated_by         uuid null references account.users(id) on delete set null,
  constraint ck_cpf__clear_rationale check (cleared_at is null or cleared_rationale is not null),
  constraint ck_cpf__no3d_only_on_entities check (flag <> 'sensitive_system_no_3d' or target_kind = 'entity'),
  constraint ck_cpf__concept_flags check (
    flag not in ('fictional_concept', 'concept_3d_restricted')
    or target_kind in ('speculative_concept', 'concept_asset', 'concept_perspective', 'concept_element')),
  constraint ck_cpf__ai_media_only_on_concept_assets check (flag <> 'ai_generated_media' or target_kind = 'concept_asset')
);
create unique index uq_cpf__active on content.content_policy_flags (target_kind, target_id, flag)
  where cleared_at is null;
create index ix_cpf__target on content.content_policy_flags (target_kind, target_id);

-- tg_content_policy_flags__target_exists: validates the polymorphic target (kinds whose
-- tables exist in this slice; other kinds are validated when their tables arrive).
create or replace function content.policy_flag_target_exists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.target_kind = 'entity'
     and not exists (select 1 from content.entities e where e.id = new.target_id) then
    raise exception 'policy flag target entity % does not exist', new.target_id using errcode = '23503';
  elsif new.target_kind = 'claim'
     and not exists (select 1 from content.claims c where c.id = new.target_id) then
    raise exception 'policy flag target claim % does not exist', new.target_id using errcode = '23503';
  elsif new.target_kind = 'asset_3d'
     and not exists (select 1 from content.assets_3d a where a.id = new.target_id) then
    raise exception 'policy flag target asset_3d % does not exist', new.target_id using errcode = '23503';
  end if;
  return new;
end;
$$;

-- Clearing sensitive_system_no_3d needs a senior editor (§7.7). Calls made without a JWT
-- (migrations, CI, break-glass service role) are not staff calls and are not checked here.
create or replace function content.policy_flag_clear_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.flag = 'sensitive_system_no_3d'
     and old.cleared_at is null and new.cleared_at is not null
     and auth.uid() is not null
     and not util.has_staff_role('senior_editor') then
    raise exception 'clearing sensitive_system_no_3d requires a senior editor' using errcode = '42501';
  end if;
  if new.flag is distinct from old.flag or new.target_kind is distinct from old.target_kind
     or new.target_id is distinct from old.target_id then
    raise exception 'policy flags are not re-targeted; clear and set a new flag' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- content.asset_licences (§7.7)
-- ===========================================================================
create table content.asset_licences (
  id                          uuid primary key default gen_random_uuid(),
  licence_kind                text not null check (licence_kind in
                                ('open_licence', 'commission_contract', 'generator_terms', 'press_terms', 'government_terms')),
  source_repo                 text null,
  pinned_version              text null,
  spdx_id                     text null,
  licence_file_sha256         text null check (licence_file_sha256 ~ '^[0-9a-f]{64}$'),
  attribution                 text null,
  notice_text                 text null,
  statement_of_changes        text null,
  modifications_log           jsonb not null default '[]'::jsonb check (jsonb_typeof(modifications_log) = 'array'),
  trademark_notes             text null,
  logo_removed                boolean null,
  rights_holder               text null,
  permitted_use               text null,
  required_disclaimer         text null,
  insignia_handling           text null,
  commission_contract_ref     text null,
  rights_assignment           text null,
  generator_terms_ref         text null,
  generator_terms_checked_on  date null,
  reviewer_id                 uuid null references account.users(id) on delete set null,
  reviewed_on                 date null,
  status                      content.licence_status not null default 'incomplete',
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  created_by                  uuid null references account.users(id) on delete set null,
  updated_by                  uuid null references account.users(id) on delete set null,
  constraint ck_asset_licences__complete_reviewed check (
    status <> 'complete' or (reviewer_id is not null and reviewed_on is not null)),
  constraint ck_asset_licences__open_complete check (
    licence_kind <> 'open_licence' or status <> 'complete' or
    (spdx_id is not null and licence_file_sha256 is not null and source_repo is not null and pinned_version is not null)),
  constraint ck_asset_licences__commission_complete check (
    licence_kind <> 'commission_contract' or status <> 'complete' or
    (commission_contract_ref is not null and rights_assignment is not null)),
  constraint ck_asset_licences__generator_complete check (
    licence_kind <> 'generator_terms' or status <> 'complete' or
    (generator_terms_ref is not null and generator_terms_checked_on is not null)),
  -- never-use list (Brief §12): Sketchfab Editorial, Isaac Sim, UR Graphical Documentation
  constraint ck_asset_licences__never_use_sources check (
    source_repo is null or not (
      source_repo ~* 'sketchfab' or source_repo ~* 'isaac[ _-]?sim' or source_repo ~* 'universal[ _-]?robots.*graphical'))
);
create index ix_asset_licences__reviewer on content.asset_licences (reviewer_id);
create trigger tg_asset_licences__audit
  before insert or update on content.asset_licences
  for each row execute function util.set_audit_columns();
create trigger tg_asset_licences__change_event
  after insert or update or delete on content.asset_licences
  for each row execute function util.record_change_event();

-- ===========================================================================
-- content.assets_3d (§7.7)
-- ===========================================================================
create table content.assets_3d (
  id                     uuid primary key default gen_random_uuid(),
  entity_id              uuid not null references content.entities(id) on delete restrict,
  asset_licence_id       uuid not null references content.asset_licences(id) on delete restrict,
  storage_path           text not null check (storage_path ~ '\.glb$'),
  fidelity_label         content.fidelity_label not null,
  fidelity_note          text null,
  triangle_count         int null check (triangle_count > 0),
  draw_calls             int null check (draw_calls > 0),
  file_size_bytes        bigint null check (file_size_bytes > 0),
  lods_json              jsonb not null default '[]'::jsonb check (jsonb_typeof(lods_json) = 'array'),
  named_nodes            text[] not null default '{}',
  hotspots_json          jsonb not null default '[]'::jsonb check (jsonb_typeof(hotspots_json) = 'array'),
  device_budget_result   content.check_result not null default 'pending',
  content_policy_check   content.check_result not null default 'pending',
  fallback_2d_asset_ids  uuid[] not null default '{}',
  status                 content.workflow_status not null default 'draft',
  published_version_id   uuid null references editorial.profile_versions(id) on delete restrict,
  last_reviewed_at       timestamptz null,
  archived_at            timestamptz null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid null references account.users(id) on delete set null,
  updated_by             uuid null references account.users(id) on delete set null,
  constraint ck_assets_3d__published_has_fallback check (
    status <> 'published' or cardinality(fallback_2d_asset_ids) >= 1),
  constraint ck_assets_3d__published_checks_pass check (
    status <> 'published' or (device_budget_result = 'pass' and content_policy_check = 'pass'))
);
create index ix_assets_3d__entity on content.assets_3d (entity_id) where archived_at is null;
create index ix_assets_3d__licence on content.assets_3d (asset_licence_id);
create index ix_assets_3d__published_version on content.assets_3d (published_version_id);

-- ===========================================================================
-- I4: an entity flagged sensitive_system_no_3d can never be linked to a live 3D asset.
-- One function, two triggers (Appendix A.6). Raises P0001 'sensitive_system_no_3d: ...'.
-- SECURITY DEFINER so the check sees every row whatever the caller's RLS view.
-- ===========================================================================
create or replace function content.assert_no_3d_on_sensitive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'assets_3d' then
    if new.archived_at is null and exists (
         select 1 from content.content_policy_flags f
         where f.target_kind = 'entity' and f.target_id = new.entity_id
           and f.flag = 'sensitive_system_no_3d' and f.cleared_at is null) then
      raise exception 'sensitive_system_no_3d: entity % cannot be linked to a 3D asset', new.entity_id
        using errcode = 'P0001';
    end if;
  elsif tg_table_name = 'content_policy_flags' then
    if new.flag = 'sensitive_system_no_3d' and new.cleared_at is null and exists (
         select 1 from content.assets_3d a
         where a.entity_id = new.target_id and a.archived_at is null) then
      raise exception 'sensitive_system_no_3d: archive the 3D assets linked to entity % before flagging it', new.target_id
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger tg_assets_3d__audit
  before insert or update on content.assets_3d
  for each row execute function util.set_audit_columns();
create trigger tg_assets_3d__no_3d_on_sensitive
  before insert or update of entity_id, archived_at on content.assets_3d
  for each row execute function content.assert_no_3d_on_sensitive();
create trigger tg_assets_3d__status_guard
  before insert or update on content.assets_3d
  for each row execute function util.workflow_guard();
create trigger tg_assets_3d__change_event
  after insert or update or delete on content.assets_3d
  for each row execute function util.record_change_event();

create trigger tg_content_policy_flags__audit
  before insert or update on content.content_policy_flags
  for each row execute function util.set_audit_columns();
create trigger tg_content_policy_flags__target_exists
  before insert on content.content_policy_flags
  for each row execute function content.policy_flag_target_exists();
create trigger tg_content_policy_flags__no_3d_on_sensitive
  before insert or update of cleared_at on content.content_policy_flags
  for each row execute function content.assert_no_3d_on_sensitive();
create trigger tg_content_policy_flags__clear_guard
  before update on content.content_policy_flags
  for each row execute function content.policy_flag_clear_guard();
create trigger tg_content_policy_flags__change_event
  after insert or update or delete on content.content_policy_flags
  for each row execute function util.record_change_event();
