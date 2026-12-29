-- STU-09, last slice: an approved concept is published, and readers can open it (product_backlog.md
-- STU-09, DNM-03; database_design.md §10.5).
--
-- Publishing stores an immutable copy of what was approved. Readers see that copy, never the working
-- rows, so a published concept can go back to draft while the site keeps the approved text.
-- A senior editor publishes and withdraws. Every review must be about the version being published.
--
-- Readers get no name of an editor, reviewer or prompt: only the caption credits an artist.

alter table content.speculative_concepts
  add column published_version_id uuid null references editorial.profile_versions(id) on delete restrict;
create index ix_speculative_concepts__published on content.speculative_concepts (published_version_id);

-- ===========================================================================
-- 1. The copy that readers see
-- ===========================================================================
create function editorial.build_concept_snapshot(p_concept_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
           'fiction_label', 'SPECULATIVE CONCEPT — FICTIONAL',
           'slug', s.slug, 'code_name', s.code_name, 'premise', s.premise,
           'elements', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', e.id, 'body', e.body, 'tier', t.short_code, 'perspective', e.perspective,
                      'target', e.is_forward_looking_target, 'source_title', coalesce(src.title, src.url),
                      'source_url', src.url, 'publisher', src.publisher,
                      'basis', coalesce((
                        select pg_catalog.jsonb_agg(x.basis_element_id order by x.basis_element_id)
                          from content.concept_element_extrapolations x where x.he_element_id = e.id), '[]'::jsonb))
                    order by e.created_at, e.id)
               from content.concept_elements e
               join content.classification_tiers t on t.code = e.tier_code
               left join staging.source_snapshots ss on ss.id = e.source_snapshot_id
               left join staging.sources src on src.id = ss.source_id
              where e.concept_id = s.id), '[]'::jsonb),
           'perspectives', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'perspective', p.perspective, 'sections', p.sections_json, 'companion', p.companion_section,
                      'who_benefits', p.who_benefits, 'who_bears_risk', p.who_bears_risk,
                      'content_note', p.content_note) order by p.perspective)
               from content.concept_perspectives p where p.concept_id = s.id), '[]'::jsonb),
           'safeguards', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', m.id, 'type', m.safeguard_type, 'response', m.response, 'actor', m.actor,
                      'reference', m.reference, 'exists_today', m.exists_today) order by m.created_at, m.id)
               from content.futures_mitigations m
               join content.concept_perspectives p on p.id = m.concept_perspective_id
              where p.concept_id = s.id), '[]'::jsonb),
           'panels', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', n.id, 'topic', n.topic, 'body', n.body, 'would_need', n.what_would_have_to_be_true,
                      'elements', n.cited_element_ids) order by n.created_at, n.id)
               from content.concept_panels n where n.concept_id = s.id), '[]'::jsonb),
           'images', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'path', a.storage_path, 'caption', a.caption, 'alt_text', a.alt_text,
                      'main', a.id = s.hero_concept_asset_2d_id)
                    order by a.id = s.hero_concept_asset_2d_id desc, a.version_no)
               from content.concept_assets a
              where a.concept_id = s.id and a.status = 'approved' and a.archived_at is null), '[]'::jsonb))
    from content.speculative_concepts s
   where s.id = p_concept_id;
$$;

-- As in 20270114000001, but "the first concepts" counts those ever published.
create or replace function editorial.concept_requires_external(p_concept_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select s.hazard_sensitivity = 'high'
      or exists (select 1 from content.content_policy_flags f
                  where f.target_kind = 'speculative_concept' and f.target_id = s.id
                    and f.flag = 'external_review_required' and f.cleared_at is null)
      or (select count(distinct v.content_id) from editorial.profile_versions v
           where v.content_kind = 'speculative_concept' and v.content_id <> s.id)
         < coalesce((select (p.value_json #>> '{}')::int from editorial.policy_parameters p
                      where p.key = 'external_review_first_n_concepts'), 6)
    from content.speculative_concepts s
   where s.id = p_concept_id;
$$;

-- As in 20270114000001, with what is on the site.
create or replace function public.studio_concept_review(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
  v_hash  text := editorial.concept_content_hash(p_id);
begin
  return (
    select pg_catalog.jsonb_build_object(
             'id', s.id, 'code_name', s.code_name, 'status', s.status, 'hazard', s.hazard_sensitivity,
             'version', v_hash, 'slug', s.slug,
             'published_version', (select v.version_no from editorial.profile_versions v where v.id = s.published_version_id),
             'versions', (select count(*) from editorial.profile_versions v
                           where v.content_kind = 'speculative_concept' and v.content_id = s.id),
             'published_on', (select v.created_at::date from editorial.profile_versions v where v.id = s.published_version_id), 'missing', editorial.concept_missing_count(s.id),
             'contributor', editorial.concept_is_contributor(s.id, v_actor),
             'reviewed_before', editorial.concept_reviewed_by(s.id, v_actor),
             'can_policy', util.has_capability(v_actor, 'policy_review'),
             'is_senior', coalesce(util.staff_role_of(v_actor) = 'senior_editor', false),
             'requires_external', editorial.concept_requires_external(s.id),
             'reviews', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', r.id, 'stage', r.review_stage, 'decision', r.decision, 'notes', r.notes,
                        'decided_on', r.decided_at::date, 'by_me', coalesce(r.reviewer_id = v_actor, false),
                        'current', r.target_version_hash = v_hash, 'name', r.external_reviewer_name,
                        'role', r.external_reviewer_role, 'document', r.checklist_json ->> 'document')
                      order by r.decided_at desc, r.id)
                 from editorial.reviews r
                where r.target_kind = 'speculative_concept' and r.target_id = s.id
                  and r.review_stage <> 'creation_approval'), '[]'::jsonb))
      from content.speculative_concepts s
     where s.id = p_id);  -- null when not found
