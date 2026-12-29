-- STU-10: the images of a concept, with a provenance log and a checklist (product_backlog.md STU-10;
-- database_design.md §7.8 concept_assets).
--
--   an editor adds an image and says how it was made and under which rights
--     -> an asset reviewer who did not add it answers seven checks -> approved or rejected
--     -> one approved image is the concept's main image, without which it cannot be submitted
--
-- Images are part of the version that the concept's reviewers read. They change only while the
-- concept is a draft. The fiction label and the caption are written here, never typed.
--
-- Differences from the design, until something needs the rest: only still images (3D models and
-- clips, with their columns, come with C3D); a check that the label is on the image itself is
-- added; the uplift test of an image is a question in the concept's policy review, so there is no
-- uplift_review_id; the C2PA columns wait for a way to sign or verify files.

create type content.imagery_provenance as enum ('commissioned', 'human_made', 'ai_generated', 'composite');
create type content.ai_involvement as enum ('none', 'ai_reference_only', 'ai_assisted', 'ai_generated');
create type content.iptc_digital_source_type as enum ('trainedAlgorithmicMedia',
  'compositeWithTrainedAlgorithmicMedia', 'digitalCapture', 'digitalArt', 'not_applicable');
create type content.concept_asset_kind as enum ('image_2d', 'model_3d', 'animation_clip');
grant usage on type content.imagery_provenance, content.ai_involvement, content.iptc_digital_source_type,
  content.concept_asset_kind to authenticated;

create table content.concept_assets (
  id                               uuid primary key default gen_random_uuid(),
  concept_id                       uuid not null references content.speculative_concepts(id) on delete cascade,
  asset_kind                       content.concept_asset_kind not null default 'image_2d' check (asset_kind = 'image_2d'),
  version_no                       int not null check (version_no >= 1),
  storage_path                     text not null check (storage_path ~ '^images/[0-9a-f]{64}\.(png|webp|jpg)$'),
  asset_licence_id                 uuid not null references content.asset_licences(id) on delete restrict,
  imagery_provenance               content.imagery_provenance not null,
  ai_involvement                   content.ai_involvement not null,
  ai_generated                     boolean not null generated always as (imagery_provenance in ('ai_generated', 'composite')) stored,
  generator_tool                   text null,
  generated_on                     date null,
  iptc_digital_source_type         content.iptc_digital_source_type not null,
  visible_label_text               text not null,
  caption                          text not null,
  alt_text                         text not null check (char_length(btrim(alt_text)) between 10 and 500),
  human_contribution_log           jsonb not null check (
    jsonb_typeof(human_contribution_log) = 'array' and jsonb_array_length(human_contribution_log) > 0),
  prompts_and_iterations           jsonb null,
  visible_label_check              content.check_result not null default 'pending',
  weapon_component_check           content.check_result not null default 'pending',
  real_military_resemblance_check  content.check_result not null default 'pending',
  real_person_venue_check          content.check_result not null default 'pending',
  likeness_check                   content.check_result not null default 'pending',
  content_policy_check             content.check_result not null default 'pending',
  status                           content.workflow_status not null default 'draft' check (
    status in ('draft', 'approved', 'rejected')),
  archived_at                      timestamptz null,
  created_at                       timestamptz not null default now(),
  updated_at                       timestamptz not null default now(),
  created_by                       uuid null references account.users(id) on delete set null,
  updated_by                       uuid null references account.users(id) on delete set null,
  unique (concept_id, version_no),
  constraint ck_concept_assets__involvement_matches_provenance check (
       (imagery_provenance = 'ai_generated' and ai_involvement = 'ai_generated')
    or (imagery_provenance = 'composite' and ai_involvement = 'ai_assisted')
    or (imagery_provenance in ('commissioned', 'human_made') and ai_involvement in ('none', 'ai_reference_only'))),
  constraint ck_concept_assets__ai_has_generator check (
    imagery_provenance not in ('ai_generated', 'composite')
    or (generator_tool is not null and generated_on is not null and prompts_and_iterations is not null)),
  constraint ck_concept_assets__iptc check (
        (imagery_provenance <> 'ai_generated' or iptc_digital_source_type = 'trainedAlgorithmicMedia')
    and (imagery_provenance <> 'composite' or iptc_digital_source_type = 'compositeWithTrainedAlgorithmicMedia')),
  constraint ck_concept_assets__fiction_label check (visible_label_text like 'SPECULATIVE CONCEPT — FICTIONAL%'),
  constraint ck_concept_assets__ai_label check (
    imagery_provenance not in ('ai_generated', 'composite') or visible_label_text ilike '%AI-generated illustration%'),
  constraint ck_concept_assets__approved_checks check (
    status <> 'approved' or (
      visible_label_check = 'pass' and weapon_component_check = 'pass' and real_military_resemblance_check = 'pass'
      and real_person_venue_check = 'pass' and likeness_check = 'pass' and content_policy_check = 'pass'))
);
comment on table content.concept_assets is
  'Images of fictional concepts, with how they were made. Never linked to an entity, so never shown on a real robot.';
