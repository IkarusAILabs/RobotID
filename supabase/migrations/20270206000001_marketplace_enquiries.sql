-- Enquiries from a buyer to one company (ADR-028). Reachable only while marketplace_mode is preview or on.
--
-- * A signed-in buyer writes to the company of a published listing and agrees that this company gets what
--   they wrote, with their name and their confirmed sign-in address. Nobody can send in another's name.
-- * Owners and admins of that company read it, and say whether they replied and whether it went further.
--   They reply from their own email. There is no conversation here (ADR-018).
-- * Our staff cannot read enquiries. When the company reports one, a moderator can read that one, without
--   the address, and each reading is logged.
-- * The buyer can take an enquiry back. Its text goes at once, and erasing an account removes the row.
-- * The log says that a state changed and who changed it. Never what was written, or by whom it was sent.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table marketplace.enquiries (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  buyer_id         uuid not null references account.users(id) on delete cascade,
  company_id       uuid null references marketplace.companies(id) on delete set null,
  solution_id      uuid null references marketplace.solutions(id) on delete set null,
  -- As published on that day. The buyer keeps the names when the company deletes the listing.
  company_name     text not null,
  solution_name    text not null,
  contact_name     text null check (char_length(contact_name) between 2 and 120),
  -- The confirmed sign-in address on that day.
  contact_email    text null check (char_length(contact_email) <= 254),
  organisation     text null check (char_length(organisation) between 1 and 200),
  country_code     text null check (country_code ~ '^[A-Z]{2}$'),
  place            text null check (char_length(place) between 1 and 100),
  problem          text null check (char_length(problem) between 20 and 2000),
  requirements     text null check (char_length(requirements) between 1 and 2000),
  quantity         int null check (quantity between 1 and 1000000),
  needed_by        date null,
  budget_min       numeric(11,2) null check (budget_min > 0),
  budget_max       numeric(11,2) null check (budget_max > 0),
  currency         text null check (currency ~ '^[A-Z]{3}$'),
  -- Which wording the buyer agreed to. The company is the one named above, the day is created_at.
  consent          text not null check (consent in ('enquiry-1')),
  status           text not null default 'new' check (status in ('new', 'replied', 'progressed', 'ended')),
  status_at        timestamptz null,
  -- Taken back. What was written is gone, unless a report about it is still open.
  withdrawn_at     timestamptz null,
  constraint ck_enquiries__complete check (
    withdrawn_at is not null
    or (contact_name is not null and contact_email is not null and country_code is not null and problem is not null)),
  constraint ck_enquiries__budget check (
    (currency is not null) = (budget_min is not null or budget_max is not null) and budget_max >= budget_min)
);
comment on table marketplace.enquiries is
  'What a buyer wrote to one company. Read by the buyer and by the owners and admins of that company only.';
create index ix_enquiries__company on marketplace.enquiries (company_id, created_at desc);
create index ix_enquiries__buyer on marketplace.enquiries (buyer_id, created_at desc);
create index ix_enquiries__solution on marketplace.enquiries (solution_id);
create index ix_enquiries__created on marketplace.enquiries (created_at);

alter table marketplace.enquiries enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.enquiries force row level security;
  end if;
end
$$;
revoke all on table marketplace.enquiries from public, anon, authenticated;

-- about_enquiry stays true when the enquiry itself is erased.
alter table marketplace.content_reports
  add column enquiry_id uuid null references marketplace.enquiries(id) on delete set null,
  add column about_enquiry boolean not null default false,
  add constraint ck_content_reports__enquiry check (enquiry_id is null or about_enquiry);
create index ix_content_reports__enquiry on marketplace.content_reports (enquiry_id);

-- As in 20270204000001_marketplace_commercial.sql, with two more events.
alter table marketplace.audit_events drop constraint ck_audit_events__event;
alter table marketplace.audit_events add constraint ck_audit_events__event check (event in (
  'mode_changed',
  'founder_invited', 'founder_invite_withdrawn', 'founder_invite_declined',
  'company_created', 'company_updated', 'company_deleted', 'company_lost_owner',
  'member_invited', 'invite_withdrawn', 'invite_declined', 'member_joined',
  'role_changed', 'member_removed', 'member_left',
  'solution_created', 'solution_updated', 'solution_deleted',
  'solution_image_added', 'solution_image_removed',
  'solution_submitted', 'submission_cancelled', 'changes_requested',
  'solution_published', 'solution_withdrawn', 'solution_removed',
  'company_checked', 'company_check_removed',
  'company_suspended', 'company_restored',
  'objection_raised', 'objection_answered',
  'evidence_added', 'evidence_withdrawn', 'evidence_reviewed',
  'offer_changed', 'production_changed',
  'enquiry_updated', 'enquiry_opened'));