end;
$$;

-- As in 20270114000001, also from published (the site keeps its copy) and from withdrawn.
create or replace function public.studio_reopen_concept(p_id uuid, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_status content.workflow_status;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  if pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'concept_reason_required: say why, in 10 to 1000 characters' using errcode = '22023';
  end if;
  select s.status into v_status from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_status not in ('editorial_review', 'policy_review', 'second_approval', 'external_review', 'approved', 'published', 'withdrawn') then
    raise exception 'concept_moved_on: it is %', v_status using errcode = 'P0001';
  end if;
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, checklist_json, notes)
  values ('speculative_concept', p_id, editorial.concept_content_hash(p_id), 'editorial', 'changes_requested',
          'staff', v_actor, pg_catalog.jsonb_build_object('taken_back_from', v_status), v_reason);
  update content.speculative_concepts s set status = 'draft' where s.id = p_id;
end;
$$;

-- ===========================================================================
-- 2. Publishing and withdrawing
-- ===========================================================================
create function public.studio_publish_concept(p_id uuid, p_summary text, p_version text)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor    uuid := editorial.assert_editor();
  v_concept  content.speculative_concepts%rowtype;
  v_hash     text;
  v_summary  text := nullif(pg_catalog.btrim(coalesce(p_summary, '')), '');
  v_missing  text[];
  v_no       int;
  v_snapshot jsonb;
  v_id       uuid;
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: only a senior editor can publish a concept' using errcode = '42501';
  end if;
  select s.* into v_concept from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_concept.status <> 'approved' then
    raise exception 'concept_not_approved: it is %', v_concept.status using errcode = 'P0001';
  end if;
  v_hash := editorial.concept_content_hash(p_id);
  if p_version is distinct from v_hash then
    raise exception 'concept_changed: read it again before publishing' using errcode = 'P0001';
  end if;

  select coalesce(max(v.version_no), 0) + 1 into v_no
    from editorial.profile_versions v
   where v.content_kind = 'speculative_concept' and v.content_id = p_id;
  if v_no > 1 and coalesce(pg_catalog.char_length(v_summary), 0) not between 5 and 500
     or pg_catalog.char_length(v_summary) > 500 then
    raise exception 'concept_summary_required: say what changed, in 5 to 500 characters' using errcode = '22023';
  end if;

  -- The status says it was approved; the log must agree, for exactly this version.
  select pg_catalog.array_agg(n.stage order by n.stage) into v_missing
    from (values ('editorial', 'accept', true), ('policy', 'pass', true), ('uplift_test', 'pass', true),
                 ('second_approval', 'accept', true),
                 ('external', 'pass', editorial.concept_requires_external(p_id))) as n(stage, decision, needed)
   where n.needed
     and not exists (select 1 from editorial.reviews r
                      where r.target_kind = 'speculative_concept' and r.target_id = p_id
                        and r.target_version_hash = v_hash and r.review_stage::text = n.stage
                        and r.decision::text = n.decision);
  if v_missing is not null or editorial.concept_missing_count(p_id) > 0 then
    raise exception 'concept_publish_blocked: %', coalesce(pg_catalog.array_to_string(v_missing, ', '), 'parts are missing')
      using errcode = 'P0001';
  end if;

  v_snapshot := editorial.build_concept_snapshot(p_id);
  insert into editorial.profile_versions (content_kind, content_id, version_no, snapshot_json, snapshot_sha256,
                                          approval_review_ids, created_by)
  values ('speculative_concept', p_id, v_no, v_snapshot,
          pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_snapshot::text, 'UTF8')), 'hex'),
          (select pg_catalog.array_agg(r.id order by r.decided_at, r.id) from editorial.reviews r
            where r.target_kind = 'speculative_concept' and r.target_id = p_id and r.target_version_hash = v_hash
              and r.review_stage in ('editorial', 'policy', 'uplift_test', 'second_approval', 'external')
              and r.decision in ('accept', 'pass')),
          v_actor)
  returning id into v_id;
  insert into editorial.publication_events (profile_version_id, event_kind, published_by, second_approver_id,
                                            change_summary, cache_tags)
  values (v_id, 'publish', v_actor,
          (select r.reviewer_id from editorial.reviews r
            where r.target_kind = 'speculative_concept' and r.target_id = p_id and r.target_version_hash = v_hash
              and r.review_stage = 'second_approval' and r.decision = 'accept'
            order by r.decided_at desc limit 1),
          coalesce(v_summary, 'First published.'), array['concept:' || v_concept.slug, 'concepts']);
  update content.speculative_concepts s set status = 'published', published_version_id = v_id where s.id = p_id;
  return v_no;
