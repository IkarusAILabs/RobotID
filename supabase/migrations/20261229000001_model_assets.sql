-- 3D models of real robots: licence register, upload, checks and publication
-- (database_design.md §7.7 asset_licences / assets_3d / assets_2d; architecture_overview.md
-- asset pipeline). A model reaches a profile only when:
--
--   1. its licence record is complete: reviewed by a holder of the asset_review capability who
--      did not write the record (four eyes), with SPDX id, pinned source and licence file hash;
--   2. the model has a 2D fallback image;
--   3. an asset reviewer who did not upload it has passed the device budget (within the hard
--      ceiling below) and the content-policy check;
--   4. an asset reviewer who did not upload it publishes it, for a published profile.
--
-- Status and review fields change only inside these functions (app.workflow_txn), and a
-- complete licence cannot be edited. Files live in the public Storage bucket "assets-3d" under
-- content-hashed paths; the bucket and its upload policy are created only where Storage exists
-- (the hosted project, not the CI database).

-- ===========================================================================
-- 1. Licence text, and a guard on licence status and review fields
-- ===========================================================================
alter table content.asset_licences add column licence_text text null;

create or replace function content.asset_licences_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'incomplete' or new.reviewer_id is not null or new.reviewed_on is not null then
      raise exception 'status_guard: a new licence record starts incomplete and unreviewed' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if old.status = 'complete' then
    raise exception 'licence_locked: a complete licence record cannot be changed' using errcode = 'P0001';
  end if;
  if new.status is distinct from old.status or new.reviewer_id is distinct from old.reviewer_id
     or new.reviewed_on is distinct from old.reviewed_on then
    raise exception 'status_guard: licence reviews go through public.studio_review_asset_licence' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_asset_licences__guard
  before insert or update on content.asset_licences
  for each row execute function content.asset_licences_guard();

-- ===========================================================================
-- 2. content.assets_2d (§7.7): the 2D fallback images
-- ===========================================================================
create table content.assets_2d (
  id                             uuid primary key default gen_random_uuid(),
  entity_id                      uuid null references content.entities(id) on delete restrict,
  asset_licence_id               uuid not null references content.asset_licences(id) on delete restrict,
  storage_path                   text not null check (storage_path ~ '\.(png|webp|jpg)$'),
  media_kind                     text not null check (media_kind in ('photo', 'diagram', 'render', 'illustration')),
  alt_text                       text not null check (pg_catalog.char_length(pg_catalog.btrim(alt_text)) between 10 and 500),
  caption                        text null,
  is_real_world_reference_photo  boolean not null default false,
  content_policy_check           content.check_result not null default 'pending',
  status                         content.workflow_status not null default 'draft',
  archived_at                    timestamptz null,
  created_at                     timestamptz not null default now(),
  updated_at                     timestamptz not null default now(),
  created_by                     uuid null references account.users(id) on delete set null,
  updated_by                     uuid null references account.users(id) on delete set null
);
create index ix_assets_2d__entity on content.assets_2d (entity_id) where archived_at is null;
create index ix_assets_2d__licence on content.assets_2d (asset_licence_id);
create trigger tg_assets_2d__audit
  before insert or update on content.assets_2d
  for each row execute function util.set_audit_columns();
create trigger tg_assets_2d__status_guard
  before insert or update on content.assets_2d
  for each row execute function util.workflow_guard();
create trigger tg_assets_2d__change_event
  after insert or update or delete on content.assets_2d
  for each row execute function util.record_change_event();

alter table content.assets_2d enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.assets_2d force row level security;
  end if;
end
$$;
grant select on content.assets_2d to authenticated, pub_view_owner;
create policy assets_2d_select_published on content.assets_2d
  for select to pub_view_owner using (status = 'published' and archived_at is null);
create policy assets_2d_select_staff on content.assets_2d
  for select to authenticated using ((select util.has_staff_role('editor')));

