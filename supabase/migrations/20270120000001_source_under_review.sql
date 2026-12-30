-- DNM-13, the reader's side: a published concept says which of its sources are under review
-- (screen_map.md S-12). Addresses only: what changed and who checks it stays in the Studio.
--
-- As in 20270116000001, with under_review. The copy itself never changes; the note comes and goes.
create or replace function public.published_concept(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select v.snapshot_json || pg_catalog.jsonb_build_object(
           'version_no', v.version_no, 'published_on', v.created_at::date,
           'under_review', coalesce((
             select pg_catalog.jsonb_agg(distinct src.url)
               from content.concept_evidence_flags f
               join staging.sources src on src.id = f.source_id
              where f.concept_id = s.id and f.resolved_at is null), '[]'::jsonb))
    from content.speculative_concepts s
    join editorial.profile_versions v on v.id = s.published_version_id
   where s.slug = p_slug;
$$;
