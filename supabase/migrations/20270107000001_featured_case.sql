-- RobotID: the featured case study on the home page (HOME-04).
--
-- A senior editor chooses at most one published case. Nothing is chosen automatically, so the home
-- page shows a case only after an editor has picked one. Withdrawing a case also ends its feature.
alter table content.case_studies add column featured_at timestamptz null;
create unique index uq_case_studies__one_featured on content.case_studies ((true)) where featured_at is not null;

create or replace function content.feature_case_study(p_slug text, p_featured boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: featuring a case study needs a senior editor or admin' using errcode = '42501';
  end if;
  if p_featured is not true then
    update content.case_studies c
       set featured_at = null, updated_by = v_actor
     where c.slug = p_slug and c.featured_at is not null;
    return found;
  end if;
  perform 1 from content.case_studies c where c.slug = p_slug and c.status = 'published' for update;
  if not found then
    raise exception 'case_not_found: this case is not published' using errcode = 'P0002';
  end if;
  update content.case_studies c set featured_at = null, updated_by = v_actor
   where c.featured_at is not null and c.slug <> p_slug;
  update content.case_studies c set featured_at = pg_catalog.now(), updated_by = v_actor
   where c.slug = p_slug;
  return true;
end;
$$;

-- The featured case for the home page, or null. Public text only: no stages and no key.
create or replace function content.featured_case_study()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
           'slug', c.slug, 'title', c.title, 'summary', c.summary, 'decision_type', c.decision_type,
           'minutes', c.minutes, 'has_content_note', c.content_note is not null)
    from content.case_studies c
   where c.status = 'published' and c.featured_at is not null;
$$;

-- As before, plus whether the case is featured.
create or replace function content.studio_case_studies()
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
             'slug', c.slug, 'title', c.title, 'status', c.status, 'decision_type', c.decision_type,
             'minutes', c.minutes, 'updated_at', c.updated_at, 'featured', c.featured_at is not null,
             'version', (select pg_catalog.max(v.version) from content.case_study_versions v where v.case_study_id = c.id))
           order by c.title, c.slug)
      from content.case_studies c), '[]'::jsonb);
end;
$$;

-- As before, and the case stops being featured, so importing it again does not feature it again.
create or replace function content.withdraw_case_study(p_slug text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: withdrawing a case study needs a senior editor or admin' using errcode = '42501';
  end if;
  update content.case_studies c
     set status = 'withdrawn', featured_at = null, updated_at = pg_catalog.now(), updated_by = v_actor
   where c.slug = p_slug and c.status = 'published';
  return found;
end;
$$;

create or replace function public.featured_case_study()
returns jsonb language sql stable security definer set search_path = ''
as $$ select content.featured_case_study(); $$;

create or replace function public.studio_feature_case_study(p_slug text, p_featured boolean)
returns boolean language sql volatile security definer set search_path = ''
as $$ select content.feature_case_study(p_slug, p_featured); $$;

revoke all on function content.feature_case_study(text, boolean) from public, anon, authenticated;
revoke all on function content.featured_case_study() from public, anon, authenticated;
revoke all on function public.featured_case_study() from public, anon, authenticated;
revoke all on function public.studio_feature_case_study(text, boolean) from public, anon, authenticated;
grant execute on function public.featured_case_study() to anon, authenticated;
grant execute on function public.studio_feature_case_study(text, boolean) to authenticated;