-- ===========================================================================
-- 3. Storage bucket (hosted project only)
-- ===========================================================================
do $$
begin
  if pg_catalog.to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('assets-3d', 'assets-3d', true, 20971520,
            array['model/gltf-binary', 'image/png', 'image/webp', 'image/jpeg'])
    on conflict (id) do update
      set public = excluded.public,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
    execute 'drop policy if exists assets_3d_staff_upload on storage.objects';
    execute 'drop policy if exists assets_3d_staff_read on storage.objects';
    -- The bucket is public for reading; staff also read through the API, which upload uses.
    execute $p$create policy assets_3d_staff_read on storage.objects for select to authenticated
      using (bucket_id = 'assets-3d' and (select util.has_staff_role('editor')))$p$;
    -- Staff add files; nobody replaces or deletes them through the API (paths are content hashes).
    execute $p$create policy assets_3d_staff_upload on storage.objects for insert to authenticated
      with check (bucket_id = 'assets-3d'
                  and name ~ '^(models/[0-9a-f]{64}\.glb|fallbacks/[0-9a-f]{64}\.(png|webp|jpg))$'
                  and (select util.has_staff_role('editor')))$p$;
  end if;
end
$$;

-- ===========================================================================
-- 4. Guards and limits
-- ===========================================================================
-- Hard ceiling for a device-budget pass (architecture_overview.md §11.2 working budget).
create or replace function util.model_budget()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select '{"triangles": 150000, "draw_calls": 100, "file_size_bytes": 15728640}'::jsonb;
$$;

create or replace function editorial.assert_asset_reviewer()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  if not util.has_capability(v_actor, 'asset_review') then
    raise exception 'not_authorised: this needs the asset review capability' using errcode = '42501';
  end if;
  return v_actor;
end;
$$;

-- ===========================================================================
-- 5. Studio reads
-- ===========================================================================
create or replace function public.studio_models()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  return pg_catalog.jsonb_build_object(
    'can_review', util.has_capability(v_actor, 'asset_review'),
    'budget', util.model_budget(),
    'licences', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', l.id, 'status', l.status, 'licence_kind', l.licence_kind,
               'source_repo', l.source_repo, 'pinned_version', l.pinned_version, 'spdx_id', l.spdx_id,
               'licence_file_sha256', l.licence_file_sha256,
               'licence_text_sha256', case when l.licence_text is null then null
                 else pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(l.licence_text, 'UTF8')), 'hex') end,
               'licence_text', l.licence_text, 'attribution', l.attribution, 'notice_text', l.notice_text,
               'statement_of_changes', l.statement_of_changes, 'trademark_notes', l.trademark_notes,
               'logo_removed', l.logo_removed, 'rights_holder', l.rights_holder,
               'reviewed_on', l.reviewed_on,
               'written_by_me', l.created_by = v_actor or l.updated_by = v_actor,
               'reviewed_by_me', l.reviewer_id = v_actor,
               'models', (select pg_catalog.count(*) from content.assets_3d a where a.asset_licence_id = l.id))
             order by l.created_at desc)
        from content.asset_licences l
       where l.licence_kind = 'open_licence'), '[]'::jsonb),
    'models', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', a.id, 'status', a.status, 'archived', a.archived_at is not null,
               'entity_id', e.id, 'entity_name', e.canonical_name, 'entity_slug', e.slug,
               'entity_published', e.published_version_id is not null and e.status <> 'withdrawn',
               'licence_id', l.id, 'licence_status', l.status, 'spdx_id', l.spdx_id, 'attribution', l.attribution,
               'storage_path', a.storage_path, 'fidelity_label', a.fidelity_label, 'fidelity_note', a.fidelity_note,
               'triangle_count', a.triangle_count, 'draw_calls', a.draw_calls, 'file_size_bytes', a.file_size_bytes,
               'named_nodes', pg_catalog.to_jsonb(a.named_nodes),
               'device_budget_result', a.device_budget_result, 'content_policy_check', a.content_policy_check,
               'fallback', (select pg_catalog.jsonb_build_object('storage_path', f.storage_path, 'alt_text', f.alt_text)
                              from content.assets_2d f where f.id = a.fallback_2d_asset_ids[1]),
               'uploaded_by_me', a.created_by = v_actor,
               'created_at', a.created_at)
             order by a.archived_at nulls first, a.created_at desc)
        from content.assets_3d a
        join content.entities e on e.id = a.entity_id
        join content.asset_licences l on l.id = a.asset_licence_id), '[]'::jsonb));
