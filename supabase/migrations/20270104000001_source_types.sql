-- RobotID EVD-08: visitors see what kind of source stands behind each claim.
--
-- staging.sources has carried a tier and a state-linked mark from the start, but published versions
-- do not include them and nothing in the Studio could set the mark. The kind describes the source,
-- not one version of a profile, so it is read by address: profiles published before today show it
-- without being republished, and a corrected kind applies everywhere the source is quoted.

-- The kinds of the sources quoted by the live version of a profile. Reads the published version,
-- not the working copy, so it also answers while the profile is reopened as a draft.
create or replace function editorial.profile_source_types(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'url', s.url, 'tier', s.tier, 'state_linked', s.is_state_linked_media) order by s.url), '[]'::jsonb)
    from staging.sources s
   where s.url in (
     select r ->> 'url'
       from content.entities e
       join editorial.profile_versions v on v.id = e.published_version_id
       cross join lateral pg_catalog.jsonb_array_elements(v.snapshot_json -> 'claims') c
       cross join lateral pg_catalog.jsonb_array_elements(c -> 'references') r
      where e.slug = p_slug
        and e.status <> 'withdrawn'
        and e.archived_at is null);
$$;

create or replace function public.profile_source_types(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.profile_source_types(p_slug);
$$;

-- Senior editors only: the change shows on published pages at once, without a new version.
create or replace function public.studio_set_source_kind(p_source_id uuid, p_tier text, p_state_linked boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: only a senior editor can change the kind of a source' using errcode = '42501';
  end if;
  if p_tier is null or p_tier not in ('T1', 'T2', 'T3', 'T4', 'T5') or p_state_linked is null then
    raise exception 'invalid_source_kind: choose the kind of source from the list' using errcode = '22023';
  end if;
  update staging.sources
     set tier = p_tier::staging.source_tier, is_state_linked_media = p_state_linked
   where id = p_source_id;
  if not found then
    raise exception 'source_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- As before, plus the state-linked mark.
create or replace function public.studio_sources()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', s.id, 'url', s.url, 'publisher', s.publisher, 'title', s.title, 'tier', s.tier,
             'state_linked', s.is_state_linked_media,
             'published_at', s.published_at,
             'snapshots', coalesce((
               select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                        'id', ss.id, 'retrieved_at', ss.retrieved_at, 'fetch_mode', ss.fetch_mode,
                        'archived_url', ss.archived_url,
                        'text_length', pg_catalog.char_length(coalesce(ss.normalised_text, '')),
                        'excerpt', pg_catalog.left(coalesce(ss.normalised_text, ''), 280))
                      order by ss.retrieved_at desc)
                 from staging.source_snapshots ss where ss.source_id = s.id), '[]'::jsonb))
           order by s.created_at desc)
      from staging.sources s), '[]'::jsonb);
end;
$$;

revoke all on function editorial.profile_source_types(text) from public, anon, authenticated;
revoke all on function public.profile_source_types(text) from public, anon, authenticated;
revoke all on function public.studio_set_source_kind(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.profile_source_types(text) to anon, authenticated;
grant execute on function public.studio_set_source_kind(uuid, text, boolean) to authenticated;