create index ix_concept_assets__licence on content.concept_assets (asset_licence_id);
create unique index uq_concept_assets__path on content.concept_assets (concept_id, storage_path) where archived_at is null;

create trigger tg_concept_assets__audit
  before insert or update on content.concept_assets
  for each row execute function util.set_audit_columns();
create trigger tg_concept_assets__change_event
  after insert or update or delete on content.concept_assets
  for each row execute function util.record_change_event();

-- Staff read; only the functions below write.
alter table content.concept_assets enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.concept_assets force row level security;
  end if;
end
$$;
grant select on content.concept_assets to authenticated;
create policy concept_assets_select_staff on content.concept_assets
  for select to authenticated using ((select util.has_staff_role('editor')));

alter table content.speculative_concepts
  add column hero_concept_asset_2d_id uuid null references content.concept_assets(id) on delete set null;
create index ix_speculative_concepts__hero on content.speculative_concepts (hero_concept_asset_2d_id);

-- ===========================================================================
-- 1. Where the files are: a private bucket, so an unreviewed image has no public address
-- ===========================================================================
do $$
begin
  if pg_catalog.to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('concept-images', 'concept-images', false, 5242880, array['image/png', 'image/webp', 'image/jpeg'])
    on conflict (id) do update
      set public = excluded.public,
          file_size_limit = excluded.file_size_limit,
          allowed_mime_types = excluded.allowed_mime_types;
    execute 'drop policy if exists concept_images_staff_upload on storage.objects';
    execute 'drop policy if exists concept_images_staff_read on storage.objects';
    execute $p$create policy concept_images_staff_read on storage.objects for select to authenticated
      using (bucket_id = 'concept-images' and (select util.has_staff_role('editor')))$p$;
    -- Nobody replaces or deletes a file through the API: its name is the hash of its content.
    execute $p$create policy concept_images_staff_upload on storage.objects for insert to authenticated
      with check (bucket_id = 'concept-images' and name ~ '^images/[0-9a-f]{64}\.(png|webp|jpg)$'
                  and (select util.has_staff_role('editor')))$p$;
  end if;
end
$$;

-- ===========================================================================
-- 2. The main image counts for submission, and images are part of the reviewed version
-- ===========================================================================
create function editorial.concept_has_main_image(p_concept_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from content.speculative_concepts s
                   join content.concept_assets a on a.id = s.hero_concept_asset_2d_id
                  where s.id = p_concept_id and a.concept_id = s.id and a.status = 'approved' and a.archived_at is null);
$$;

