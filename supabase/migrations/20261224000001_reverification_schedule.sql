-- RobotID — re-verification schedule (EVD-04, POL-14, STU-13 first cut; #DL20, AD12)
--
-- The footer promises "Every claim dated and re-verified on a published schedule". Until now
-- `content.claims.reverify_due_at` existed but nothing set it. This migration:
--   1. stores the intervals as a policy parameter (6 / 12 / 36 months by claim property);
--   2. sets `reverify_due_at` whenever `last_verified_at` or the property changes, and
--      backfills existing claims;
--   3. puts the due date in published snapshots, so profiles can show it;
--   4. gives editors a due-for-review queue and a way to record that a published claim was
--      re-checked against its source while the profile is reopened (the next version still
--      needs the full four-eyes review before readers see the new date).
--
-- The per-property mapping is a DRAFT (database_design.md §20 D14, gap G2: the property
-- vocabulary and half-lives are not yet decided). Admins can change it in
-- editorial.policy_parameters; changing it does not move existing due dates until a claim is
-- next verified.

-- ===========================================================================
-- 1. The schedule
-- ===========================================================================
insert into editorial.policy_parameters (key, value_json, rationale, source_ref) values
  ('reverify_months',
   '{"default": 12,
     "by_property": {
       "deployment": 6, "autonomy": 6, "capability": 6, "limitation": 6,
       "payload_kg": 12, "mass_kg": 12, "height_m": 12, "top_speed_m_s": 12,
       "battery_life_h": 12, "degrees_of_freedom": 12,
       "developer": 36, "first_shown": 36}}'::jsonb,
   'Months until a verified claim is due for re-verification, by claim property. Draft: '
   'where and how a robot is used, what it can do, its limits and its autonomy change fastest (6); '
   'specifications change with model revisions (12); historical facts rarely change (36). '
   'Any other property uses the default.',
   '#DL20; database_design.md §20 D14 (draft, pending G2)')
on conflict (key) do nothing;

-- Months for one property. Falls back to 12 when the parameter is missing or out of range,
-- so a bad edit can never stop claims from being saved.
create or replace function content.reverify_months(p_property text)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cfg    jsonb;
  v_months integer;
begin
  select p.value_json into v_cfg from editorial.policy_parameters p where p.key = 'reverify_months';
  begin
    v_months := coalesce((v_cfg -> 'by_property' ->> p_property)::integer, (v_cfg ->> 'default')::integer);
  exception when others then
    v_months := null;
  end;
  if v_months is null or v_months < 1 or v_months > 60 then
    v_months := 12;
  end if;
  return v_months;
end;
$$;

create or replace function content.claims_set_reverify_due()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.last_verified_at is null then
    new.reverify_due_at := null;
  else
    new.reverify_due_at := new.last_verified_at
                           + pg_catalog.make_interval(months => content.reverify_months(new.property));
  end if;
  return new;
end;
$$;

create trigger tg_claims__reverify_due
  before insert or update of last_verified_at, property on content.claims
  for each row execute function content.claims_set_reverify_due();

-- Backfill. Published claims are locked and every change records a change event and audit
-- columns; this is a derived date, not an editorial change, so those triggers are paused.
alter table content.claims disable trigger tg_claims__change_event;
alter table content.claims disable trigger tg_claims__audit;
select pg_catalog.set_config('app.workflow_txn', 'on', true);
update content.claims c
   set reverify_due_at = c.last_verified_at + pg_catalog.make_interval(months => content.reverify_months(c.property))
 where c.last_verified_at is not null;
select pg_catalog.set_config('app.workflow_txn', 'off', true);
alter table content.claims enable trigger tg_claims__audit;
alter table content.claims enable trigger tg_claims__change_event;

