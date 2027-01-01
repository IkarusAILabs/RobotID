-- Reports from people without an account (ADR-030). Once the marketplace is open, everybody reads listings,
-- so everybody can tell us that something is wrong with one. We ask for no name and no address. The person gets a
-- number, once, and reads our answer with it.

alter table marketplace.content_reports
  add column answer_key_hash text null check (answer_key_hash ~ '^[0-9a-f]{64}$'),
  add constraint ck_content_reports__visitor check (
    answer_key_hash is null or (reporter_id is null and not about_enquiry));
comment on column marketplace.content_reports.answer_key_hash is
  'Sent without an account: the hash of the number that the answer is read with. We do not keep the number.';
create unique index uq_content_reports__answer_key on marketplace.content_reports (answer_key_hash) where answer_key_hash is not null;
create index ix_content_reports__visitors on marketplace.content_reports (created_at) where answer_key_hash is not null;

-- However it was typed: small letters, spaces, and O, I or L for the digits they look like. Null if it cannot be a number of ours.
create function marketplace.answer_key_hash(p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when x.key ~ '^[0-9A-F]{20}$'
              then pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(x.key, 'UTF8')), 'hex') end
    from (select pg_catalog.translate(pg_catalog.upper(
            pg_catalog.regexp_replace(p_key, '[^0-9A-Za-z]', '', 'g')), 'OIL', '011') as key) x;
$$;

-- The checks of report_marketplace() in 20270206000001_marketplace_enquiries.sql, for a listing only. The limit is for
-- the whole site, because nothing here tells one visitor from another. The website limits each of them first.
create function public.report_listing_as_visitor(p_slug text, p_reason text, p_details text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_details  text := marketplace.clean_text(p_details, 'details', 2000);
  v_company  uuid;
  v_solution uuid;
  v_version  uuid;
  v_name     text;
  v_listing  text;
  v_key      text;
begin
  perform marketplace.assert_can_browse();
  if p_reason is null or p_reason not in ('unlawful', 'harmful', 'misleading', 'rights', 'personal_data', 'other') then
    raise exception 'report_reason_required: choose a reason from the list' using errcode = '22023';
  end if;
  if v_details is null or pg_catalog.char_length(v_details) < 10 then
    raise exception 'details_required: say what is wrong, in 10 to 2,000 characters' using errcode = '22023';
  end if;

  -- First, so that what is refused does not hold up anybody who works on the company.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.report:visitors'));
  if (select count(*) from marketplace.content_reports r
       where r.answer_key_hash is not null and r.created_at > pg_catalog.now() - interval '1 hour') >= 60 then
    raise exception 'too_many_visitor_reports: sixty an hour at most, from everybody without an account' using errcode = '53400';
  end if;

  select s.id, s.company_id into v_solution, v_company from marketplace.solutions s where s.slug = p_slug;
  perform marketplace.lock_rows(v_company, null);
  select v.id, v.company ->> 'name', v.solution ->> 'name' into v_version, v_name, v_listing
    from marketplace.solution_versions v
    join marketplace.companies c on c.id = v_company and c.status = 'active'
   where v.solution_id = v_solution and v.state = 'published';
  if v_name is null then
    raise exception 'listing_not_found: it is no longer there' using errcode = 'P0002';
  end if;

  -- 80 random bits: nobody can guess it.
  v_key := pg_catalog.upper(pg_catalog.left(pg_catalog.encode(pg_catalog.sha256(
    pg_catalog.uuid_send(pg_catalog.gen_random_uuid()) || pg_catalog.uuid_send(pg_catalog.gen_random_uuid())), 'hex'), 20));
  insert into marketplace.content_reports
    (company_id, solution_id, version_id, company_name, solution_name, reason, details, answer_key_hash)
  values (v_company, v_solution, v_version, v_name, v_listing, p_reason, v_details, marketplace.answer_key_hash(v_key));
  return pg_catalog.concat_ws('-', pg_catalog.substr(v_key, 1, 5), pg_catalog.substr(v_key, 6, 5),
                              pg_catalog.substr(v_key, 11, 5), pg_catalog.substr(v_key, 16, 5));
end;
$$;

-- The same as one row of my_marketplace_reports(), so never the text that was sent. Null when there is none.
create function public.visitor_report_answer(p_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_can_browse();
  return (
    select pg_catalog.jsonb_build_object(
             'id', r.id, 'at', r.created_at, 'company', r.company_name, 'solution', r.solution_name,
             'reason', r.reason, 'enquiry', r.about_enquiry, 'status', r.status, 'answer', r.answer)
      from marketplace.content_reports r
     where r.answer_key_hash = marketplace.answer_key_hash(p_key));
end;
$$;

-- As in 20270206000001_marketplace_enquiries.sql. It also says whether a report was sent without an account.
-- Those come last, and a hundred are shown at most, so that false ones cannot bury the others.
create or replace function public.studio_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_moderator(null);
  return (
    with mine as (
      select r.*, v.state as version_state
        from marketplace.content_reports r
        left join marketplace.solution_versions v on v.id = r.version_id
       where r.reporter_id is distinct from auth.uid()
         and not marketplace.sent_enquiry(r.enquiry_id, auth.uid())
         and util.can_review_company(r.company_id, 'marketplace_moderation'))
    select pg_catalog.jsonb_build_object(
      'open', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                 'id', r.id, 'at', r.created_at, 'company', r.company_name, 'solution', r.solution_name,
                 'reason', r.reason, 'details', r.details, 'enquiry', r.about_enquiry, 'readable', r.enquiry_id is not null,
                 'visitor', r.answer_key_hash is not null,
                 -- The version to open, while it is still published.
                 'version_id', case when r.version_state = 'published' then r.version_id end)
               order by r.answer_key_hash is not null, r.created_at, r.id)
          from (select * from mine m where m.status = 'open'
                 order by m.answer_key_hash is not null, m.created_at, m.id limit 100) r), '[]'::jsonb),
      'open_total', (select count(*) from mine m where m.status = 'open'),
      'closed', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                 'id', c.id, 'at', c.decided_at, 'company', c.company_name, 'solution', c.solution_name,
                 'reason', c.reason, 'enquiry', c.about_enquiry, 'status', c.status, 'answer', c.answer) order by c.decided_at desc, c.id)
          from (select * from mine m where m.status <> 'open' order by m.decided_at desc, m.id limit 50) c), '[]'::jsonb)));
end;
$$;

-- As in 20270207000001_marketplace_opening.sql, with the page on which a visitor reads an answer.
create or replace function marketplace.slug_of(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when x.slug in ('compare', 'industries', 'for-developers', 'reports') then x.slug || '-solution' else x.slug end
    from (select coalesce(nullif(pg_catalog.btrim(pg_catalog.left(pg_catalog.btrim(
      pg_catalog.regexp_replace(pg_catalog.lower(p_text), '[^a-z0-9]+', '-', 'g'), '-'), 80), '-'), ''), 'solution') as slug) x;
$$;

revoke all on function marketplace.answer_key_hash(text), public.report_listing_as_visitor(text, text, text),
  public.visitor_report_answer(text) from public, anon, authenticated;
-- Somebody with an account reports with it, and reads the answer there. But who signs up later keeps the number.
grant execute on function public.report_listing_as_visitor(text, text, text) to anon;
grant execute on function public.visitor_report_answer(text) to anon, authenticated;