create or replace function editorial.concept_missing_count(p_concept_id uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_array_length(editorial.concept_element_gaps(p_concept_id))
       + pg_catalog.jsonb_array_length(editorial.concept_text_gaps(p_concept_id))
       + editorial.concept_panels_missing(p_concept_id)
       + case when editorial.concept_has_main_image(p_concept_id) then 0 else 1 end;
$$;

create or replace function editorial.concept_content_hash(p_concept_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.jsonb_build_object(
           'code_name', s.code_name, 'premise', s.premise, 'hazard', s.hazard_sensitivity, 'level', s.development_level,
           'elements', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      e.id, e.element_type, e.body, e.tier_code, e.trl_band, e.perspective, e.source_snapshot_id,
                      e.quote_verbatim, e.is_forward_looking_target,
                      (select pg_catalog.jsonb_agg(x.basis_element_id order by x.basis_element_id)
                         from content.concept_element_extrapolations x where x.he_element_id = e.id)) order by e.id)
               from content.concept_elements e where e.concept_id = s.id),
           'perspectives', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      p.perspective, p.sections_json, p.companion_section, p.who_benefits, p.who_bears_risk,
                      p.content_note) order by p.perspective)
               from content.concept_perspectives p where p.concept_id = s.id),
           'safeguards', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      m.id, m.safeguard_type, m.response, m.actor, m.reference, m.exists_today) order by m.id)
               from content.futures_mitigations m
               join content.concept_perspectives p on p.id = m.concept_perspective_id
              where p.concept_id = s.id),
           'images', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      a.id, a.storage_path, a.caption, a.alt_text, a.id = s.hero_concept_asset_2d_id) order by a.id)
               from content.concept_assets a
              where a.concept_id = s.id and a.status = 'approved' and a.archived_at is null),
           'panels', (
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_array(
                      n.id, n.topic, n.body, n.what_would_have_to_be_true, n.cited_element_ids) order by n.id)
               from content.concept_panels n where n.concept_id = s.id))::text, 'UTF8')), 'hex')
    from content.speculative_concepts s
   where s.id = p_concept_id;
$$;

create or replace function editorial.concept_is_contributor(p_concept_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from content.speculative_concepts s
                  where s.id = p_concept_id and s.created_by = p_user_id)
      or exists (select 1 from content.concept_elements e
                  where e.concept_id = p_concept_id and p_user_id in (e.created_by, e.updated_by))
      or exists (select 1 from content.concept_perspectives p
                  where p.concept_id = p_concept_id and p_user_id in (p.created_by, p.updated_by))
      or exists (select 1 from content.futures_mitigations m
                   join content.concept_perspectives p on p.id = m.concept_perspective_id
                  where p.concept_id = p_concept_id and p_user_id in (m.created_by, m.updated_by))
      or exists (select 1 from content.concept_panels n
                  where n.concept_id = p_concept_id and p_user_id in (n.created_by, n.updated_by))
      or exists (select 1 from content.concept_assets a
                  where a.concept_id = p_concept_id and a.archived_at is null and a.created_by = p_user_id)
      or exists (select 1 from editorial.reviews r
                  where r.target_kind = 'speculative_concept' and r.target_id = p_concept_id
                    and r.review_stage = 'automated_checks' and r.reviewer_id = p_user_id
                    and r.target_version_hash = editorial.concept_content_hash(p_concept_id));
$$;