-- Opening a reported enquiry is ours, so the company's admins do not read who did it.
create or replace function marketplace.is_staff_event(p_event text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_event in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                      'company_suspended', 'company_restored', 'objection_answered', 'evidence_reviewed', 'enquiry_opened');
$$;
-- Nor does any moderator or reviewer: one who sent the enquiry would learn that it was reported.
drop policy audit_events_select_marketplace_staff on marketplace.audit_events;
create policy audit_events_select_marketplace_staff on marketplace.audit_events
  for select to authenticated
  using (event <> 'enquiry_opened'
         and ((event not in ('evidence_added', 'evidence_withdrawn', 'evidence_reviewed')
               and util.can_review_company(company_id, 'marketplace_moderation'))
           or util.can_review_company(company_id, 'evidence_review')));
drop policy audit_events_select_company_admins on marketplace.audit_events;
create policy audit_events_select_company_admins on marketplace.audit_events
  for select to authenticated using (
    company_id is not null
    and event not in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                      'company_suspended', 'company_restored', 'objection_answered', 'evidence_reviewed', 'enquiry_opened')
    and util.has_company_role(company_id, 'admin'));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- What was written, for the buyer, the company and the export.
create or replace function marketplace.enquiry_document(p_enquiry_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
           'id', e.id, 'at', e.created_at, 'company', e.company_name, 'solution', e.solution_name,
           'contact_name', e.contact_name, 'contact_email', e.contact_email, 'organisation', e.organisation,
           'country_code', e.country_code, 'place', e.place, 'problem', e.problem, 'requirements', e.requirements,
           'quantity', e.quantity, 'needed_by', e.needed_by, 'budget_min', e.budget_min, 'budget_max', e.budget_max,
           'currency', e.currency, 'status', e.status, 'status_at', e.status_at)
    from marketplace.enquiries e where e.id = p_enquiry_id;
$$;

create or replace function marketplace.sent_enquiry(p_enquiry_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from marketplace.enquiries e where e.id = p_enquiry_id and e.buyer_id = p_user_id);
$$;

