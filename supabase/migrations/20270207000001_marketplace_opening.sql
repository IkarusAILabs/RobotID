-- Preparing to open (ADR-029). When the marketplace is on, everybody reads published listings, as ADR-018
-- decided. So far that still needed an account. It is off, and admin_set_marketplace_mode() goes on
-- refusing "on": opening it takes a later migration, once the list in ADR-029 is done.

-- ---------------------------------------------------------------------------
-- Who may read. As in 20270201000001_submissions.sql, and visitors when it is on. What writes
-- (send_enquiry, report_marketplace) uses the same check and is not granted to visitors.
-- ---------------------------------------------------------------------------
create or replace function marketplace.can_browse()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null then marketplace.mode() = 'on'
    else util.is_active_learner()
     and case marketplace.mode()
           when 'on' then true
           when 'preview' then
             exists (select 1 from marketplace.company_members m
                       join marketplace.companies c on c.id = m.company_id
                      where m.user_id = auth.uid() and c.status = 'active')
             or util.has_marketplace_capability('marketplace_moderation')
             or util.has_marketplace_capability('evidence_review')
             or util.has_staff_role('admin')
           else false
         end
  end;
$$;

-- So that the website knows which home page, menu and search-engine rules apply. Says nothing about the preview.
create function public.marketplace_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select marketplace.mode() = 'on';
$$;

-- ---------------------------------------------------------------------------
-- Images of published listings. Visitors may not use the schema util, so this one is public, like
-- concept_image_is_public(). False for everything unless the marketplace is on.
-- ---------------------------------------------------------------------------
create function public.listing_image_is_public(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select marketplace.mode() = 'on' and exists (
    select 1
      from marketplace.solution_versions v
      join marketplace.solutions s on s.id = v.solution_id
      join marketplace.companies c on c.id = s.company_id and c.status = 'active'
     where v.state = 'published' and v.image_paths @> array[p_path]);
$$;

do $$
begin
  if pg_catalog.to_regclass('storage.buckets') is not null then
    execute 'drop policy if exists marketplace_media_read_open on storage.objects';
    execute $p$create policy marketplace_media_read_open on storage.objects for select to anon
      using (bucket_id = 'marketplace-media' and public.listing_image_is_public(name))$p$;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- As in 20270201000002_marketplace_safeguards.sql, and how far we are from opening. Numbers only.
-- ---------------------------------------------------------------------------
create or replace function public.admin_marketplace()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_admin_mfa();
  return pg_catalog.jsonb_build_object(
    'mode', marketplace.mode(),
    'reason', (select p.rationale from editorial.policy_parameters p where p.key = 'marketplace_mode'),
    'changed_at', (select p.updated_at from editorial.policy_parameters p where p.key = 'marketplace_mode'),
    'decision', (select pg_catalog.jsonb_build_object('scope', d.scope, 'at', d.decided_at, 'reference', d.reference)
                   from marketplace.preview_decisions d order by d.id desc limit 1),
    'opening', (
      select pg_catalog.jsonb_build_object(
               'listings', count(*), 'companies', count(distinct s.company_id),
               'admins', (select count(distinct r.user_id) from editorial.staff_roles r
                           where r.revoked_at is null and r.role = 'admin'),
               'moderators', (select count(distinct r.user_id) from editorial.staff_roles r
                               where r.revoked_at is null and 'marketplace_moderation' = any (r.capabilities)),
               'reviewers', (select count(distinct r.user_id) from editorial.staff_roles r
                              where r.revoked_at is null and 'evidence_review' = any (r.capabilities)),
               'retention_approved', ops.retention_setting() ->> 'approved_by' is not null)
        from marketplace.solution_versions v
        join marketplace.solutions s on s.id = v.solution_id
        join marketplace.companies c on c.id = s.company_id and c.status = 'active'
       where v.state = 'published'));
end;
$$;

-- ---------------------------------------------------------------------------
-- As in 20270201000001_submissions.sql, but never the address of a page of ours, which would hide the listing.
-- ---------------------------------------------------------------------------
create or replace function marketplace.slug_of(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when x.slug in ('compare', 'industries', 'for-developers') then x.slug || '-solution' else x.slug end
    from (select coalesce(nullif(pg_catalog.btrim(pg_catalog.left(pg_catalog.btrim(
      pg_catalog.regexp_replace(pg_catalog.lower(p_text), '[^a-z0-9]+', '-', 'g'), '-'), 80), '-'), ''), 'solution') as slug) x;
$$;

-- ---------------------------------------------------------------------------
-- Grants. Visitors: reading only.
-- ---------------------------------------------------------------------------
revoke all on function public.marketplace_open(), public.listing_image_is_public(text) from public, anon, authenticated;
grant execute on function public.marketplace_open() to anon, authenticated;
grant execute on function public.listing_image_is_public(text) to anon;
grant execute on function
  public.search_solutions(text, jsonb, int), public.marketplace_listing(text), public.marketplace_listings(),
  public.marketplace_frameworks()
  to anon;