-- As in 20270114000001, with the question about images in the uplift test.
create or replace function public.studio_review_concept(p_fields jsonb, p_id uuid, p_version text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := editorial.assert_editor();
  v_concept content.speculative_concepts%rowtype;
  v_pass    boolean := (p_fields ->> 'decision') = 'pass';
  v_notes   text := nullif(pg_catalog.btrim(coalesce(p_fields ->> 'notes', '')), '');
  v_answers jsonb := '{}'::jsonb;
  v_uplift  content.review_decision;
  v_stage   content.review_stage;
  v_result  content.review_decision;
  v_next    content.workflow_status;
  v_hash    text;
  v_key     text;
begin
  if (p_fields ->> 'decision') is null or p_fields ->> 'decision' not in ('pass', 'return') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  select s.* into v_concept from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_concept.status not in ('editorial_review', 'policy_review', 'second_approval')
     or p_fields ->> 'stage' is distinct from v_concept.status::text then
    raise exception 'concept_moved_on: it is %', v_concept.status using errcode = 'P0001';
  end if;
  v_hash := editorial.concept_content_hash(p_id);
  if p_version is distinct from v_hash then
    raise exception 'concept_changed: read it again before deciding' using errcode = 'P0001';
  end if;
  if editorial.concept_is_contributor(p_id, v_actor) then
    raise exception 'self_review: someone who wrote a part of the concept cannot review it' using errcode = 'P0001';
  end if;
  -- A concept submitted before images were part of it cannot pass without one.
  if v_pass and editorial.concept_missing_count(p_id) > 0 then
    raise exception 'concept_incomplete: send it back so that the missing parts can be added' using errcode = 'P0001';
  end if;

  if v_concept.status = 'policy_review' then
    if not util.has_capability(v_actor, 'policy_review') then
      raise exception 'not_authorised: policy reviews need the policy_review capability' using errcode = '42501';
    end if;
    foreach v_key in array array['uplift', 'figures', 'image', 'method', 'brief'] loop
      if coalesce(p_fields -> 'answers' ->> v_key, '') not in ('no', 'yes', 'unsure') then
        raise exception 'uplift_answers_required: answer every question of the uplift test' using errcode = '22023';
      end if;
      v_answers := v_answers || pg_catalog.jsonb_build_object(v_key, p_fields -> 'answers' ->> v_key);
    end loop;
    v_uplift := case when exists (select 1 from pg_catalog.jsonb_each_text(v_answers) a where a.value = 'yes') then 'fail'
                     when exists (select 1 from pg_catalog.jsonb_each_text(v_answers) a where a.value = 'unsure') then 'unsure'
                     else 'pass' end::content.review_decision;
    -- One doubtful answer is enough to send it back, whatever the reviewer chose.
    v_pass := v_pass and v_uplift = 'pass';
  elsif v_concept.status = 'second_approval' then
    if util.staff_role_of(v_actor) is distinct from 'senior_editor'::editorial.staff_role then
      raise exception 'not_authorised: second approval needs a senior editor' using errcode = '42501';
    end if;
    if editorial.concept_reviewed_by(p_id, v_actor) then
      raise exception 'self_review: the second approver did no earlier review of this version' using errcode = 'P0001';
    end if;
  end if;

  -- The uplift test is answered in writing, and everyone who sends a concept back says why.
  if (not v_pass or v_concept.status = 'policy_review')
     and coalesce(pg_catalog.char_length(v_notes), 0) not between 10 and 2000 then
    raise exception 'concept_review_notes_required: say why, in 10 to 2000 characters' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_notes) > 2000 then
    raise exception 'concept_review_notes_required: at most 2000 characters' using errcode = '22023';
  end if;
  if v_pass and coalesce(p_fields ->> 'confirmed', '') <> 'true' then
    raise exception 'concept_read_required: confirm that you read every part' using errcode = '22023';
  end if;

  if v_concept.status = 'editorial_review' then
    v_stage := 'editorial';
    v_result := case when v_pass then 'accept' else 'changes_requested' end::content.review_decision;
    v_next := 'policy_review';
  elsif v_concept.status = 'policy_review' then
    v_stage := 'policy';
    v_result := case when v_pass then 'pass' else 'fail' end::content.review_decision;
    v_next := 'second_approval';
    insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                   reviewer_kind, reviewer_id, checklist_json, notes)
    values ('speculative_concept', p_id, v_hash, 'uplift_test', v_uplift, 'staff', v_actor,
            pg_catalog.jsonb_build_object('answers', v_answers), v_notes);
  else
    v_stage := 'second_approval';
    v_result := case when v_pass then 'accept' else 'reject' end::content.review_decision;
    v_next := case when editorial.concept_requires_external(p_id) then 'external_review' else 'approved' end::content.workflow_status;
  end if;
  if not v_pass then
    v_next := 'draft';
  end if;

  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('speculative_concept', p_id, v_hash, v_stage, v_result, 'staff', v_actor,
          pg_catalog.jsonb_build_object('read_every_part', v_pass), v_notes);
  update content.speculative_concepts s set status = v_next where s.id = p_id;
  return v_next::text;
end;
$$;