-- Removes what was written from an enquiry that was taken back. The bare row stays, so that sending and
-- taking back does not get around the daily limit.
create or replace function marketplace.wipe_enquiry(p_enquiry_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update marketplace.enquiries e
     set contact_name = null, contact_email = null, organisation = null, country_code = null, place = null,
         problem = null, requirements = null, quantity = null, needed_by = null,
         budget_min = null, budget_max = null, currency = null
   where e.id = p_enquiry_id and e.withdrawn_at is not null;
$$;

-- An enquiry that was taken back while a report about it was open loses its text with our answer.
create or replace function marketplace.wipe_reported_enquiry()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Waits for somebody who is taking it back at this moment.
  perform 1 from marketplace.enquiries e where e.id = new.enquiry_id for update;
  perform marketplace.wipe_enquiry(new.enquiry_id);
  return new;
end;
$$;
create trigger tg_content_reports__wipe_enquiry
  after update of status on marketplace.content_reports
  for each row when (old.status = 'open' and new.status <> 'open' and new.enquiry_id is not null)
  execute function marketplace.wipe_reported_enquiry();

-- ---------------------------------------------------------------------------
-- The buyer
-- ---------------------------------------------------------------------------
-- p_company: the name beside the box that was ticked. If the listing now names another one, the consent
-- was not for it.
create or replace function public.send_enquiry(p_slug text, p_company text, p_consent text, p_fields jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  f           jsonb := case when pg_catalog.jsonb_typeof(p_fields) = 'object' then p_fields else '{}'::jsonb end;
  v_name      text;
  v_org       text;
  v_place     text;
  v_country   text;
  v_problem   text;
  v_needs     text;
  v_email     text;
  v_quantity  int;
  v_by        date;
  v_min       numeric;
  v_max       numeric;
  v_currency  text := nullif(f ->> 'currency', '');
  v_company   uuid;
  v_solution  uuid;
  v_listed    text;
  v_product   text;
  v_id        uuid;
begin
  perform marketplace.assert_can_browse();
  v_name := marketplace.clean_line(f ->> 'contact_name', 'contact_name', 120);
  v_org := marketplace.clean_line(f ->> 'organisation', 'organisation', 200);
  v_place := marketplace.clean_line(f ->> 'place', 'place', 100);
  v_problem := marketplace.clean_text(f ->> 'problem', 'problem', 2000);
  v_needs := marketplace.clean_text(f ->> 'requirements', 'requirements', 2000);
  v_country := marketplace.clean_country(f ->> 'country_code');
  if v_name is null or pg_catalog.char_length(v_name) < 2 then
    raise exception 'contact_name_required: enter your name' using errcode = '22023';
  end if;
  if v_problem is null or pg_catalog.char_length(v_problem) < 20 then
    raise exception 'problem_required: describe the problem in 20 to 2,000 characters' using errcode = '22023';
  end if;
  if nullif(f ->> 'quantity', '') is not null then
    if f ->> 'quantity' ~ '^[0-9]{1,7}$' then
      v_quantity := (f ->> 'quantity')::int;
    end if;
    if v_quantity is null or v_quantity not between 1 and 1000000 then
      raise exception 'invalid_quantity: a whole number up to 1,000,000' using errcode = '22023';
    end if;
  end if;
  if nullif(f ->> 'needed_by', '') is not null then
    begin
      if f ->> 'needed_by' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        raise exception using errcode = '22007';
      end if;
      v_by := (f ->> 'needed_by')::date;
    exception when datetime_field_overflow or invalid_datetime_format then
      raise exception 'invalid_needed_by: enter a date' using errcode = '22023';
    end;
    if v_by < current_date or v_by > current_date + 3660 then
      raise exception 'invalid_needed_by: a day in the next ten years' using errcode = '22023';
    end if;
  end if;
  if coalesce(f ->> 'budget_min', '') !~ '^([0-9]{1,9}([.][0-9]{1,2})?)?$'
     or coalesce(f ->> 'budget_max', '') !~ '^([0-9]{1,9}([.][0-9]{1,2})?)?$' then
    raise exception 'invalid_budget: enter amounts as numbers' using errcode = '22023';
  end if;
  v_min := nullif(f ->> 'budget_min', '')::numeric;
  v_max := nullif(f ->> 'budget_max', '')::numeric;
  if v_min is null and v_max is null then
    v_currency := null;
  elsif v_min = 0 or v_max = 0 or v_max < v_min or v_currency is null or v_currency not in (
      'GBP', 'EUR', 'USD', 'AUD', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'HKD', 'HUF', 'ILS', 'INR',
      'JPY', 'KRW', 'MXN', 'NOK', 'NZD', 'PLN', 'RON', 'SEK', 'SGD', 'TRY', 'TWD', 'ZAR') then
    raise exception 'invalid_budget: amounts above zero, the lower one first, with a currency' using errcode = '22023';
  end if;
  if p_consent is distinct from 'enquiry-1' then
    raise exception 'consent_required: agree that the company gets this' using errcode = '22023';
  end if;
  v_email := marketplace.my_email();
  if v_email is null then
    raise exception 'email_unconfirmed: the company needs an address to reply to' using errcode = 'P0001';
  end if;

  select s.id, s.company_id into v_solution, v_company from marketplace.solutions s where s.slug = p_slug;
  perform marketplace.lock_rows(v_company, null);
  select v.company ->> 'name', v.solution ->> 'name' into v_listed, v_product
    from marketplace.solution_versions v
    join marketplace.companies c on c.id = v_company and c.status = 'active'
   where v.solution_id = v_solution and v.state = 'published';
  if v_listed is null then
    raise exception 'listing_gone: it is no longer published' using errcode = 'P0002';
  end if;
  if p_company is distinct from v_listed then
    raise exception 'consent_company: the listing names another company now' using errcode = '40001';
  end if;
  if exists (select 1 from marketplace.company_members m where m.company_id = v_company and m.user_id = v_uid) then
    raise exception 'own_company: you belong to it' using errcode = 'P0001';
  end if;

  -- One at a time for the whole site, so that the limits hold.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.enquiry'));
  if exists (select 1 from marketplace.enquiries e
              where e.buyer_id = v_uid and e.solution_id = v_solution and e.status = 'new' and e.withdrawn_at is null) then
    raise exception 'already_sent: the company has not answered your last one yet' using errcode = 'P0001';
  end if;
  if (select count(*) from marketplace.enquiries e
       where e.buyer_id = v_uid and e.created_at > pg_catalog.now() - interval '1 day') >= 5 then
    raise exception 'enquiry_limit: five a day at most' using errcode = '53400';
  end if;
  if (select count(*) from marketplace.enquiries e
       where e.company_id = v_company and e.created_at > pg_catalog.now() - interval '1 day') >= 30
     or (select count(*) from marketplace.enquiries e
          where e.created_at > pg_catalog.now() - interval '1 day') >= 300 then
    raise exception 'enquiry_busy: too many enquiries today' using errcode = '53400';
  end if;

  insert into marketplace.enquiries
    (buyer_id, company_id, solution_id, company_name, solution_name, contact_name, contact_email, organisation,
     country_code, place, problem, requirements, quantity, needed_by, budget_min, budget_max, currency, consent)
  values (v_uid, v_company, v_solution, v_listed, v_product, v_name, v_email, v_org,
          v_country, v_place, v_problem, v_needs, v_quantity, v_by, v_min, v_max, v_currency, p_consent)
  returning id into v_id;
  return v_id;
end;
$$;

-- The caller's own, also when they may no longer read listings. While the marketplace is off, only for somebody
-- who has one to read or take back: for everybody else it does not exist.
create or replace function public.my_enquiries()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not util.is_active_learner() or (marketplace.mode() = 'off' and not exists (
       select 1 from marketplace.enquiries e where e.buyer_id = auth.uid() and e.withdrawn_at is null)) then
    raise exception 'not_authorised: the marketplace is not open to you' using errcode = '42501';
  end if;
  return coalesce((
    select pg_catalog.jsonb_agg(marketplace.enquiry_document(x.id) || pg_catalog.jsonb_build_object(
             'slug', (select s.slug from marketplace.solutions s where s.id = x.solution_id))
             order by x.created_at desc, x.id)
      from (select * from marketplace.enquiries e
             where e.buyer_id = auth.uid() and e.withdrawn_at is null
             order by e.created_at desc, e.id limit 100) x), '[]'::jsonb);
end;
$$;

-- Possible at any time, also while the marketplace is off.
create or replace function public.withdraw_enquiry(p_enquiry_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  update marketplace.enquiries e set withdrawn_at = pg_catalog.now()
   where e.id = p_enquiry_id and e.buyer_id = auth.uid() and e.withdrawn_at is null;
  if not found then
    raise exception 'enquiry_not_found: it is no longer there' using errcode = 'P0002';
  end if;
  if not exists (select 1 from marketplace.content_reports r where r.enquiry_id = p_enquiry_id and r.status = 'open') then
    perform marketplace.wipe_enquiry(p_enquiry_id);
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- The company: owners and admins
-- ---------------------------------------------------------------------------
-- Fifty on a page, the newest first. Enough to choose from; the rest is in company_enquiry().
create or replace function public.company_enquiries(p_company_id uuid, p_page int)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page int := least(greatest(coalesce(p_page, 1), 1), 1000);
begin
  perform marketplace.assert_company_role(p_company_id, 'admin', false);
  return (
    with mine as (
      select e.* from marketplace.enquiries e where e.company_id = p_company_id and e.withdrawn_at is null)
    select pg_catalog.jsonb_build_object(
      'page', v_page, 'size', 50, 'total', (select count(*) from mine),
      'items', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                 'id', x.id, 'at', x.created_at, 'solution', x.solution_name, 'contact_name', x.contact_name,
                 'organisation', x.organisation, 'country_code', x.country_code, 'status', x.status)
                 order by x.created_at desc, x.id)
          from (select * from mine m order by m.created_at desc, m.id limit 50 offset (v_page - 1) * 50) x), '[]'::jsonb)));
