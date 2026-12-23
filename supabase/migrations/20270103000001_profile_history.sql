-- RobotID EVD-03: superseded values stay visible, with the dates they were published.
--
-- The versions of one live profile, newest first, each compared with the version before it: which
-- claims were added, which were retired and when each retired one had first been published. Read
-- from the immutable editorial.profile_versions, so nothing needs backfilling.
--
-- A retired claim that was a disputed allegation is listed without its value: we do not repeat an
-- allegation after we stopped publishing it. The editors' reason for retiring a claim is a working
-- note and is not returned; public reasons are in corrections_log. A withdrawn profile has no history.
create or replace function editorial.profile_history(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with versions as (
    select v.version_no, v.created_at, v.snapshot_json
      from content.entities e
      join editorial.profile_versions v on v.content_kind = 'entity' and v.content_id = e.id
     where e.slug = p_slug
       and e.published_version_id is not null
       and e.status <> 'withdrawn'
       and e.archived_at is null
  ), claims as (
    select v.version_no, c ->> 'id' as id, c as claim
      from versions v, pg_catalog.jsonb_array_elements(v.snapshot_json -> 'claims') c
  )
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'version_no', v.version_no,
           'published_at', v.created_at,
           'status_from', p.snapshot_json -> 'entity' ->> 'deployment_status_name',
           'status_to', v.snapshot_json -> 'entity' ->> 'deployment_status_name',
           'added', case when p.version_no is null then '[]'::jsonb else coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', n.id, 'property', n.claim ->> 'property',
                      'value', n.claim ->> 'value_raw_text', 'unit', n.claim ->> 'unit')
                    order by n.claim ->> 'property', n.id)
               from claims n
              where n.version_no = v.version_no
                and not exists (select 1 from claims o where o.version_no = p.version_no and o.id = n.id)),
             '[]'::jsonb) end,
           'retired', coalesce((
             select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                      'id', o.id, 'property', o.claim ->> 'property',
                      'value', case when coalesce((o.claim ->> 'is_allegation_disputed')::boolean, false)
                                    then null else o.claim ->> 'value_raw_text' end,
                      'unit', o.claim ->> 'unit',
                      'published_from', (select pg_catalog.min(f.created_at)
                                           from versions f join claims fc on fc.version_no = f.version_no
                                          where fc.id = o.id))
                    order by o.claim ->> 'property', o.id)
               from claims o
              where o.version_no = p.version_no
                and not exists (select 1 from claims n where n.version_no = v.version_no and n.id = o.id)),
             '[]'::jsonb))
         order by v.version_no desc), '[]'::jsonb)
    from versions v
    left join versions p on p.version_no = v.version_no - 1;
$$;

create or replace function public.profile_history(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.profile_history(p_slug);
$$;

revoke all on function editorial.profile_history(text) from public, anon, authenticated;
revoke all on function public.profile_history(text) from public, anon, authenticated;
grant execute on function public.profile_history(text) to anon, authenticated;