-- ===========================================================================
-- 3. What the Studio shows
-- ===========================================================================
create function public.studio_concept_images(p_concept_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  return (
    select pg_catalog.jsonb_build_object(
             'id', s.id, 'code_name', s.code_name, 'status', s.status,
             'can_review', util.has_capability(v_actor, 'asset_review'),
             'has_main', editorial.concept_has_main_image(s.id),
             'images', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', a.id, 'version_no', a.version_no, 'status', a.status, 'path', a.storage_path,
                        'main', coalesce(a.id = s.hero_concept_asset_2d_id, false),
                        'made', a.ai_involvement, 'caption', a.caption, 'alt_text', a.alt_text,
                        'contributions', a.human_contribution_log, 'prompts', a.prompts_and_iterations ->> 'text',
                        'rights_ref', coalesce(l.generator_terms_ref, l.commission_contract_ref),
                        'rights_checked_on', l.generator_terms_checked_on, 'rights_note', l.rights_assignment,
                        'by_me', coalesce(a.created_by = v_actor, false),
                        'review_notes', (select r.notes from editorial.reviews r
                                          where r.target_kind = 'concept_asset' and r.target_id = a.id
                                          order by r.decided_at desc limit 1))
                      order by a.version_no desc)
                 from content.concept_assets a
                 join content.asset_licences l on l.id = a.asset_licence_id
                where a.concept_id = s.id and a.archived_at is null), '[]'::jsonb))
      from content.speculative_concepts s
     where s.id = p_concept_id);  -- null when not found
end;
$$;