end;
$$;

-- ===========================================================================
-- 6. Licence records
-- ===========================================================================
create or replace function public.studio_save_asset_licence(p_fields jsonb, p_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id   uuid;
  v_spdx text := nullif(pg_catalog.btrim(p_fields ->> 'spdx_id'), '');
  v_sha  text := nullif(pg_catalog.lower(pg_catalog.btrim(p_fields ->> 'licence_file_sha256')), '');
  v_text text := nullif(pg_catalog.replace(coalesce(p_fields ->> 'licence_text', ''), E'\r\n', E'\n'), '');
begin
  perform editorial.assert_editor();
  if p_fields is null or pg_catalog.jsonb_typeof(p_fields) <> 'object' then
    raise exception 'fields_must_be_object' using errcode = '22023';
  end if;
  if v_spdx is not null and v_spdx not in ('BSD-3-Clause', 'BSD-2-Clause', 'MIT', 'Apache-2.0', 'CC-BY-4.0', 'CC0-1.0') then
    raise exception 'spdx_not_allowed: use a licence on the allow list' using errcode = '22023';
  end if;
  if v_sha is not null and v_sha !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_sha256: give the 64-character SHA-256 of the licence file' using errcode = '22023';
  end if;
  if p_id is null then
    insert into content.asset_licences (licence_kind, source_repo, pinned_version, spdx_id, licence_file_sha256,
                                        licence_text, attribution, notice_text, statement_of_changes,
                                        trademark_notes, logo_removed, rights_holder)
    values ('open_licence',
            nullif(pg_catalog.btrim(p_fields ->> 'source_repo'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'pinned_version'), ''),
            v_spdx, v_sha, v_text,
            nullif(pg_catalog.btrim(p_fields ->> 'attribution'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'notice_text'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'statement_of_changes'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'trademark_notes'), ''),
            case p_fields ->> 'logo_removed' when 'yes' then true when 'no' then false else null end,
            nullif(pg_catalog.btrim(p_fields ->> 'rights_holder'), ''))
    returning id into v_id;
    return v_id;
  end if;
  if exists (select 1 from content.asset_licences l where l.id = p_id and l.status = 'complete') then
    raise exception 'licence_locked: a complete licence record cannot be changed' using errcode = 'P0001';
  end if;
  -- Editing a rejected record sends it back for review.
  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  update content.asset_licences l
     set status = 'incomplete', reviewer_id = null, reviewed_on = null,
         source_repo = nullif(pg_catalog.btrim(p_fields ->> 'source_repo'), ''),
         pinned_version = nullif(pg_catalog.btrim(p_fields ->> 'pinned_version'), ''),
         spdx_id = v_spdx,
         licence_file_sha256 = v_sha,
         licence_text = v_text,
         attribution = nullif(pg_catalog.btrim(p_fields ->> 'attribution'), ''),
         notice_text = nullif(pg_catalog.btrim(p_fields ->> 'notice_text'), ''),
         statement_of_changes = nullif(pg_catalog.btrim(p_fields ->> 'statement_of_changes'), ''),
         trademark_notes = nullif(pg_catalog.btrim(p_fields ->> 'trademark_notes'), ''),
         logo_removed = case p_fields ->> 'logo_removed' when 'yes' then true when 'no' then false else null end,
         rights_holder = nullif(pg_catalog.btrim(p_fields ->> 'rights_holder'), '')
   where l.id = p_id
  returning l.id into v_id;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
  if v_id is null then
    raise exception 'licence_not_found' using errcode = 'P0002';
  end if;
  return v_id;
end;
$$;

-- An asset reviewer who did not write the record marks it complete, or rejects it.
create or replace function public.studio_review_asset_licence(p_id uuid, p_decision text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_asset_reviewer();
  v_l     content.asset_licences%rowtype;
begin
  select * into v_l from content.asset_licences where id = p_id;
  if not found then
    raise exception 'licence_not_found' using errcode = 'P0002';
  end if;
  if v_l.status = 'complete' then
    raise exception 'licence_locked: a complete licence record cannot be changed' using errcode = 'P0001';
  end if;
  if v_l.created_by = v_actor or v_l.updated_by = v_actor then
    raise exception 'four_eyes: someone other than the writer reviews a licence record' using errcode = 'P0001';
  end if;
  if p_decision = 'complete' then
    if v_l.spdx_id is null or v_l.licence_file_sha256 is null or v_l.source_repo is null
       or v_l.pinned_version is null or v_l.licence_text is null or v_l.attribution is null
       or v_l.statement_of_changes is null then
      raise exception 'licence_incomplete: fill in the licence, its file hash, the pinned source, the licence text, the attribution and the statement of changes'
        using errcode = 'P0001';
    end if;
    if pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_l.licence_text, 'UTF8')), 'hex') <> v_l.licence_file_sha256 then
      raise exception 'licence_hash_mismatch: the licence text does not match the recorded file hash' using errcode = 'P0001';
    end if;
    if v_l.logo_removed is distinct from true then
      raise exception 'logos_not_cleared: confirm that logos and decals are removed or absent' using errcode = 'P0001';
    end if;
  elsif p_decision <> 'rejected' then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  update content.asset_licences
     set status = p_decision::content.licence_status,
         reviewer_id = v_actor,
         reviewed_on = pg_catalog.current_date
   where id = p_id;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