end;
$$;

-- The company that one went to, or a refusal that does not say whether it exists.
create or replace function marketplace.enquiry_company(p_enquiry_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select e.company_id into v_company from marketplace.enquiries e where e.id = p_enquiry_id and e.withdrawn_at is null;
  perform marketplace.assert_company_role(v_company, 'admin', false);
  return v_company;
end;
$$;

create or replace function public.company_enquiry(p_enquiry_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.enquiry_company(p_enquiry_id);
begin
  return marketplace.enquiry_document(p_enquiry_id) || pg_catalog.jsonb_build_object(
    'company_id', v_company,
    'reported', exists (select 1 from marketplace.content_reports r where r.enquiry_id = p_enquiry_id and r.status = 'open'));
end;
$$;

-- p_from: what the page showed, so that two people do not overwrite each other.
create or replace function public.set_enquiry_status(p_enquiry_id uuid, p_from text, p_to text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.enquiry_company(p_enquiry_id);
begin
  if p_to is null or p_to not in ('new', 'replied', 'progressed', 'ended') then
    raise exception 'invalid_enquiry_status: choose one from the list' using errcode = '22023';
  end if;
  perform marketplace.lock_company(v_company, 'admin', false);
  if p_from is not distinct from p_to then
    return true;
  end if;
  update marketplace.enquiries e set status = p_to, status_at = pg_catalog.now()
   where e.id = p_enquiry_id and e.company_id = v_company and e.withdrawn_at is null and e.status = p_from;
  if not found then
    raise exception 'enquiry_changed: somebody changed it or took it back' using errcode = '40001';
  end if;
  perform marketplace.record_event('enquiry_updated', v_company, null, p_from, p_to);
  return true;
end;
$$;

-- Lets a moderator read this one enquiry. The sender is not told.
create or replace function public.report_enquiry(p_enquiry_id uuid, p_reason text, p_details text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_company uuid := marketplace.enquiry_company(p_enquiry_id);
  v_details text := marketplace.clean_text(p_details, 'details', 2000);
  v_id      uuid;
begin
  if p_reason is null or p_reason not in ('unlawful', 'harmful', 'misleading', 'rights', 'personal_data', 'other') then
    raise exception 'report_reason_required: choose a reason from the list' using errcode = '22023';
  end if;
  if v_details is null or pg_catalog.char_length(v_details) < 10 then
    raise exception 'details_required: say what is wrong, in 10 to 2,000 characters' using errcode = '22023';
  end if;
  perform marketplace.lock_company(v_company, 'admin', false);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.report:' || v_uid::text));
  perform 1 from marketplace.enquiries e where e.id = p_enquiry_id and e.withdrawn_at is null for update;
  if not found then
    raise exception 'enquiry_not_found: it is no longer there' using errcode = 'P0002';
  end if;
  if exists (select 1 from marketplace.content_reports r where r.enquiry_id = p_enquiry_id and r.status = 'open') then
    raise exception 'enquiry_reported: it is reported, and we have not answered yet' using errcode = 'P0001';
  end if;
  if (select count(*) from marketplace.content_reports r
       where r.reporter_id = v_uid and r.created_at > pg_catalog.now() - interval '1 day') >= 10 then
    raise exception 'rate_limited: ten reports a day at most' using errcode = '53400';
  end if;
  insert into marketplace.content_reports (reporter_id, company_id, enquiry_id, about_enquiry, company_name, reason, details)
  select v_uid, c.id, p_enquiry_id, true, c.name, p_reason, v_details from marketplace.companies c where c.id = v_company
  returning id into v_id;
  return v_id;
end;
$$;

-- As in 20270201000002_marketplace_safeguards.sql. An open report about an enquiry does not stand in the way of
-- one about something else in the company.
create or replace function public.report_marketplace(p_slug text, p_company_id uuid, p_reason text, p_details text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_details  text := marketplace.clean_text(p_details, 'details', 2000);
  v_company  uuid := p_company_id;
  v_solution uuid;
  v_version  uuid;
  v_name     text;
  v_listing  text;
  v_id       uuid;
begin
  if (p_slug is null) = (p_company_id is null) then
    raise exception 'invalid_subject: name a listing or a company' using errcode = '22023';
  end if;
  if p_slug is null then
    perform marketplace.assert_company_role(p_company_id, 'contributor', false);
  else
    perform marketplace.assert_can_browse();
    select s.id, s.company_id into v_solution, v_company from marketplace.solutions s where s.slug = p_slug;
  end if;
  if p_reason is null or p_reason not in ('unlawful', 'harmful', 'misleading', 'rights', 'personal_data', 'other') then
    raise exception 'report_reason_required: choose a reason from the list' using errcode = '22023';
  end if;
  if v_details is null or pg_catalog.char_length(v_details) < 10 then
    raise exception 'details_required: say what is wrong, in 10 to 2,000 characters' using errcode = '22023';
  end if;

  perform marketplace.lock_rows(v_company, v_uid);
  if p_slug is null then
    select c.name into v_name from marketplace.companies c where c.id = v_company and c.status = 'active';
  else
    select v.id, v.company ->> 'name', v.solution ->> 'name' into v_version, v_name, v_listing
      from marketplace.solution_versions v
      join marketplace.companies c on c.id = v_company and c.status = 'active'
     where v.solution_id = v_solution and v.state = 'published';
  end if;
  if v_name is null then
    raise exception 'listing_not_found: it is no longer there' using errcode = 'P0002';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.report:' || v_uid::text));
  if exists (select 1 from marketplace.content_reports r
              where r.reporter_id = v_uid and r.status = 'open' and r.company_id = v_company
                and r.solution_id is not distinct from v_solution and not r.about_enquiry) then
    raise exception 'already_reported: you have reported this, and we have not answered yet' using errcode = 'P0001';
  end if;
  if (select count(*) from marketplace.content_reports r
       where r.reporter_id = v_uid and r.created_at > pg_catalog.now() - interval '1 day') >= 10 then
    raise exception 'rate_limited: ten reports a day at most' using errcode = '53400';
  end if;
  insert into marketplace.content_reports
    (reporter_id, company_id, solution_id, version_id, company_name, solution_name, reason, details)
  values (v_uid, v_company, v_solution, v_version, v_name, v_listing, p_reason, v_details)
  returning id into v_id;
  return v_id;
end;
$$;

-- As in 20270202000001_marketplace_objections.sql, with the number of new enquiries.
create or replace function public.my_workspace()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not marketplace.workspace_open() then
    return pg_catalog.jsonb_build_object('open', false);
  end if;
  v_email := marketplace.my_email();
  return pg_catalog.jsonb_build_object(
    'open', true,
    'can_create', marketplace.mode() = 'on' or exists (
      select 1 from marketplace.company_invites i
       where i.company_id is null and i.email = v_email and i.expires_at > pg_catalog.now()),
    'companies', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', c.id, 'name', c.name, 'status', c.status, 'role', m.role,
               'note', case when c.status = 'suspended' then (
                         select s.note from marketplace.company_suspensions s
                          where s.company_id = c.id and s.lifted_at is null) end,
               'suspension', (
                 select pg_catalog.jsonb_build_object('id', s.id, 'objection', marketplace.objection_summary(null, s.id))
                   from marketplace.company_suspensions s
                  where s.company_id = c.id
                    and ((s.lifted_at is null and c.status = 'suspended')
                      or (s.lifted_at > pg_catalog.now() - interval '90 days'
                          and exists (select 1 from marketplace.objections o where o.suspension_id = s.id)))
                  order by s.lifted_at desc nulls first, s.suspended_at desc, s.id limit 1),
               -- For those who may read them.
               'new_enquiries', case when m.role >= 'admin' and c.status = 'active' then (
                         select count(*) from marketplace.enquiries e
                          where e.company_id = c.id and e.status = 'new' and e.withdrawn_at is null) end,
               'only_owner', m.role = 'owner' and not marketplace.has_other_owner(c.id, v_uid))
             order by pg_catalog.lower(c.name), c.id)
        from marketplace.company_members m
        join marketplace.companies c on c.id = m.company_id
       where m.user_id = v_uid), '[]'::jsonb),
    'invites', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', i.id, 'company', c.name, 'role', i.role, 'expires_at', i.expires_at)
             order by i.created_at, i.id)
        from marketplace.company_invites i
        join marketplace.companies c on c.id = i.company_id and c.status = 'active'
       where i.email = v_email and i.expires_at > pg_catalog.now()), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Our side: only what was reported