-- ===========================================================================
-- 4. Adding, reviewing, choosing, removing
-- ===========================================================================
-- p_fields: path, made (none | ai_reference_only | ai_assisted | ai_generated), maker, contribution,
--           made_on, tool and prompts (AI), rights_ref, rights_checked_on (AI), rights_note (people), alt_text
create function public.studio_add_concept_image(p_concept_id uuid, p_fields jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id      uuid;
  v_licence uuid;
  v_path    text := coalesce(p_fields ->> 'path', '');
  v_made    text := coalesce(p_fields ->> 'made', '');
  v_ai      boolean := v_made in ('ai_assisted', 'ai_generated');
  v_maker   text := pg_catalog.btrim(coalesce(p_fields ->> 'maker', ''));
  v_did     text := pg_catalog.btrim(coalesce(p_fields ->> 'contribution', ''));
  v_tool    text := pg_catalog.btrim(coalesce(p_fields ->> 'tool', ''));
  v_prompts text := pg_catalog.btrim(coalesce(p_fields ->> 'prompts', ''));
  v_ref     text := pg_catalog.btrim(coalesce(p_fields ->> 'rights_ref', ''));
  v_note    text := pg_catalog.btrim(coalesce(p_fields ->> 'rights_note', ''));
  v_alt     text := pg_catalog.btrim(coalesce(p_fields ->> 'alt_text', ''));
  v_on      text := coalesce(p_fields ->> 'made_on', '');
  v_checked text := coalesce(p_fields ->> 'rights_checked_on', '');
  v_label   text;
  v_caption text;
begin
  perform editorial.assert_concept_draft(p_concept_id);
  if v_path !~ '^images/[0-9a-f]{64}\.(png|webp|jpg)$' then
    raise exception 'invalid_storage_path' using errcode = '22023';
  end if;
  if v_made not in ('none', 'ai_reference_only', 'ai_assisted', 'ai_generated')
     or pg_catalog.char_length(v_maker) not between 2 and 200
     or pg_catalog.char_length(v_did) not between 10 and 2000
     or pg_catalog.char_length(v_ref) not between 3 and 500
     or pg_catalog.char_length(v_alt) not between 10 and 500
     or v_on !~ '^\d{4}-\d{2}-\d{2}$'
     or (v_ai and (pg_catalog.char_length(v_tool) not between 2 and 120
                   or pg_catalog.char_length(v_prompts) not between 10 and 5000
                   or v_checked !~ '^\d{4}-\d{2}-\d{2}$'))
     or (not v_ai and pg_catalog.char_length(v_note) not between 10 and 1000) then
    raise exception 'image_record_incomplete: say how the image was made, by whom and under which rights'
      using errcode = '22023';
  end if;
  if v_on::date > current_date or (v_ai and v_checked::date > current_date) then
    raise exception 'image_record_incomplete: a date is in the future' using errcode = '22023';
  end if;
  if exists (select 1 from content.concept_assets a
              where a.concept_id = p_concept_id and a.storage_path = v_path and a.archived_at is null) then
    raise exception 'image_exists: the concept already has this image' using errcode = 'P0001';
  end if;

  v_label := 'SPECULATIVE CONCEPT — FICTIONAL. ' || case when v_ai then 'AI-generated illustration' else 'Artist''s concept' end;
  v_caption := case
    when v_ai then v_label || ' (artist''s concept), ' || v_tool
      || case when v_made = 'ai_assisted' then ', edited by ' || v_maker else '' end
      || ', ' || pg_catalog.to_char(v_on::date, 'FMDD FMMonth YYYY') || '. Not a real device; not a photograph.'
    else v_label || ' by ' || v_maker || '. Not a real device.' end;

  insert into content.asset_licences (licence_kind, generator_terms_ref, generator_terms_checked_on,
                                      commission_contract_ref, rights_assignment, rights_holder)
  values (case when v_ai then 'generator_terms' else 'commission_contract' end,
          case when v_ai then v_ref end, case when v_ai then v_checked::date end,
          case when not v_ai then v_ref end, nullif(v_note, ''), v_maker)
  returning id into v_licence;

  insert into content.concept_assets (concept_id, version_no, storage_path, asset_licence_id, imagery_provenance,
      ai_involvement, generator_tool, generated_on, iptc_digital_source_type, visible_label_text, caption, alt_text,
      human_contribution_log, prompts_and_iterations)
  values (p_concept_id,
          (select coalesce(max(a.version_no), 0) + 1 from content.concept_assets a where a.concept_id = p_concept_id),
          v_path, v_licence,
          case v_made when 'ai_generated' then 'ai_generated' when 'ai_assisted' then 'composite'
                      else 'commissioned' end::content.imagery_provenance,
          v_made::content.ai_involvement, case when v_ai then v_tool end, v_on::date,
          case v_made when 'ai_generated' then 'trainedAlgorithmicMedia'
                      when 'ai_assisted' then 'compositeWithTrainedAlgorithmicMedia'
                      else 'digitalArt' end::content.iptc_digital_source_type,
          v_label, v_caption, v_alt,
          pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('who', v_maker, 'contribution', v_did)),
          case when v_ai then pg_catalog.jsonb_build_object('text', v_prompts) end)
  returning id into v_id;

  insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
  select 'concept_asset', v_id, f.flag::content.policy_flag, 'Set automatically for a concept image.'
    from (values ('fictional_concept', true), ('ai_generated_media', v_ai)) as f(flag, applies)
   where f.applies;
  return v_id;
end;
$$;