end;
$$;

-- ===========================================================================
-- 7. Models
-- ===========================================================================
create or replace function public.studio_add_model(p_fields jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id      uuid;
  v_path    text := p_fields ->> 'storage_path';
  v_label   text := coalesce(p_fields ->> 'fidelity_label', 'derived_from_open_model');
  v_nodes   text[];
begin
  perform editorial.assert_editor();
  if v_path is null or v_path !~ '^models/[0-9a-f]{64}\.glb$' then
    raise exception 'invalid_storage_path' using errcode = '22023';
  end if;
  if v_label not in ('genuine_model', 'derived_from_open_model') then
    raise exception 'invalid_fidelity_label: a model of a real robot is genuine or derived from an open model'
      using errcode = '22023';
  end if;
  if not exists (select 1 from content.asset_licences l where l.id = (p_fields ->> 'asset_licence_id')::uuid) then
    raise exception 'licence_not_found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from content.entities e
                  where e.id = (p_fields ->> 'entity_id')::uuid and e.kind in ('robot', 'model')) then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  select coalesce(pg_catalog.array_agg(x), '{}') into v_nodes
    from pg_catalog.jsonb_array_elements_text(coalesce(p_fields -> 'named_nodes', '[]'::jsonb)) as t(x);
  insert into content.assets_3d (entity_id, asset_licence_id, storage_path, fidelity_label, fidelity_note,
                                 triangle_count, draw_calls, file_size_bytes, named_nodes)
  values ((p_fields ->> 'entity_id')::uuid, (p_fields ->> 'asset_licence_id')::uuid, v_path,
          v_label::content.fidelity_label, nullif(pg_catalog.btrim(p_fields ->> 'fidelity_note'), ''),
          nullif(p_fields ->> 'triangle_count', '')::int, nullif(p_fields ->> 'draw_calls', '')::int,
          nullif(p_fields ->> 'file_size_bytes', '')::bigint, v_nodes)
  returning id into v_id;
  return v_id;
end;
$$;