-- ---------------------------------------------------------------------------
-- As in 20270201000002_marketplace_safeguards.sql. They say whether a report is about an enquiry, and keep
-- out a moderator who sent it.
create or replace function public.my_marketplace_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if marketplace.mode() = 'off' or not util.is_active_learner() then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', r.id, 'at', r.created_at, 'company', r.company_name, 'solution', r.solution_name,
             'reason', r.reason, 'enquiry', r.about_enquiry, 'status', r.status, 'answer', r.answer) order by r.created_at desc, r.id)
      from (select * from marketplace.content_reports x
             where x.reporter_id = auth.uid() order by x.created_at desc, x.id limit 50) r), '[]'::jsonb);
end;
$$;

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
                 -- The version to open, while it is still published.
                 'version_id', case when r.version_state = 'published' then r.version_id end)
               order by r.created_at, r.id)
          from mine r where r.status = 'open'), '[]'::jsonb),
      'closed', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                 'id', c.id, 'at', c.decided_at, 'company', c.company_name, 'solution', c.solution_name,
                 'reason', c.reason, 'enquiry', c.about_enquiry, 'status', c.status, 'answer', c.answer) order by c.decided_at desc, c.id)
          from (select * from mine m where m.status <> 'open' order by m.decided_at desc, m.id limit 50) c), '[]'::jsonb)));
