-- STU-10 and STU-12 for concepts: the dashboard shows images that wait for a review, and a
-- withdrawn concept keeps a notice at its address.

-- Name and day only. The reason stays in the log: it was not written for readers, and a reason
-- about misuse could itself point at the misuse. A concept taken back to draft stays withdrawn here.
create function public.withdrawn_concept(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('code_name', v.snapshot_json ->> 'code_name', 'withdrawn_on', p.created_at::date)
    from content.speculative_concepts s
    join editorial.profile_versions v on v.content_kind = 'speculative_concept' and v.content_id = s.id
    join editorial.publication_events p on p.profile_version_id = v.id and p.event_kind = 'withdraw'
   where s.slug = p_slug and s.published_version_id is null
   order by p.created_at desc, v.version_no desc
   limit 1;
$$;
revoke all on function public.withdrawn_concept(text) from public, anon, authenticated;
grant execute on function public.withdrawn_concept(text) to anon, authenticated;

-- As in 20270118000001, with the number of images to review. Images are reviewed while the concept is a draft.
create or replace function public.studio_concepts()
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
    'can_decide', util.has_capability(v_actor, 'creation_approval'),
    'concepts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', s.id, 'code_name', s.code_name, 'premise', s.premise, 'rationale', s.proposal_rationale,
               'hazard', s.hazard_sensitivity, 'status', s.status, 'proposed_on', s.created_at::date,
               'evidence_open', (select count(*) from content.concept_evidence_flags f
                                  where f.concept_id = s.id and f.resolved_at is null),
               'images_waiting', case when s.status = 'draft' then (
                 select count(*) from content.concept_assets a
                  where a.concept_id = s.id and a.status = 'draft' and a.archived_at is null) else 0 end,
               'mine', coalesce(v_actor in (s.created_by, s.updated_by), false),
               'version', editorial.concept_version_hash(s.code_name, s.premise, s.proposal_rationale),
               'decisions', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'id', r.id, 'decision', r.decision, 'notes', r.notes,
                          'decided_on', r.decided_at::date, 'by_me', r.reviewer_id = v_actor)
                        order by r.decided_at desc, r.id)
                   from editorial.reviews r
                  where r.target_kind = 'speculative_concept' and r.target_id = s.id
                    and r.review_stage = 'creation_approval'), '[]'::jsonb))
             order by (s.status <> 'proposal'), s.created_at desc, s.id)
        from content.speculative_concepts s), '[]'::jsonb));
end;
$$;
