-- Updating, correcting and withdrawing published profiles (Revision 2.8 follow-up;
-- database_design.md §7.12 corrections, §10.4; Brief §11.2 #7; #DL38).
--
-- * A published profile can be reopened as a draft for its next version. The published
--   version stays public (it is an immutable snapshot) until the next version is published.
-- * Published claims cannot be edited. To drop or replace one, the editor retires it from the
--   next version (rank 'deprecated' with a reason) and adds a new claim. On the next publish
--   the retired claims become 'superseded'.
-- * A correction is a public note that the live version was wrong. It is logged against the
--   live version and appears in the public corrections log when the next version is published.
-- * A senior editor can withdraw a published profile: it leaves the public site at once, the
--   withdrawal and its reason are logged publicly, and the profile cannot be edited again.

-- ===========================================================================
-- 1. editorial.corrections
-- ===========================================================================
create table editorial.corrections (
  id                      uuid primary key default gen_random_uuid(),
  target_kind             content.content_kind not null,
  target_id               uuid not null,
  corrected_version_id    uuid not null references editorial.profile_versions(id) on delete restrict,
  superseding_version_id  uuid null references editorial.profile_versions(id) on delete restrict,
  summary_public          text not null check (pg_catalog.char_length(pg_catalog.btrim(summary_public)) between 10 and 1000),
  logged_at               timestamptz not null default now(),
  created_at              timestamptz not null default now(),
  created_by              uuid null references account.users(id) on delete restrict
);
create index ix_corrections__target on editorial.corrections (target_kind, target_id);
create trigger tg_corrections__created
  before insert on editorial.corrections
  for each row execute function util.set_created_columns();
create trigger tg_corrections__change_event
  after insert or update or delete on editorial.corrections
  for each row execute function util.record_change_event();

-- Corrections are a public record: only the superseding version may be filled in, once.
create or replace function editorial.corrections_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'append_only: corrections cannot be deleted' using errcode = 'P0001';
  end if;
  if old.superseding_version_id is not null
     or (pg_catalog.to_jsonb(new) - 'superseding_version_id') is distinct from (pg_catalog.to_jsonb(old) - 'superseding_version_id') then
    raise exception 'append_only: a logged correction cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_corrections__guard
  before update or delete on editorial.corrections
  for each row execute function editorial.corrections_guard();

alter table editorial.corrections enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table editorial.corrections force row level security;
  end if;
end
$$;
grant select on editorial.corrections to authenticated, pub_view_owner;
create policy corrections_select_staff on editorial.corrections
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy corrections_select_published on editorial.corrections
  for select to pub_view_owner using (superseding_version_id is not null);

-- ===========================================================================
-- 2. What the public sees: the published version stays visible while the next version is
--    drafted and reviewed; a withdrawn profile disappears.
-- ===========================================================================
drop policy entities_select_published on content.entities;
create policy entities_select_published on content.entities
  for select to pub_view_owner
  using (published_version_id is not null and status <> 'withdrawn' and archived_at is null);

create or replace view public.evidence_profiles
with (security_invoker = false, security_barrier = true)
as
select e.id              as entity_id,
       e.slug,
       e.kind,
       e.canonical_name,
       v.id              as version_id,
       v.version_no,
       v.snapshot_json,
       v.snapshot_sha256,
       v.created_at      as published_at
  from content.entities e
  join editorial.profile_versions v on v.id = e.published_version_id
 where e.status <> 'withdrawn'
   and e.archived_at is null;
comment on view public.evidence_profiles is
  'The live published version of each profile (also while its next version is drafted). Owner: pub_view_owner.';

-- ===========================================================================
-- 3. Locks: withdrawn profiles are final; published ones are reopened, not edited in place
-- ===========================================================================
create or replace function content.entities_published_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;
  if old.status = 'published' then
    raise exception 'profile_locked: reopen the published profile as a draft to change it'
      using errcode = 'P0001';
  end if;
  if old.status = 'withdrawn' then
    raise exception 'profile_withdrawn: a withdrawn profile cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function content.claims_entity_not_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status content.workflow_status;
begin
  if coalesce(pg_catalog.current_setting('app.workflow_txn', true), 'off') = 'on' then
    return new;
  end if;
  select e.status into v_status from content.entities e where e.id = new.entity_id;
  if v_status = 'published' then
    raise exception 'profile_locked: reopen the published profile as a draft to add claims' using errcode = 'P0001';
  end if;
  if v_status = 'withdrawn' then
    raise exception 'profile_withdrawn: a withdrawn profile cannot be changed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- 4. Workflow functions
-- ===========================================================================
-- Logs a correction against the live version. Public once the next version is published.
create or replace function editorial.log_correction(p_id uuid, p_summary text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_entity content.entities%rowtype;
  v_id     uuid;
begin
  perform editorial.assert_editor();
  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.published_version_id is null or v_entity.status = 'withdrawn' then
    raise exception 'not_published: only a published profile can be corrected' using errcode = 'P0001';
  end if;
  if pg_catalog.char_length(pg_catalog.btrim(coalesce(p_summary, ''))) < 10 then
    raise exception 'correction_summary_required: say publicly what was wrong (at least 10 characters)'
      using errcode = '22023';
  end if;
  insert into editorial.corrections (target_kind, target_id, corrected_version_id, summary_public)
  values ('entity', p_id, v_entity.published_version_id, pg_catalog.btrim(p_summary))
  returning id into v_id;
  return v_id;
end;
$$;

-- Reopens a published profile as a draft for its next version; optionally logs a correction.
create or replace function editorial.reopen_entity(p_id uuid, p_note text, p_correction text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_entity content.entities%rowtype;
begin
  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.status <> 'published' then
    raise exception 'illegal_transition: only a published profile can be reopened (it is %)', v_entity.status
      using errcode = 'P0001';
  end if;
  if pg_catalog.btrim(coalesce(p_note, '')) = '' then
    raise exception 'note_required: say why the profile is being updated' using errcode = '22023';
  end if;

  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  perform pg_catalog.set_config('app.actor_id', v_actor::text, true);
  update content.entities e set status = 'draft' where e.id = p_id;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);

  -- The reason is kept with the profile's review history.
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('entity', p_id, editorial.entity_version_hash(p_id), 'editorial', 'changes_requested', 'staff', v_actor,
          pg_catalog.jsonb_build_object('reopened_from_version',
            (select v.version_no from editorial.profile_versions v where v.id = v_entity.published_version_id)),
          'Reopened for the next version: ' || pg_catalog.btrim(p_note));

  if nullif(pg_catalog.btrim(coalesce(p_correction, '')), '') is not null then
    perform editorial.log_correction(p_id, p_correction);
  end if;
  return pg_catalog.jsonb_build_object('status', 'draft');
end;
$$;

-- Withdraws a published profile from the public site (senior editor or admin). Final.
create or replace function editorial.withdraw_entity(p_id uuid, p_reason text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_entity content.entities%rowtype;
  v_event  uuid;
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: withdrawing a profile needs a senior editor or admin' using errcode = '42501';
  end if;
  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.published_version_id is null or v_entity.status = 'withdrawn' then
    raise exception 'not_published: only a published profile can be withdrawn' using errcode = 'P0001';
  end if;
  if pg_catalog.char_length(pg_catalog.btrim(coalesce(p_reason, ''))) < 10 then
    raise exception 'withdrawal_reason_required: say publicly why the profile is withdrawn (at least 10 characters)'
      using errcode = '22023';
  end if;

  insert into editorial.publication_events (profile_version_id, event_kind, published_by, change_summary, cache_tags)
  values (v_entity.published_version_id, 'withdraw', v_actor, pg_catalog.btrim(p_reason),
          array['entity:' || p_id::text, 'entity-slug:' || v_entity.slug, 'robots'])
  returning id into v_event;

  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  perform pg_catalog.set_config('app.actor_id', v_actor::text, true);
  update content.entities e set status = 'withdrawn' where e.id = p_id;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
  return v_event;
end;
$$;

-- Retires a published claim from the next version, or puts it back.
create or replace function editorial.set_claim_retired(p_claim_id uuid, p_retired boolean, p_reason text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_claim  content.claims%rowtype;
  v_status content.workflow_status;
begin
  select c.* into v_claim from content.claims c where c.id = p_claim_id for update;
  if not found then
    raise exception 'claim_not_found' using errcode = 'P0002';
  end if;
  select e.status into v_status from content.entities e where e.id = v_claim.entity_id;
  if v_status in ('published', 'withdrawn') then
    raise exception 'profile_locked: reopen the published profile as a draft first' using errcode = 'P0001';
  end if;
  if v_claim.status <> 'published' then
    raise exception 'claim_not_published: only published claims are retired; delete a draft claim instead'
      using errcode = 'P0001';
  end if;
  if p_retired and pg_catalog.char_length(pg_catalog.btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'retire_reason_required: say why the claim leaves the next version' using errcode = '22023';
  end if;

  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  perform pg_catalog.set_config('app.actor_id', v_actor::text, true);
  update content.claims c
     set rank = case when p_retired then 'deprecated' else 'preferred' end::content.claim_rank,
         deprecation_reason = case when p_retired then pg_catalog.btrim(p_reason) end
   where c.id = p_claim_id;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
end;
$$;

-- When a new version is published: retired claims become superseded and open corrections
-- point at the new version (which makes them public).
create or replace function editorial.on_new_published_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update content.claims c
     set status = 'superseded'
   where c.entity_id = new.id and c.status = 'published' and c.rank = 'deprecated';
  update editorial.corrections k
     set superseding_version_id = new.published_version_id
   where k.target_kind = 'entity' and k.target_id = new.id and k.superseding_version_id is null;
  return null;
end;
$$;
create trigger tg_entities__new_published_version
  after update of published_version_id on content.entities
  for each row
  when (new.published_version_id is distinct from old.published_version_id and new.published_version_id is not null)
  execute function editorial.on_new_published_version();

-- ===========================================================================
-- 5. public.corrections_log (database_design.md §9.3; Brief §11.2 #7)
-- ===========================================================================
grant usage, create on schema public to pub_view_owner;

create view public.corrections_log
with (security_invoker = false, security_barrier = true)
as
select k.id,
       'correction'::text                                   as kind,
       vn.snapshot_json -> 'entity' ->> 'slug'              as slug,
       vn.snapshot_json -> 'entity' ->> 'canonical_name'    as name,
       k.summary_public                                     as summary,
       vo.version_no                                        as corrected_version_no,
       vn.version_no                                        as new_version_no,
       vn.created_at                                        as logged_at
  from editorial.corrections k
  join editorial.profile_versions vo on vo.id = k.corrected_version_id
  join editorial.profile_versions vn on vn.id = k.superseding_version_id
 where k.target_kind = 'entity'
union all
select p.id,
       'withdrawal'::text,
       v.snapshot_json -> 'entity' ->> 'slug',
       v.snapshot_json -> 'entity' ->> 'canonical_name',
       p.change_summary,
       v.version_no,
       null::int,
       p.created_at
  from editorial.publication_events p
  join editorial.profile_versions v on v.id = p.profile_version_id
 where p.event_kind = 'withdraw' and v.content_kind = 'entity';
comment on view public.corrections_log is
  'Public corrections and withdrawals of published profiles (summaries only). Owner: pub_view_owner.';

revoke all on public.corrections_log from public, anon, authenticated;
grant select on public.corrections_log to anon, authenticated;
alter view public.corrections_log owner to pub_view_owner;

revoke create on schema public from pub_view_owner;

-- ===========================================================================
-- 6. Studio RPC wrappers
-- ===========================================================================
create or replace function public.studio_reopen_entity(p_id uuid, p_note text, p_correction text default null)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.reopen_entity(p_id, p_note, p_correction);
$$;

create or replace function public.studio_log_correction(p_id uuid, p_summary text)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.log_correction(p_id, p_summary);
$$;

create or replace function public.studio_withdraw_entity(p_id uuid, p_reason text)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.withdraw_entity(p_id, p_reason);
$$;

create or replace function public.studio_set_claim_retired(p_claim_id uuid, p_retired boolean, p_reason text default null)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.set_claim_retired(p_claim_id, p_retired, p_reason);
$$;

revoke all on function editorial.log_correction(uuid, text) from public, anon, authenticated;
revoke all on function editorial.reopen_entity(uuid, text, text) from public, anon, authenticated;
revoke all on function editorial.withdraw_entity(uuid, text) from public, anon, authenticated;
revoke all on function editorial.set_claim_retired(uuid, boolean, text) from public, anon, authenticated;
revoke all on function editorial.on_new_published_version() from public, anon, authenticated;
revoke all on function editorial.corrections_guard() from public, anon, authenticated;
revoke all on function public.studio_reopen_entity(uuid, text, text) from public, anon, authenticated;
revoke all on function public.studio_log_correction(uuid, text) from public, anon, authenticated;
revoke all on function public.studio_withdraw_entity(uuid, text) from public, anon, authenticated;
revoke all on function public.studio_set_claim_retired(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.studio_reopen_entity(uuid, text, text) to authenticated;
grant execute on function public.studio_log_correction(uuid, text) to authenticated;
grant execute on function public.studio_withdraw_entity(uuid, text) to authenticated;
grant execute on function public.studio_set_claim_retired(uuid, boolean, text) to authenticated;

-- studio_entity: the live version number, retirement reasons and corrections.
create or replace function public.studio_entity(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
  v_out   jsonb;
begin
  select pg_catalog.jsonb_build_object(
    'entity', pg_catalog.jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'canonical_name', e.canonical_name, 'slug', e.slug,
      'model', e.model, 'generation', e.generation, 'variant', e.variant,
      'manufacturer_id', e.manufacturer_id,
      'deployment_status_code', e.deployment_status_code,
      'deployment_status_evidenced_on', e.deployment_status_evidenced_on,
      'maturity_label_code', e.maturity_label_code,
      'maturity_label_derived_code', e.maturity_label_derived_code,
      'maturity_override_rationale', e.maturity_override_rationale,
      'summary', e.summary, 'non_affiliation_name', e.non_affiliation_name,
      'status', e.status, 'published_version_id', e.published_version_id,
      'created_by_me', e.created_by = v_actor, 'updated_at', e.updated_at,
      'live_version_no', (select v.version_no from editorial.profile_versions v where v.id = e.published_version_id)),
    'claims', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', c.id, 'property', c.property, 'value_raw_text', c.value_raw_text, 'unit', c.unit,
               'evidence_class', c.evidence_class, 'confidence', c.confidence,
               'confidence_band', c.confidence_band, 'show_unverified_label', c.show_unverified_label,
               'capability_status', c.capability_status, 'rank', c.rank, 'status', c.status,
               'last_verified_at', c.last_verified_at, 'qualifiers_json', c.qualifiers_json,
               'deprecation_reason', c.deprecation_reason,
               'written_by_me', (c.created_by = v_actor or c.updated_by = v_actor),
               'references', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'id', r.id, 'quote', r.quote_verbatim, 'verified', r.quote_verified,
                          'locator', r.locator, 'publisher', s.publisher, 'title', s.title, 'url', s.url,
                          'retrieved_at', ss.retrieved_at, 'fetch_mode', ss.fetch_mode)
                          order by r.created_at, r.id)
                   from content.claim_references r
                   join staging.source_snapshots ss on ss.id = r.snapshot_id
                   join staging.sources s on s.id = ss.source_id
                  where r.claim_id = c.id), '[]'::jsonb))
             order by c.property, c.created_at)
        from content.claims c where c.entity_id = e.id), '[]'::jsonb),
    'gate', editorial.entity_review_gate(e.id),
    'corrections', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', k.id, 'summary', k.summary_public, 'logged_at', k.logged_at,
               'corrected_version_no', vo.version_no, 'new_version_no', vn.version_no)
             order by k.logged_at desc)
        from editorial.corrections k
        join editorial.profile_versions vo on vo.id = k.corrected_version_id
        left join editorial.profile_versions vn on vn.id = k.superseding_version_id
       where k.target_kind = 'entity' and k.target_id = e.id), '[]'::jsonb),
    'submitted_by_me', coalesce((editorial.entity_review_gate(e.id) ->> 'submitted_by')::uuid = v_actor, false),
    'last_checks', (
      select pg_catalog.jsonb_build_object('decision', r.decision, 'decided_at', r.decided_at,
                                           'failures', r.checklist_json -> 'failures')
        from editorial.reviews r
       where r.target_kind = 'entity' and r.target_id = e.id and r.review_stage = 'automated_checks'
       order by r.decided_at desc, r.created_at desc limit 1),
    'reviews', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'stage', r.review_stage, 'decision', r.decision, 'notes', r.notes,
               'decided_at', r.decided_at, 'by_me', r.reviewer_id = v_actor,
               'current', r.target_version_hash = editorial.entity_version_hash(e.id))
             order by r.decided_at desc, r.created_at desc)
        from editorial.reviews r
       where r.target_kind = 'entity' and r.target_id = e.id), '[]'::jsonb),
    'versions', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'version_no', v.version_no, 'created_at', v.created_at,
               'change_summary', p.change_summary)
             order by v.version_no desc)
        from editorial.profile_versions v
        left join editorial.publication_events p on p.profile_version_id = v.id and p.event_kind = 'publish'
       where v.content_kind = 'entity' and v.content_id = e.id), '[]'::jsonb))
    into v_out
    from content.entities e
   where e.id = p_id;
  return v_out;  -- null when not found
end;
$$;