end;
$$;

create or replace function public.studio_answer_report(p_report_id uuid, p_acted boolean, p_answer text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_answer  text := marketplace.clean_text(p_answer, 'answer', 1000);
  v_company uuid;
begin
  select r.company_id into v_company from marketplace.content_reports r where r.id = p_report_id;
  perform marketplace.lock_for_moderation(v_company);
  if p_acted is null then
    raise exception 'invalid_decision: say whether you acted on it' using errcode = '22023';
  end if;
  if v_answer is null or pg_catalog.char_length(v_answer) < 10 then
    raise exception 'answer_required: answer the person who reported, in 10 to 1,000 characters' using errcode = '22023';
  end if;
  -- The enquiry before the report about it, in the order in which erasing its buyer takes them.
  perform 1 from marketplace.enquiries e
    where e.id = (select r.enquiry_id from marketplace.content_reports r where r.id = p_report_id) for update;
  update marketplace.content_reports r
     set status = case when p_acted then 'acted' else 'no_action' end, answer = v_answer,
         decided_by = auth.uid(), decided_at = pg_catalog.now()
   where r.id = p_report_id and r.status = 'open' and r.reporter_id is distinct from auth.uid()
     and not marketplace.sent_enquiry(r.enquiry_id, auth.uid());
  if not found then
    raise exception 'report_not_found: it is no longer open' using errcode = 'P0002';
  end if;
  return true;
end;
$$;

-- Without the address: nobody needs it to judge a text. Logged each time.
create or replace function public.studio_enquiry(p_report_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid;
  v_enquiry uuid;
  v_out     jsonb;
begin
  perform marketplace.assert_moderator(null);
  select r.company_id, r.enquiry_id into v_company, v_enquiry
    from marketplace.content_reports r
   where r.id = p_report_id and r.status = 'open' and r.reporter_id is distinct from auth.uid()
     and util.can_review_company(r.company_id, 'marketplace_moderation')
     and not marketplace.sent_enquiry(r.enquiry_id, auth.uid());
  v_out := marketplace.enquiry_document(v_enquiry) - 'contact_email';
  if v_out is null then
    raise exception 'report_not_found: it is no longer open' using errcode = 'P0002';
  end if;
  perform marketplace.record_event('enquiry_opened', v_company, null, null, null);
  return v_out;
end;
$$;

-- ---------------------------------------------------------------------------
-- Export. Erasing an account removes the enquiries it sent: buyer_id cascades.
-- ---------------------------------------------------------------------------
-- As in 20270201000002_marketplace_safeguards.sql, and it also locks the companies the person wrote to. Their
-- enquiries go with the account, and a moderator or the company may be working on one.
create or replace function marketplace.release_companies()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  r       record;
begin
  -- The sign-in record is still there to say what the address was.
  select nullif(pg_catalog.lower(pg_catalog.btrim(u.email)), '') into v_email from auth.users u where u.id = old.id;
  -- All of them at once and in one order, so that two erasures cannot block each other.
  perform 1 from marketplace.companies c
    where pg_catalog.lower(c.contact_email) = v_email
       or exists (select 1 from marketplace.company_members m where m.company_id = c.id and m.user_id = old.id)
       or exists (select 1 from marketplace.enquiries e where e.company_id = c.id and e.buyer_id = old.id)
    order by c.id for update;
  for r in select m.company_id, m.role from marketplace.company_members m
            where m.user_id = old.id order by m.company_id loop
    if not exists (select 1 from marketplace.company_members m
                    where m.company_id = r.company_id and m.user_id <> old.id) then
      perform marketplace.record_event('company_deleted', r.company_id, null, null, null);
      delete from marketplace.companies c where c.id = r.company_id;
    elsif r.role = 'owner' and not exists (select 1 from marketplace.company_members m
                    where m.company_id = r.company_id and m.user_id <> old.id and m.role = 'owner') then
      delete from marketplace.company_invites i where i.company_id = r.company_id;
      update marketplace.companies c
         set status = 'no_owner', contact_email = null, revision = c.revision + 1, updated_at = pg_catalog.now()
       where c.id = r.company_id;
      perform marketplace.record_event('company_lost_owner', r.company_id, null, null, null);
    end if;
  end loop;
  for r in update marketplace.companies c
              set contact_email = null, revision = c.revision + 1, updated_at = pg_catalog.now()
            where pg_catalog.lower(c.contact_email) = v_email
        returning c.id loop
    perform marketplace.record_event('company_updated', r.id, null, null, null);
  end loop;
  -- Invitations to this address.
  delete from marketplace.company_invites i where i.email = v_email;
  return old;
end;
$$;

alter function account.export_my_data() rename to export_my_data_with_evidence;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_evidence();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'marketplace_enquiries', coalesce((
      select pg_catalog.jsonb_agg((marketplace.enquiry_document(e.id) - 'id') || pg_catalog.jsonb_build_object(
               'consent', e.consent, 'taken_back_at', e.withdrawn_at) order by e.created_at, e.id)
        from marketplace.enquiries e where e.buyer_id = auth.uid()), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- How long it is kept: a proposal, and the clean-up is off
-- ---------------------------------------------------------------------------
create or replace function ops.retention_kinds()
returns table (kind text, unit text, min_period integer, max_period integer)
language sql
immutable
security definer
set search_path = ''
as $$
  values ('failed_age_screen', 'days', 1, 365),
         ('invitation', 'days', 1, 365),
         ('auth_log', 'days', 30, 730),
         ('job_log', 'days', 30, 730),
         ('error_report', 'months', 1, 84),
         ('request_text', 'months', 1, 84),
         ('request_record', 'months', 12, 120),
         ('marketplace_report', 'months', 1, 84),
         ('marketplace_version', 'months', 6, 84),
         ('marketplace_suspension', 'months', 6, 84),
         ('marketplace_enquiry', 'months', 1, 36);
$$;

create or replace function ops.expired_ids(p_kind text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cutoff timestamptz := ops.retention_cutoff(p_kind);
begin
  case p_kind
    -- Refused screens, and passed ones nobody opened an account with.
    when 'failed_age_screen' then return query
      select a.id from account.age_screen_records a
       where a.user_id is null and a.screened_at < v_cutoff
         and not exists (select 1 from account.users u where u.age_screen_id = a.id);
    when 'invitation' then return query
      select i.id from account.registration_invites i where i.expires_at < v_cutoff;
    when 'auth_log' then return query
      select l.id from auth.audit_log_entries l where l.created_at < v_cutoff;
    when 'job_log' then return query
      select j.id from ops.job_runs j where j.ended_at < v_cutoff;
    when 'error_report' then return query
      select r.id from editorial.error_reports r
       where r.status in ('actioned', 'declined') and r.handled_at < v_cutoff;
    when 'request_text' then return query
      select d.id from account.data_subject_requests d
       where d.status = 'closed' and coalesce(d.completed_at, d.responded_at, d.requested_at) < v_cutoff
         and (d.details is not null or d.contact_email is not null or d.outcome_note is not null
              or d.extension_reason <> 'Removed');
    when 'request_record' then return query
      select d.id from account.data_subject_requests d
       where d.status = 'closed' and coalesce(d.completed_at, d.responded_at, d.requested_at) < v_cutoff;
    when 'marketplace_report' then return query
      select r.id from marketplace.content_reports r where r.status <> 'open' and r.decided_at < v_cutoff;
    -- Earlier copies, with the decision and the objection about them. Never one that is waiting or
    -- published, nor any of a solution with an objection that is open or was answered since the cutoff:
    -- without the later ones, an old refusal would look like the last answer. Oldest first, for the
    -- same reason.
    when 'marketplace_version' then return query
      select v.id from marketplace.solution_versions v
       where v.state not in ('submitted', 'published') and coalesce(v.ended_at, v.decided_at) < v_cutoff
         and not exists (select 1 from marketplace.objections o join marketplace.solution_versions w on w.id = o.version_id
                          where w.solution_id = v.solution_id and (o.status = 'open' or o.decided_at >= v_cutoff))
       order by coalesce(v.ended_at, v.decided_at), v.version_no;
    when 'marketplace_suspension' then return query
      select s.id from marketplace.company_suspensions s
       where s.lifted_at < v_cutoff
         and not exists (select 1 from marketplace.objections o where o.suspension_id = s.id and o.status = 'open');
    -- Counted from the day it was sent, whatever became of it. One that is reported waits for our answer.
    when 'marketplace_enquiry' then return query
      select e.id from marketplace.enquiries e
       where e.created_at < v_cutoff
         and not exists (select 1 from marketplace.content_reports r where r.enquiry_id = e.id and r.status = 'open');
  end case;
end;
$$;

create or replace function ops.purge_expired()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_run    uuid;
  v_ids    uuid[];
  v_n      integer;
  v_total  integer := 0;
  v_done   text[] := '{}';
  v_failed text[] := '{}';
  k        record;
begin
  if not coalesce((ops.retention_setting() ->> 'enabled')::boolean, false) then
    return 0;
  end if;
  insert into ops.job_runs (job_name) values ('purge_expired') returning id into v_run;

  for k in select r.kind from ops.retention_kinds() r loop
    begin
      -- At most 1,000 of a kind in one run: a mistake in a setting cannot empty a table overnight.
      select coalesce(pg_catalog.array_agg(e.id), '{}'::uuid[]) into v_ids
        from (select x.id from ops.expired_ids(k.kind) x(id) limit 1000) e;
      v_n := 0;
      if k.kind = 'failed_age_screen' then
        delete from account.age_screen_records a where a.id = any (v_ids);
      elsif k.kind = 'invitation' then
        delete from account.registration_invites i where i.id = any (v_ids);
      elsif k.kind = 'auth_log' then
        delete from auth.audit_log_entries l where l.id = any (v_ids);
      elsif k.kind = 'job_log' then
        delete from ops.job_runs j where j.id = any (v_ids);
      elsif k.kind = 'error_report' then
        delete from editorial.error_reports r where r.id = any (v_ids);
      elsif k.kind = 'request_text' then
        -- The row stays: it shows that a request was made and answered in time.
        update account.data_subject_requests d
           set details = null, contact_email = null, outcome_note = null,
               extension_reason = case when d.extension_reason is null then null else 'Removed' end
         where d.id = any (v_ids);
      elsif k.kind = 'request_record' then
        delete from account.data_subject_requests d where d.id = any (v_ids);
      elsif k.kind = 'marketplace_report' then
        delete from marketplace.content_reports r where r.id = any (v_ids);
      elsif k.kind = 'marketplace_version' then
        delete from marketplace.solution_versions v where v.id = any (v_ids);
      elsif k.kind = 'marketplace_suspension' then
        delete from marketplace.company_suspensions s where s.id = any (v_ids);
      elsif k.kind = 'marketplace_enquiry' then
        delete from marketplace.enquiries e where e.id = any (v_ids);
      end if;
      get diagnostics v_n = row_count;
      v_total := v_total + v_n;
      if v_n > 0 then
        v_done := v_done || pg_catalog.format('%s %s', v_n, k.kind);
      end if;
    exception when others then
      -- One kind failing must not stop the others. SQLSTATE only: a message can quote a row.
      v_failed := v_failed || pg_catalog.format('%s %s', k.kind, sqlstate);
    end;
  end loop;

  update ops.job_runs j
     set status = case when pg_catalog.cardinality(v_failed) > 0 then 'failed' else 'succeeded' end,
         ended_at = pg_catalog.clock_timestamp(), rows_affected = v_total,
         error_text = nullif(pg_catalog.array_to_string(v_failed, ', '), '')
   where j.id = v_run;

  -- The lasting record: how many of each kind, and nothing about whose they were.
  if v_total > 0 then
    insert into editorial.change_events (
      event_source, schema_name, table_name, row_id, operation, actor_role, diff_summary)
    values ('db_trigger', 'ops', 'retention', v_run, 'delete', 'system',
            'Retention clean-up: ' || pg_catalog.array_to_string(v_done, ', '));
  end if;
  return v_total;
end;
$$;

-- Nobody has approved the new period, so the setting goes back to off and not approved.
update editorial.policy_parameters p
   set value_json = p.value_json
         || '{"enabled": false, "approved_by": null, "approved_on": null}'::jsonb
         || pg_catalog.jsonb_build_object('periods', (p.value_json -> 'periods') || '{"marketplace_enquiry": 12}'::jsonb),
       rationale = 'A period for enquiries was added. All of them need an approval, so the clean-up is off.'
 where p.key = 'retention';

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  marketplace.enquiry_document(uuid), marketplace.sent_enquiry(uuid, uuid), marketplace.wipe_enquiry(uuid),
  marketplace.wipe_reported_enquiry(), marketplace.enquiry_company(uuid),
  account.export_my_data(), account.export_my_data_with_evidence(),
  public.send_enquiry(text, text, text, jsonb), public.my_enquiries(), public.withdraw_enquiry(uuid),
  public.company_enquiries(uuid, int), public.company_enquiry(uuid), public.set_enquiry_status(uuid, text, text),
  public.report_enquiry(uuid, text, text), public.studio_enquiry(uuid)
  from public, anon, authenticated;
grant execute on function
  public.send_enquiry(text, text, text, jsonb), public.my_enquiries(), public.withdraw_enquiry(uuid),
  public.company_enquiries(uuid, int), public.company_enquiry(uuid), public.set_enquiry_status(uuid, text, text),
  public.report_enquiry(uuid, text, text), public.studio_enquiry(uuid)
  to authenticated;
