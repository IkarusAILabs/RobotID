-- RobotID EP-26 Observatory, first slice (OBV-01, OBV-02; screen_map.md S-23).
--
-- What changed in each published version of a live profile, compared with the version before it.
-- Versions are immutable, so the answer for a past month does not drift: no snapshot table is
-- needed until the numbers are too slow to compute on read (OBV-05).
--
-- Counts and status names only. Withdrawn profiles are left out here: public.corrections_log
-- already lists each withdrawal with its reason.
create or replace function editorial.published_changes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'slug', e.slug,
           'name', e.canonical_name,
           'version_no', v.version_no,
           'published_at', v.created_at,
           'claims_total', d.total,
           'claims_added', d.added,
           'claims_rechecked', d.rechecked,
           'claims_retired', d.retired,
           'status_from', case when p.id is not null then p.snapshot_json -> 'entity' ->> 'deployment_status_name' end,
           'status_to', v.snapshot_json -> 'entity' ->> 'deployment_status_name')
         order by v.created_at desc, e.slug), '[]'::jsonb)
    from content.entities e
    join editorial.profile_versions v on v.content_kind = 'entity' and v.content_id = e.id
    left join editorial.profile_versions p
      on p.content_kind = 'entity' and p.content_id = e.id and p.version_no = v.version_no - 1
    cross join lateral (
      select pg_catalog.count(n.id) as total,
             pg_catalog.count(*) filter (where o.id is null) as added,
             pg_catalog.count(*) filter (where n.verified > o.verified) as rechecked,
             pg_catalog.count(*) filter (where n.id is null) as retired
        from (select c ->> 'id' as id, (c ->> 'last_verified_at')::timestamptz as verified
                from pg_catalog.jsonb_array_elements(v.snapshot_json -> 'claims') c) n
        full join (select c ->> 'id' as id, (c ->> 'last_verified_at')::timestamptz as verified
                     from pg_catalog.jsonb_array_elements(p.snapshot_json -> 'claims') c) o on o.id = n.id) d
   where e.published_version_id is not null
     and e.status <> 'withdrawn'
     and e.archived_at is null;
$$;

create or replace function public.published_changes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.published_changes();
$$;

revoke all on function editorial.published_changes() from public, anon, authenticated;
revoke all on function public.published_changes() from public, anon, authenticated;
grant execute on function public.published_changes() to anon, authenticated;