-- p_fields: label, weapons, military, people, likeness, policy, rights (each pass | fail), notes
create function public.studio_review_concept_image(p_fields jsonb, p_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_asset_reviewer();
  v_a     content.concept_assets%rowtype;
  v_notes text := nullif(pg_catalog.btrim(coalesce(p_fields ->> 'notes', '')), '');
  v_key   text;
  v_pass  boolean := true;
begin
  select a.* into v_a from content.concept_assets a where a.id = p_id and a.archived_at is null;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  perform editorial.assert_concept_draft(v_a.concept_id);
  select a.* into v_a from content.concept_assets a where a.id = p_id for update;
  if v_a.status <> 'draft' or v_a.archived_at is not null then
    raise exception 'image_reviewed: its review is already recorded' using errcode = 'P0001';
  end if;
  if v_a.created_by = v_actor then
    raise exception 'four_eyes: someone other than the uploader reviews an image' using errcode = 'P0001';
  end if;
  foreach v_key in array array['label', 'weapons', 'military', 'people', 'likeness', 'policy', 'rights'] loop
    if coalesce(p_fields ->> v_key, '') not in ('pass', 'fail') then
      raise exception 'image_checks_required: answer every check' using errcode = '22023';
    end if;
    v_pass := v_pass and p_fields ->> v_key = 'pass';
  end loop;
  if (not v_pass and coalesce(pg_catalog.char_length(v_notes), 0) < 10) or pg_catalog.char_length(v_notes) > 2000 then
    raise exception 'image_notes_required: say what is wrong, in 10 to 2000 characters' using errcode = '22023';
  end if;

  perform pg_catalog.set_config('app.workflow_txn', 'on', true);
  update content.asset_licences l
     set status = case when p_fields ->> 'rights' = 'pass' then 'complete' else 'rejected' end::content.licence_status,
         reviewer_id = v_actor, reviewed_on = current_date
   where l.id = v_a.asset_licence_id;
  perform pg_catalog.set_config('app.workflow_txn', 'off', true);
  update content.concept_assets a
     set visible_label_check = (p_fields ->> 'label')::content.check_result,
         weapon_component_check = (p_fields ->> 'weapons')::content.check_result,
         real_military_resemblance_check = (p_fields ->> 'military')::content.check_result,
         real_person_venue_check = (p_fields ->> 'people')::content.check_result,
         likeness_check = (p_fields ->> 'likeness')::content.check_result,
         content_policy_check = (p_fields ->> 'policy')::content.check_result,
         status = case when v_pass then 'approved' else 'rejected' end::content.workflow_status
   where a.id = p_id;
  -- The first approved image becomes the main one; an editor can choose another.
  if v_pass and not editorial.concept_has_main_image(v_a.concept_id) then
    update content.speculative_concepts s set hero_concept_asset_2d_id = p_id where s.id = v_a.concept_id;
  end if;
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('concept_asset', p_id,
          pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
            pg_catalog.jsonb_build_array(v_a.storage_path, v_a.caption, v_a.alt_text)::text, 'UTF8')), 'hex'),
          'asset', case when v_pass then 'pass' else 'fail' end::content.review_decision, 'staff', v_actor,
          p_fields - 'notes', v_notes);
  return case when v_pass then 'approved' else 'rejected' end;
end;
$$;

create function public.studio_set_concept_main_image(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_concept uuid;
begin
  perform editorial.assert_editor();
  select a.concept_id into v_concept from content.concept_assets a
   where a.id = p_id and a.status = 'approved' and a.archived_at is null;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  perform editorial.assert_concept_draft(v_concept);
  update content.speculative_concepts s set hero_concept_asset_2d_id = p_id where s.id = v_concept;
end;
$$;

-- The row, its file and its review stay; the image is no longer part of the concept.
create function public.studio_remove_concept_image(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_concept uuid;
begin
  perform editorial.assert_editor();
  select a.concept_id into v_concept from content.concept_assets a where a.id = p_id and a.archived_at is null;
  if not found then
    raise exception 'image_not_found' using errcode = 'P0002';
  end if;
  perform editorial.assert_concept_draft(v_concept);
  update content.speculative_concepts s set hero_concept_asset_2d_id = null
   where s.id = v_concept and s.hero_concept_asset_2d_id = p_id;
  update content.concept_assets a set archived_at = now() where a.id = p_id;
end;
$$;

revoke all on function editorial.concept_has_main_image(uuid) from public, anon, authenticated;
revoke all on function public.studio_concept_images(uuid) from public, anon, authenticated;
grant execute on function public.studio_concept_images(uuid) to authenticated;
revoke all on function public.studio_add_concept_image(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.studio_add_concept_image(uuid, jsonb) to authenticated;
revoke all on function public.studio_review_concept_image(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.studio_review_concept_image(jsonb, uuid) to authenticated;
revoke all on function public.studio_set_concept_main_image(uuid) from public, anon, authenticated;
grant execute on function public.studio_set_concept_main_image(uuid) to authenticated;
revoke all on function public.studio_remove_concept_image(uuid) from public, anon, authenticated;
grant execute on function public.studio_remove_concept_image(uuid) to authenticated;