-- ===========================================================================
-- 2. Snapshots carry the due date (profiles render only from snapshots)
-- ===========================================================================
create or replace function editorial.build_entity_snapshot(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'entity', pg_catalog.jsonb_build_object(
      'id', e.id, 'kind', e.kind, 'slug', e.slug, 'canonical_name', e.canonical_name,
      'model', e.model, 'generation', e.generation, 'variant', e.variant,
      'deployment_status', e.deployment_status_code,
      'deployment_status_name', d.name,
      'deployment_status_evidenced_on', e.deployment_status_evidenced_on,
      'maturity_label', e.maturity_label_code,
      'maturity_label_name', m.name,
      'trl_band', e.trl_band, 'trl_is_editorial_inference', e.trl_is_editorial_inference,
      'use_contexts', pg_catalog.to_jsonb(e.use_contexts),
      'summary', e.summary,
      'non_affiliation_name', e.non_affiliation_name,
      'last_verified_at', e.last_verified_at),
    'claims', coalesce((
      select pg_catalog.jsonb_agg(
               pg_catalog.jsonb_build_object(
                 'id', c.id, 'property', c.property, 'value_json', c.value_json, 'unit', c.unit,
                 'value_raw_text', c.value_raw_text, 'qualifiers_json', c.qualifiers_json,
                 'rank', c.rank, 'evidence_class', c.evidence_class,
                 'confidence_band', c.confidence_band, 'show_unverified_label', c.show_unverified_label,
                 'is_allegation_disputed', c.is_allegation_disputed, 'inference', c.inference,
                 'valid_from', c.valid_from, 'valid_to', c.valid_to,
                 'last_verified_at', c.last_verified_at,
                 'reverify_due_at', c.reverify_due_at,
                 'references', coalesce((
                   select pg_catalog.jsonb_agg(
                            pg_catalog.jsonb_build_object(
                              'publisher', s.publisher, 'title', s.title, 'url', s.url,
                              'published_at', s.published_at, 'retrieved_at', ss.retrieved_at,
                              'fetch_mode', ss.fetch_mode, 'archived_url', ss.archived_url,
                              'quote_verbatim', r.quote_verbatim, 'locator', r.locator)
                            order by r.created_at, r.id)
                     from content.claim_references r
                     join staging.source_snapshots ss on ss.id = r.snapshot_id
                     join staging.sources s on s.id = ss.source_id
                    where r.claim_id = c.id and r.quote_verified),
                   '[]'::jsonb))
               order by c.property, c.id)
        from content.claims c
       where c.entity_id = e.id
         and c.status in ('approved', 'published')
         and c.rank <> 'deprecated'),
      '[]'::jsonb))
    from content.entities e
    left join content.deployment_statuses d on d.code = e.deployment_status_code
    left join content.maturity_labels m on m.code = e.maturity_label_code
   where e.id = p_entity_id;
$$;

-- ===========================================================================
-- 3. Re-verifying a published claim (editor, profile reopened)
-- ===========================================================================
-- Records that an editor re-checked a published claim's quote against its source. Allowed
-- only while the profile is reopened as a draft or in review, so the new date reaches
-- readers only through the next version's four-eyes review and publication. The claim's
-- writer cannot re-verify it. (Unlike claim review, the last editor may: approving a claim
-- makes the reviewer its last editor, which would leave nobody on a small team able to
-- re-check it.)
create or replace function editorial.reverify_claim(p_claim_id uuid, p_note text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_claim  content.claims%rowtype;
  v_status content.workflow_status;
  v_note   text := pg_catalog.btrim(coalesce(p_note, ''));
  v_out    content.claims%rowtype;
begin
  select c.* into v_claim from content.claims c where c.id = p_claim_id for update;
  if not found then
    raise exception 'claim_not_found' using errcode = 'P0002';
  end if;
  select e.status into v_status from content.entities e where e.id = v_claim.entity_id;
  if v_status in ('published', 'withdrawn') then
    raise exception 'profile_locked: reopen the published profile as a draft first' using errcode = 'P0001';
  end if;
  if v_claim.status <> 'published' or v_claim.rank = 'deprecated' then
    raise exception 'claim_not_published: only published claims kept in the next version are re-verified; review a new claim instead'
      using errcode = 'P0001';
  end if;
  if v_claim.created_by = v_actor then
    raise exception 'self_review: you wrote this claim; another editor must re-verify it'
      using errcode = 'P0001';
  end if;
  if not exists (select 1 from content.claim_references r where r.claim_id = p_claim_id and r.quote_verified) then
    raise exception 'claim_quote_not_verified: a claim needs a verified verbatim quote' using errcode = 'P0001';
  end if;
  if pg_catalog.char_length(v_note) < 5 then
    raise exception 'note_required: say what you checked' using errcode = '22023';
  end if;

  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('claim', p_claim_id, editorial.claim_version_hash(p_claim_id), 'claim', 'accept', 'staff', v_actor,
          pg_catalog.jsonb_build_object('reverification', true,
                                        'previous_verified_at', v_claim.last_verified_at),
          'Re-verified: ' || v_note);

  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  perform pg_catalog.set_config('app.actor_id', v_actor::text, true);
  update content.claims c set last_verified_at = pg_catalog.now()
   where c.id = p_claim_id
  returning c.* into v_out;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);

  return pg_catalog.jsonb_build_object('last_verified_at', v_out.last_verified_at,
                                       'reverify_due_at', v_out.reverify_due_at);