-- The 2D fallback: a still image of the same model, under the same licence.
create or replace function public.studio_set_model_fallback(p_id uuid, p_storage_path text, p_alt_text text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a  content.assets_3d%rowtype;
  v_2d uuid;
begin
  perform editorial.assert_editor();
  select * into v_a from content.assets_3d where id = p_id;
  if not found then
    raise exception 'model_not_found' using errcode = 'P0002';
  end if;
  if v_a.status <> 'draft' or v_a.archived_at is not null then
    raise exception 'model_locked: only a draft model can change' using errcode = 'P0001';
  end if;
  if p_storage_path is null or p_storage_path !~ '^fallbacks/[0-9a-f]{64}\.(png|webp|jpg)$' then
    raise exception 'invalid_storage_path' using errcode = '22023';
  end if;
  insert into content.assets_2d (entity_id, asset_licence_id, storage_path, media_kind, alt_text)
  values (v_a.entity_id, v_a.asset_licence_id, p_storage_path, 'render', pg_catalog.btrim(coalesce(p_alt_text, '')))
  returning id into v_2d;
  -- A new image has not been checked: the content check starts again.
  update content.assets_3d
     set fallback_2d_asset_ids = array[v_2d],
         content_policy_check = 'pending'
   where id = p_id;
end;
$$;

-- An asset reviewer who did not upload the model records the device budget and content checks.
create or replace function public.studio_set_model_checks(p_id uuid, p_device_budget text, p_content_policy text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_asset_reviewer();
  v_a     content.assets_3d%rowtype;
  v_b     jsonb := util.model_budget();
begin
  select * into v_a from content.assets_3d where id = p_id;
  if not found then
    raise exception 'model_not_found' using errcode = 'P0002';
  end if;
  if v_a.status <> 'draft' or v_a.archived_at is not null then
    raise exception 'model_locked: only a draft model can change' using errcode = 'P0001';
  end if;
  if v_a.created_by = v_actor then
    raise exception 'four_eyes: someone other than the uploader checks a model' using errcode = 'P0001';
  end if;
  if p_device_budget not in ('pending', 'pass', 'fail') or p_content_policy not in ('pending', 'pass', 'fail') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_device_budget = 'pass' and (v_a.triangle_count is null or v_a.draw_calls is null or v_a.file_size_bytes is null
       or v_a.triangle_count > (v_b ->> 'triangles')::int or v_a.draw_calls > (v_b ->> 'draw_calls')::int
       or v_a.file_size_bytes > (v_b ->> 'file_size_bytes')::bigint) then
    raise exception 'over_budget: the model is over the device budget' using errcode = 'P0001';
  end if;
  update content.assets_3d
     set device_budget_result = p_device_budget::content.check_result,
         content_policy_check = p_content_policy::content.check_result,
         last_reviewed_at = pg_catalog.now()
   where id = p_id;
  update content.assets_2d
     set content_policy_check = p_content_policy::content.check_result
   where id = any (v_a.fallback_2d_asset_ids);
end;
$$;

-- An asset reviewer who did not upload the model publishes it on a published profile. It
-- replaces any model the profile showed before.
create or replace function public.studio_publish_model(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_asset_reviewer();
  v_a      content.assets_3d%rowtype;
  v_e      content.entities%rowtype;
  v_status content.licence_status;
begin
  select * into v_a from content.assets_3d where id = p_id for update;
  if not found then
    raise exception 'model_not_found' using errcode = 'P0002';
  end if;
  if v_a.status <> 'draft' or v_a.archived_at is not null then
    raise exception 'model_locked: only a draft model can be published' using errcode = 'P0001';
  end if;
  if v_a.created_by = v_actor then
    raise exception 'four_eyes: someone other than the uploader publishes a model' using errcode = 'P0001';
  end if;
  select l.status into v_status from content.asset_licences l where l.id = v_a.asset_licence_id;
  if v_status is distinct from 'complete' then
    raise exception 'licence_not_complete: the licence record must be reviewed and complete' using errcode = 'P0001';
  end if;
  if v_a.device_budget_result <> 'pass' or v_a.content_policy_check <> 'pass' then
    raise exception 'checks_not_passed: the device budget and content checks must both pass' using errcode = 'P0001';
  end if;
  if pg_catalog.cardinality(v_a.fallback_2d_asset_ids) < 1 then
    raise exception 'fallback_missing: add a 2D fallback image first' using errcode = 'P0001';
  end if;
  select * into v_e from content.entities where id = v_a.entity_id;
  if v_e.published_version_id is null or v_e.status = 'withdrawn' or v_e.archived_at is not null then
    raise exception 'profile_not_published: publish the profile before its model' using errcode = 'P0001';
  end if;
  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  update content.assets_3d
     set archived_at = pg_catalog.now()
   where entity_id = v_a.entity_id and status = 'published' and archived_at is null;
  update content.assets_3d
     set status = 'published', published_version_id = v_e.published_version_id, last_reviewed_at = pg_catalog.now()
   where id = p_id;
  update content.assets_2d set status = 'published' where id = any (v_a.fallback_2d_asset_ids);
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
end;
$$;

-- Takes a model off the profile (or drops a draft). Any editor can do this.
create or replace function public.studio_archive_model(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform editorial.assert_editor();
  update content.assets_3d set archived_at = pg_catalog.now()
   where id = p_id and archived_at is null
  returning id into v_id;
  if v_id is null then
    raise exception 'model_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- ===========================================================================
-- 8. Public read: the live model of each published profile, with its licence notice
-- ===========================================================================
create or replace function public.published_models()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'slug', e.slug, 'name', e.canonical_name,
           'storage_path', a.storage_path, 'fidelity_label', a.fidelity_label, 'fidelity_note', a.fidelity_note,
           'attribution', l.attribution, 'spdx_id', l.spdx_id, 'rights_holder', l.rights_holder,
           'source_repo', l.source_repo, 'pinned_version', l.pinned_version,
           'statement_of_changes', l.statement_of_changes, 'notice_text', l.notice_text,
           'licence_text', l.licence_text,
           'fallback', (select pg_catalog.jsonb_build_object('storage_path', f.storage_path, 'alt_text', f.alt_text)
                          from content.assets_2d f
                         where f.id = a.fallback_2d_asset_ids[1] and f.status = 'published' and f.archived_at is null))
         order by e.canonical_name), '[]'::jsonb)
    from content.assets_3d a
    join content.entities e on e.id = a.entity_id
    join content.asset_licences l on l.id = a.asset_licence_id
   where a.status = 'published' and a.archived_at is null
     and l.status = 'complete'
     and e.published_version_id is not null and e.status <> 'withdrawn' and e.archived_at is null
     and not exists (select 1 from content.content_policy_flags f
                      where f.target_kind = 'entity' and f.target_id = e.id
                        and f.flag = 'sensitive_system_no_3d' and f.cleared_at is null);
$$;

revoke all on function content.asset_licences_guard() from public, anon, authenticated;
revoke all on function util.model_budget() from public, anon, authenticated;
revoke all on function editorial.assert_asset_reviewer() from public, anon, authenticated;
revoke all on function public.studio_models() from public, anon, authenticated;
revoke all on function public.studio_save_asset_licence(jsonb, uuid) from public, anon, authenticated;
revoke all on function public.studio_review_asset_licence(uuid, text) from public, anon, authenticated;
revoke all on function public.studio_add_model(jsonb) from public, anon, authenticated;
revoke all on function public.studio_set_model_fallback(uuid, text, text) from public, anon, authenticated;
revoke all on function public.studio_set_model_checks(uuid, text, text) from public, anon, authenticated;
revoke all on function public.studio_publish_model(uuid) from public, anon, authenticated;
revoke all on function public.studio_archive_model(uuid) from public, anon, authenticated;
revoke all on function public.published_models() from public, anon, authenticated;
grant execute on function public.studio_models() to authenticated;
grant execute on function public.studio_save_asset_licence(jsonb, uuid) to authenticated;
grant execute on function public.studio_review_asset_licence(uuid, text) to authenticated;
grant execute on function public.studio_add_model(jsonb) to authenticated;
grant execute on function public.studio_set_model_fallback(uuid, text, text) to authenticated;
grant execute on function public.studio_set_model_checks(uuid, text, text) to authenticated;
grant execute on function public.studio_publish_model(uuid) to authenticated;
grant execute on function public.studio_archive_model(uuid) to authenticated;
grant execute on function public.published_models() to anon, authenticated;