end;
$$;

-- Off the site at once, whatever the working copy is doing. It can go back to draft afterwards.
create function public.studio_withdraw_concept(p_id uuid, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor   uuid := editorial.assert_editor();
  v_live    uuid;
  v_reason  text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: only a senior editor can withdraw a concept' using errcode = '42501';
  end if;
  if pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'concept_reason_required: say why, in 10 to 1000 characters' using errcode = '22023';
  end if;
  select s.published_version_id into v_live from content.speculative_concepts s where s.id = p_id for update;
  if not found then
    raise exception 'concept_not_found' using errcode = 'P0002';
  end if;
  if v_live is null then
    raise exception 'concept_not_published: it is not on the site' using errcode = 'P0001';
  end if;
  insert into editorial.publication_events (profile_version_id, event_kind, published_by, change_summary)
  values (v_live, 'withdraw', v_actor, v_reason);
  update content.speculative_concepts s set status = 'withdrawn', published_version_id = null where s.id = p_id;
end;
$$;

-- ===========================================================================
-- 3. What readers get
-- ===========================================================================
create function public.published_concept(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select v.snapshot_json || pg_catalog.jsonb_build_object('version_no', v.version_no, 'published_on', v.created_at::date)
    from content.speculative_concepts s
    join editorial.profile_versions v on v.id = s.published_version_id
   where s.slug = p_slug;
$$;

create function public.published_concepts()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'slug', v.snapshot_json ->> 'slug', 'code_name', v.snapshot_json ->> 'code_name',
           'premise', v.snapshot_json ->> 'premise', 'image', v.snapshot_json #> '{images,0}',
           'published_on', v.created_at::date) order by v.snapshot_json ->> 'code_name'), '[]'::jsonb)
    from content.speculative_concepts s
    join editorial.profile_versions v on v.id = s.published_version_id;
$$;

-- An image is public while a published copy shows it.
create function public.concept_image_is_public(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from content.speculative_concepts s
                   join editorial.profile_versions v on v.id = s.published_version_id
                  where v.snapshot_json -> 'images' @> pg_catalog.jsonb_build_array(
                          pg_catalog.jsonb_build_object('path', p_path)));
$$;

do $$
begin
  if pg_catalog.to_regclass('storage.objects') is not null then
    execute 'drop policy if exists concept_images_public_read on storage.objects';
    execute $p$create policy concept_images_public_read on storage.objects for select to anon, authenticated
      using (bucket_id = 'concept-images' and public.concept_image_is_public(name))$p$;
  end if;
end
$$;

revoke all on function editorial.build_concept_snapshot(uuid) from public, anon, authenticated;
revoke all on function public.studio_publish_concept(uuid, text, text) from public, anon, authenticated;
revoke all on function public.studio_withdraw_concept(uuid, text) from public, anon, authenticated;
revoke all on function public.published_concept(text) from public, anon, authenticated;
revoke all on function public.published_concepts() from public, anon, authenticated;
revoke all on function public.concept_image_is_public(text) from public, anon, authenticated;
grant execute on function public.studio_publish_concept(uuid, text, text) to authenticated;
grant execute on function public.studio_withdraw_concept(uuid, text) to authenticated;
grant execute on function public.published_concept(text) to anon, authenticated;
grant execute on function public.published_concepts() to anon, authenticated;
grant execute on function public.concept_image_is_public(text) to anon, authenticated;