end;
$$;

create or replace function public.studio_reverify_claim(p_claim_id uuid, p_note text)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.reverify_claim(p_claim_id, p_note);
$$;

-- ===========================================================================
-- 4. Due-for-review queue (STU-13 first cut: claims only, no concepts yet)
-- ===========================================================================
-- Published, kept claims of live profiles that are overdue or fall due within p_within_days
-- (1–365, default 60), earliest first, at most 200 rows, plus the totals.
create or replace function public.studio_reverification_queue(p_within_days integer default 60)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_days   integer := least(greatest(coalesce(p_within_days, 60), 1), 365);
  v_until  timestamptz := pg_catalog.now() + pg_catalog.make_interval(days => v_days);
begin
  return (
    with due as (
      select c.id, c.entity_id, e.canonical_name, e.status as entity_status, c.property,
             c.value_raw_text, c.unit, c.last_verified_at, c.reverify_due_at,
             c.reverify_due_at <= pg_catalog.now() as overdue
        from content.claims c
        join content.entities e on e.id = c.entity_id
       where c.status = 'published'
         and c.rank <> 'deprecated'
         and e.status <> 'withdrawn'
         and e.archived_at is null
         and c.reverify_due_at is not null
         and c.reverify_due_at <= v_until)
    select pg_catalog.jsonb_build_object(
             'within_days', v_days,
             'overdue', (select pg_catalog.count(*) from due where overdue),
             'due_soon', (select pg_catalog.count(*) from due where not overdue),
             'items', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'claim_id', d.id, 'entity_id', d.entity_id, 'canonical_name', d.canonical_name,
                        'entity_status', d.entity_status, 'property', d.property,
                        'value_raw_text', d.value_raw_text, 'unit', d.unit,
                        'last_verified_at', d.last_verified_at, 'reverify_due_at', d.reverify_due_at,
                        'overdue', d.overdue)
                        order by d.reverify_due_at, d.id)
                 from (select * from due order by reverify_due_at, id limit 200) d), '[]'::jsonb))
  );
end;
$$;

-- ===========================================================================
-- 5. studio_entity shows each claim's due date
-- ===========================================================================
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
               'last_verified_at', c.last_verified_at, 'reverify_due_at', c.reverify_due_at, 'qualifiers_json', c.qualifiers_json,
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
-- ===========================================================================
-- Grants
-- ===========================================================================
revoke all on function content.reverify_months(text) from public, anon, authenticated;
revoke all on function content.claims_set_reverify_due() from public, anon, authenticated;
revoke all on function editorial.reverify_claim(uuid, text) from public, anon, authenticated;
revoke all on function public.studio_reverify_claim(uuid, text) from public, anon, authenticated;
revoke all on function public.studio_reverification_queue(integer) from public, anon, authenticated;
grant execute on function public.studio_reverify_claim(uuid, text) to authenticated;
grant execute on function public.studio_reverification_queue(integer) to authenticated;
