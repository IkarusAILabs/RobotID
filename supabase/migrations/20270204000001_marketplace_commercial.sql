-- Commercial terms and openness (ADR-026). Reachable only while marketplace_mode is preview or on.
--
-- * Price, smallest order, delivery time and output are numbers and fixed choices. An admin of the
--   company changes them at any time, also on a published listing. Each save adds a dated row, and
--   the last one counts. They are not part of the copy that we check.
-- * What needs words (warranty, support, where it is made and sold) and how open the design is are part
--   of the draft, and are published with the copy.
-- * What was reached, what is possible now and what is planned stay apart, here and on every page.
-- * All of it is the company's own statement. Nothing here is a promise of delivery.

-- ---------------------------------------------------------------------------
-- Numbers that change: only ever added to
-- ---------------------------------------------------------------------------
-- No column says who saved it: marketplace.audit_events does, and forgets an erased account.
create table marketplace.commercial_offers (
  id                bigint generated always as identity primary key,
  solution_id       uuid not null references marketplace.solutions(id) on delete cascade,
  -- How it is sold, with what one price is for.
  pricing_model     text null check (pricing_model in (
                      'purchase', 'lease_month', 'lease_year', 'service_month', 'service_year', 'use_hour', 'use_task')),
  -- Empty: not provided. That is different from "on request" and "not disclosed".
  price_answer      text null check (price_answer in ('stated', 'on_request', 'not_disclosed')),
  price_min         numeric(11,2) null check (price_min > 0),
  price_max         numeric(11,2) null,
  currency          text null check (currency in (
                      'GBP', 'EUR', 'USD', 'AUD', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'HKD', 'HUF', 'ILS', 'INR',
                      'JPY', 'KRW', 'MXN', 'NOK', 'NZD', 'PLN', 'RON', 'SEK', 'SGD', 'TRY', 'TWD', 'ZAR')),
  min_order_answer  text null check (min_order_answer in ('stated', 'not_disclosed')),
  min_order         int null check (min_order between 1 and 1000000),
  lead_time_answer  text null check (lead_time_answer in ('stated', 'not_disclosed')),
  lead_weeks_min    int null check (lead_weeks_min between 0 and 520),
  lead_weeks_max    int null check (lead_weeks_max <= 520),
  created_at        timestamptz not null default now(),
  constraint ck_commercial_offers__price check (case when price_answer = 'stated'
    then price_min is not null and currency is not null and pricing_model is not null
    else num_nonnulls(price_min, price_max, currency) = 0 end),
  constraint ck_commercial_offers__range check (price_max > price_min),
  constraint ck_commercial_offers__order check ((min_order is not null) = (min_order_answer is not distinct from 'stated')),
  constraint ck_commercial_offers__lead check (case when lead_time_answer = 'stated'
    then lead_weeks_min is not null else num_nonnulls(lead_weeks_min, lead_weeks_max) = 0 end),
  constraint ck_commercial_offers__weeks check (lead_weeks_max > lead_weeks_min)
);
comment on table marketplace.commercial_offers is
  'Indicative price, smallest order and delivery time, as companies state them. The last row of a solution counts.';
create index ix_commercial_offers__solution on marketplace.commercial_offers (solution_id, id desc);

create table marketplace.production_declarations (
  id           bigint generated always as identity primary key,
  solution_id  uuid not null references marketplace.solutions(id) on delete cascade,
  -- current: possible today. demonstrated: the most it has made in one period. planned: not yet possible.
  kind         text not null check (kind in ('current', 'demonstrated', 'planned')),
  answer       marketplace.capability_answer null,
  units        int null check (units between 1 and 100000000),
  per          text null check (per in ('week', 'month', 'year')),
  -- When it was reached, or from when it is planned.
  on_date      date null,
  created_at   timestamptz not null default now(),
  constraint ck_production_declarations__units check (case when answer = 'stated'
    then units is not null and per is not null else num_nonnulls(units, per) = 0 end),
  constraint ck_production_declarations__date check (
    (on_date is not null) = (answer is not distinct from 'stated' and kind <> 'current'))
);
comment on table marketplace.production_declarations is
  'Output now, highest output reached, and planned output, as companies state them. The last row of each kind counts.';
create index ix_production_declarations__solution on marketplace.production_declarations (solution_id, id desc);

-- The guard from 20270203000001, now also for a table in which no column may change: without arguments
-- tg_argv is null, and the comparison would let everything through.
create or replace function marketplace.guard_fixed_row()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_may_change text[] := coalesce(tg_argv, '{}');
begin
  if pg_catalog.to_jsonb(new) - v_may_change is distinct from pg_catalog.to_jsonb(old) - v_may_change then
    raise exception 'locked_row: % cannot be changed', tg_table_name using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_commercial_offers__locked
  before update on marketplace.commercial_offers
  for each row execute function marketplace.guard_fixed_row();
create trigger tg_production_declarations__locked
  before update on marketplace.production_declarations
  for each row execute function marketplace.guard_fixed_row();

-- ---------------------------------------------------------------------------
-- Words: part of the draft
-- ---------------------------------------------------------------------------
alter table marketplace.solutions
  add column price_covers           text null check (char_length(price_covers) between 1 and 1000),
  add column customisation          text null check (char_length(customisation) between 1 and 1000),
  add column warranty               text null check (char_length(warranty) between 1 and 1000),
  add column maintenance            text null check (char_length(maintenance) between 1 and 1000),
  add column spare_parts            text null check (char_length(spare_parts) between 1 and 1000),
  add column support                text null check (char_length(support) between 1 and 1000),
  add column manufacturing_country  text null check (manufacturing_country ~ '^[A-Z]{2}$'),
  add column manufacturing_place    text null check (char_length(manufacturing_place) between 1 and 120),
  add column sales_regions          text[] not null default '{}',
  add column sales_notes            text null check (char_length(sales_notes) between 1 and 300),
  -- A page of the company where a buyer can ask. No address of a person is asked for.
  add column sales_url              text null check (sales_url ~ '^https://' and char_length(sales_url) <= 300),
  add constraint ck_solutions__sales_regions check (
    sales_regions <@ array['worldwide', 'united_kingdom', 'european_union', 'europe_other', 'north_america',
                           'latin_america', 'middle_east', 'africa', 'asia', 'oceania']
    and (sales_regions = '{worldwide}' or not 'worldwide' = any (sales_regions)));

-- No row means that the company has not answered yet.
create table marketplace.solution_openness (
  solution_id      uuid not null references marketplace.solutions(id) on delete cascade,
  part             text not null check (part in ('hardware', 'firmware', 'software')),
  -- open: the source of all of it is published, under a licence that lets others use, change and pass it
  -- on, also commercially. partly: some of it, or under narrower terms.
  openness         text not null check (openness in ('open', 'partly', 'closed', 'not_disclosed', 'not_applicable')),
  licence          text null check (char_length(licence) between 1 and 80),
  repository_url   text null check (repository_url ~ '^https://' and char_length(repository_url) <= 300),
  upkeep           text null check (upkeep in ('active', 'occasional', 'stopped')),
  last_release     text null check (char_length(last_release) between 1 and 40),
  last_release_on  date null,
  -- Which part of it is open, or why the question does not apply.
  detail           text null check (char_length(detail) between 1 and 1000),
  constraint pk_solution_openness primary key (solution_id, part),
  constraint ck_solution_openness__open check (openness <> 'open' or (licence is not null and repository_url is not null)),
  constraint ck_solution_openness__source check (
    openness in ('open', 'partly') or num_nonnulls(licence, repository_url, upkeep, last_release, last_release_on) = 0),
  constraint ck_solution_openness__detail check (
    (openness not in ('partly', 'not_applicable') or detail is not null) and (openness <> 'not_disclosed' or detail is null))
);
comment on table marketplace.solution_openness is
  'Whether the design of the hardware, the firmware and the software is open, as companies state it.';

-- Default deny: no policy and no grant. Only the functions below reach these tables.
alter table marketplace.commercial_offers enable row level security;
alter table marketplace.production_declarations enable row level security;
alter table marketplace.solution_openness enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.commercial_offers force row level security;
    alter table marketplace.production_declarations force row level security;
    alter table marketplace.solution_openness force row level security;
  end if;
end
$$;
revoke all on table marketplace.commercial_offers, marketplace.production_declarations, marketplace.solution_openness
  from public, anon, authenticated;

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
  'offer_changed', 'production_changed'));

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------
-- The numbers as they are today, with the day they were given. "old": more than a year ago. "passed": a
-- plan whose date is over. Both are worked out here, so that no page can forget them.
create or replace function marketplace.commercial_document(p_solution_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'offer', (
      select pg_catalog.jsonb_build_object(
               'id', o.id, 'at', o.created_at, 'old', o.created_at < pg_catalog.now() - interval '1 year',
               'pricing_model', o.pricing_model, 'price_answer', o.price_answer, 'price_min', o.price_min,
               'price_max', o.price_max, 'currency', o.currency, 'min_order_answer', o.min_order_answer,
               'min_order', o.min_order, 'lead_time_answer', o.lead_time_answer,
               'lead_weeks_min', o.lead_weeks_min, 'lead_weeks_max', o.lead_weeks_max)
        from marketplace.commercial_offers o where o.solution_id = p_solution_id order by o.id desc limit 1),
    'production', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', p.id, 'at', p.created_at, 'old', p.created_at < pg_catalog.now() - interval '1 year',
               'kind', p.kind, 'answer', p.answer, 'units', p.units, 'per', p.per, 'on_date', p.on_date,
               'passed', coalesce(p.kind = 'planned' and p.on_date < current_date, false)) order by p.kind)
        from (select distinct on (d.kind) d.* from marketplace.production_declarations d
               where d.solution_id = p_solution_id order by d.kind, d.id desc) p), '[]'::jsonb));
$$;

-- As in 20270203000001_marketplace_assurance.sql, with the terms and the openness: format 3.
create or replace function marketplace.solution_document(p_solution_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'format', 3,
    'name', s.name, 'summary', s.summary, 'description', s.description, 'made_by', s.made_by,
    'product_version', s.product_version, 'stage', s.stage, 'website_url', s.website_url,
    'documentation_url', s.documentation_url, 'video_url', s.video_url, 'problem', s.problem,
    'current_process', s.current_process, 'how_it_solves', s.how_it_solves,
    'applications', s.applications, 'business_value', s.business_value, 'limitations', s.limitations,
    'terms', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code', t.code, 'kind', t.kind, 'name', t.name)
                                  order by t.kind, t.sort_order)
        from marketplace.solution_terms x join marketplace.taxonomy_terms t on t.code = x.term_code
       where x.solution_id = s.id), '[]'::jsonb),
    'capabilities', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'topic', t.code, 'name', t.name, 'answer', c.answer, 'detail', c.detail) order by t.sort_order)
        from marketplace.solution_capabilities c join marketplace.taxonomy_terms t on t.code = c.topic_code
       where c.solution_id = s.id), '[]'::jsonb),
    'specifications', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'measure', p.measure_code, 'name', coalesce(t.name, p.name), 'value', pg_catalog.trim_scale(p.value),
               'unit', coalesce(t.unit, p.unit), 'conditions', p.conditions, 'basis', p.basis) order by p.row_no)
        from marketplace.solution_specifications p
        left join marketplace.taxonomy_terms t on t.code = p.measure_code
       where p.solution_id = s.id), '[]'::jsonb),
    'images', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', m.id, 'path', m.storage_path, 'alt', m.alt_text, 'main', m.is_main)
             order by m.is_main desc, m.created_at, m.id)
        from marketplace.solution_media m where m.solution_id = s.id), '[]'::jsonb),
    'claims', marketplace.claims_document(s.company_id, s.id),
    'price_covers', s.price_covers, 'customisation', s.customisation, 'warranty', s.warranty,
    'maintenance', s.maintenance, 'spare_parts', s.spare_parts, 'support', s.support,
    'manufacturing_country', s.manufacturing_country, 'manufacturing_place', s.manufacturing_place,
    'sales_regions', s.sales_regions, 'sales_notes', s.sales_notes, 'sales_url', s.sales_url,
    'openness', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'part', o.part, 'openness', o.openness, 'licence', o.licence, 'repository_url', o.repository_url,
               'upkeep', o.upkeep, 'last_release', o.last_release, 'last_release_on', o.last_release_on,
               'detail', o.detail) order by o.part)
        from marketplace.solution_openness o where o.solution_id = s.id), '[]'::jsonb))
    from marketplace.solutions s
   where s.id = p_solution_id;
$$;

-- As in 20270203000001_marketplace_assurance.sql, with today's numbers. They are not part of the copy.
create or replace function public.solution_workspace(p_solution_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.solution_company(p_solution_id);
begin
  perform marketplace.assert_company_role(v_company, 'contributor', false);
  return pg_catalog.jsonb_build_object(
    'id', p_solution_id,
    'company_id', v_company,
    'revision', (select s.revision from marketplace.solutions s where s.id = p_solution_id),
    'can_delete', util.has_company_role(v_company, 'admin'),
    'can_submit', util.has_company_role(v_company, 'admin'),
    'document', marketplace.solution_document(p_solution_id),
    'gaps', pg_catalog.to_jsonb(marketplace.solution_gaps(p_solution_id)),
    'listing', marketplace.solution_listing(p_solution_id),
    'commercial', marketplace.commercial_document(p_solution_id),
    'assurance', marketplace.assurance(v_company, p_solution_id, marketplace.solution_document(p_solution_id), marketplace.company_document(v_company)),
    'options', (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', t.code, 'kind', t.kind, 'name', t.name, 'hint', t.hint, 'unit', t.unit)
             order by t.kind, t.sort_order)
        from marketplace.taxonomy_terms t));
end;
$$;

create or replace function public.studio_listing(p_version_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v          marketplace.solution_versions%rowtype;
  v_company  uuid;
  v_previous jsonb;
begin
  select x.* into v from marketplace.solution_versions x
   where x.id = p_version_id and (x.state in ('submitted', 'published') or marketplace.has_open_objection(x.id));
  v_company := marketplace.solution_company(v.solution_id);
  perform marketplace.assert_moderator(v_company);
  if v.id is null then
    raise exception 'submission_not_found: it is no longer waiting' using errcode = 'P0002';
  end if;
  select x.solution || pg_catalog.jsonb_build_object('company', x.company) into v_previous
    from marketplace.solution_versions x
   where x.solution_id = v.solution_id and x.state = 'published' and x.id <> v.id;
  return pg_catalog.jsonb_build_object(
    'id', v.id, 'state', v.state, 'version', v.version_no, 'at', v.submitted_at, 'content_hash', v.content_hash,
    'solution', v.solution, 'company', v.company,
    -- Names of the parts that differ from the published version, or null when there is none. A question
    -- that the older copy was never asked counts only once it has an answer.
    'changed', case when v_previous is not null then coalesce((
      select pg_catalog.jsonb_agg(n.key order by n.key)
        from pg_catalog.jsonb_each(v.solution || pg_catalog.jsonb_build_object('company', v.company)) n
       where n.key <> 'format' and n.value is distinct from v_previous -> n.key
         and (v_previous ? n.key or n.value not in ('null'::jsonb, '[]'::jsonb))), '[]'::jsonb) end,
    'identity', (
      select pg_catalog.jsonb_build_object(
               'company_id', c.id, 'revision', c.revision, 'active', c.status = 'active', 'name', c.name,
               'legal_name', c.legal_name, 'registration_number', c.registration_number,
               'country_code', c.country_code, 'website_url', c.website_url)
        from marketplace.companies c where c.id = v_company),
    'check', marketplace.current_company_check(v_company),
    'earlier', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'version', e.version_no, 'state', e.state, 'at', coalesce(e.ended_at, e.decided_at),
               'reasons', pg_catalog.to_jsonb(e.reasons), 'note', e.note) order by e.version_no desc)
        from marketplace.solution_versions e where e.solution_id = v.solution_id and e.version_no < v.version_no), '[]'::jsonb),
    'reasons', pg_catalog.to_jsonb(v.reasons), 'note', v.note,
    'topics', marketplace.capability_topics(), 'security_topics', marketplace.security_topics(),
    'assurance', marketplace.assurance(v_company, v.solution_id, v.solution, v.company),
    'commercial', marketplace.commercial_document(v.solution_id));
end;
$$;

create or replace function public.marketplace_listing(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_solution uuid;
  v_company  uuid;
  v_out      jsonb;
begin
  perform marketplace.assert_can_browse();
  select s.id, s.company_id into v_solution, v_company from marketplace.solutions s where s.slug = p_slug;
  if not found then
    return null;
  end if;
  select pg_catalog.jsonb_build_object(
           'state', 'published', 'version', v.version_no, 'published_at', v.decided_at,
           'solution', v.solution, 'company', v.company,
           -- A check of a new name says nothing about a page that still shows the old one.
           'check', case when (c.name, c.country_code) is not distinct from (v.company ->> 'name', v.company ->> 'country_code')
                         then marketplace.current_company_check(v_company) end,
           'topics', marketplace.capability_topics(), 'security_topics', marketplace.security_topics(),
           -- The copy says what was stated; this says how far it is checked today.
           'assurance', marketplace.assurance(v_company, v_solution, v.solution, v.company),
           -- Today's numbers, each with its date. The company changes them without a new copy.
           'commercial', marketplace.commercial_document(v_solution)) into v_out
    from marketplace.solution_versions v
    join marketplace.companies c on c.id = v_company and c.status = 'active'
   where v.solution_id = v_solution and v.state = 'published';
  return coalesce(v_out, pg_catalog.jsonb_build_object('state', 'withdrawn'));
end;
$$;

-- ---------------------------------------------------------------------------
-- Writing the numbers: admins and owners, because a published page shows them at once
-- ---------------------------------------------------------------------------
create or replace function marketplace.clean_count(p_value text, p_field text)
returns int
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := marketplace.clean_line(p_value, p_field, 20);
begin
  if v !~ '^[0-9]{1,9}$' then
    raise exception 'invalid_%: enter a whole number', p_field using errcode = '22023';
  end if;
  return v::int;
end;
$$;

create or replace function marketplace.clean_date(p_value text, p_field text)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := marketplace.clean_line(p_value, p_field, 20);
begin
  if v !~ '^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'invalid_%: enter a date', p_field using errcode = '22023';
  end if;
  return pg_catalog.make_date(pg_catalog.left(v, 4)::int, pg_catalog.substr(v, 6, 2)::int, pg_catalog.right(v, 2)::int);
exception when datetime_field_overflow then
  raise exception 'invalid_%: enter a date', p_field using errcode = '22023';
end;
$$;

-- p_last: the newest row that the form showed, or null when there was none. So nobody overwrites a
-- change they have not seen. Saving the same again is useful: it says that it is still right.
create or replace function public.set_commercial_offer(p_solution_id uuid, p_last bigint, p_fields jsonb)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'admin');
  o          marketplace.commercial_offers%rowtype;
  v_price    text;
  v_id       bigint;
begin
  if pg_catalog.jsonb_typeof(p_fields) is distinct from 'object' then
    raise exception 'invalid_fields: expected an object' using errcode = '22023';
  end if;
  if (select max(x.id) from marketplace.commercial_offers x where x.solution_id = p_solution_id) is distinct from p_last then
    raise exception 'stale: somebody else has changed this since you opened it' using errcode = 'P0001';
  end if;
  if (select count(*) from marketplace.commercial_offers x
       where x.solution_id = p_solution_id and x.created_at > pg_catalog.now() - interval '1 day') >= 20 then
    raise exception 'too_many_changes: twenty a day' using errcode = '53400';
  end if;
  o.pricing_model := nullif(p_fields ->> 'pricing_model', '');
  o.price_answer := nullif(p_fields ->> 'price_answer', '');
  o.min_order_answer := nullif(p_fields ->> 'min_order_answer', '');
  o.lead_time_answer := nullif(p_fields ->> 'lead_time_answer', '');
  if o.price_answer = 'stated' then
    v_price := marketplace.clean_line(p_fields ->> 'price_min', 'price', 20);
    if v_price !~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then
      raise exception 'invalid_price: enter an amount, such as 12500' using errcode = '22023';
    end if;
    o.price_min := v_price::numeric;
    v_price := marketplace.clean_line(p_fields ->> 'price_max', 'price', 20);
    if v_price !~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then
      raise exception 'invalid_price: enter an amount, such as 12500' using errcode = '22023';
    end if;
    o.price_max := v_price::numeric;
    o.currency := nullif(p_fields ->> 'currency', '');
    if o.price_min is null or o.currency is null or o.pricing_model is null then
      raise exception 'price_incomplete: a price needs a currency and how it is sold' using errcode = '22023';
    end if;
  end if;
  if o.min_order_answer = 'stated' then
    o.min_order := marketplace.clean_count(p_fields ->> 'min_order', 'min_order');
  end if;
  if o.lead_time_answer = 'stated' then
    o.lead_weeks_min := marketplace.clean_count(p_fields ->> 'lead_weeks_min', 'lead_time');
    o.lead_weeks_max := marketplace.clean_count(p_fields ->> 'lead_weeks_max', 'lead_time');
  end if;
  begin
    insert into marketplace.commercial_offers (
      solution_id, pricing_model, price_answer, price_min, price_max, currency,
      min_order_answer, min_order, lead_time_answer, lead_weeks_min, lead_weeks_max)
    values (p_solution_id, o.pricing_model, o.price_answer, o.price_min, o.price_max, o.currency,
            o.min_order_answer, o.min_order, o.lead_time_answer, o.lead_weeks_min, o.lead_weeks_max)
    returning id into v_id;
  exception when check_violation then
    raise exception 'invalid_offer: an answer is not on the list, or a number is missing or out of range' using errcode = '22023';
  end;
  perform marketplace.record_solution_event('offer_changed', v_company, p_solution_id, null);
  return v_id;
end;
$$;

-- p_fields: {"current": {...}, "demonstrated": {...}, "planned": {...}}. All three are saved together, so
-- that they have one date and one left empty is "not provided" from now on.
create or replace function public.set_production(p_solution_id uuid, p_last bigint, p_fields jsonb)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'admin');
  v_kind     text;
  v          jsonb;
  v_answer   text;
  v_units    int;
  v_per      text;
  v_date     date;
  v_id       bigint;
begin
  if pg_catalog.jsonb_typeof(p_fields) is distinct from 'object' then
    raise exception 'invalid_fields: expected an object' using errcode = '22023';
  end if;
  if (select max(x.id) from marketplace.production_declarations x where x.solution_id = p_solution_id) is distinct from p_last then
    raise exception 'stale: somebody else has changed this since you opened it' using errcode = 'P0001';
  end if;
  if (select count(*) from marketplace.production_declarations x
       where x.solution_id = p_solution_id and x.created_at > pg_catalog.now() - interval '1 day') >= 60 then
    raise exception 'too_many_changes: twenty a day' using errcode = '53400';
  end if;
  foreach v_kind in array array['current', 'demonstrated', 'planned'] loop
    v := p_fields -> v_kind;
    v_answer := nullif(v ->> 'answer', '');
    v_units := null;
    v_per := null;
    v_date := null;
    if v_answer is not null and v_answer <> all (pg_catalog.enum_range(null::marketplace.capability_answer)::text[]) then
      raise exception 'invalid_production: an answer is not on the list' using errcode = '22023';
    end if;
    if v_answer = 'stated' then
      v_units := marketplace.clean_count(v ->> 'units', 'production');
      v_per := nullif(v ->> 'per', '');
      if v_kind <> 'current' then
        v_date := marketplace.clean_date(v ->> 'on_date', 'production_date');
        if v_date is null or (v_kind = 'demonstrated' and v_date > current_date)
           or (v_kind = 'planned' and v_date <= current_date) then
          raise exception 'production_date: what was reached is today or earlier, and a plan is later' using errcode = '22023';
        end if;
      end if;
    end if;
    begin
      insert into marketplace.production_declarations (solution_id, kind, answer, units, per, on_date)
      values (p_solution_id, v_kind, v_answer::marketplace.capability_answer, v_units, v_per, v_date)
      returning id into v_id;
    exception when check_violation then
      raise exception 'invalid_production: a number or its period is missing or out of range' using errcode = '22023';
    end;
  end loop;
  perform marketplace.record_solution_event('production_changed', v_company, p_solution_id, null);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Writing the draft
-- ---------------------------------------------------------------------------
create or replace function public.update_solution_terms(
  p_solution_id uuid, p_revision int, p_fields jsonb, p_regions text[])
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'contributor');
  v          marketplace.solutions%rowtype;
  v_regions  text[];
  v_revision int;
begin
  if pg_catalog.jsonb_typeof(p_fields) is distinct from 'object' then
    raise exception 'invalid_fields: expected an object' using errcode = '22023';
  end if;
  v.price_covers := marketplace.clean_text(p_fields ->> 'price_covers', 'price_covers', 1000);
  v.customisation := marketplace.clean_text(p_fields ->> 'customisation', 'customisation', 1000);
  v.warranty := marketplace.clean_text(p_fields ->> 'warranty', 'warranty', 1000);
  v.maintenance := marketplace.clean_text(p_fields ->> 'maintenance', 'maintenance', 1000);
  v.spare_parts := marketplace.clean_text(p_fields ->> 'spare_parts', 'spare_parts', 1000);
  v.support := marketplace.clean_text(p_fields ->> 'support', 'support', 1000);
  v.manufacturing_country := nullif(p_fields ->> 'manufacturing_country', '');
  if v.manufacturing_country !~ '^[A-Z]{2}$' then
    raise exception 'invalid_country_code: choose a country' using errcode = '22023';
  end if;
  v.manufacturing_place := marketplace.clean_line(p_fields ->> 'manufacturing_place', 'manufacturing_place', 120);
  v.sales_notes := marketplace.clean_line(p_fields ->> 'sales_notes', 'sales_notes', 300);
  v.sales_url := marketplace.clean_url(p_fields ->> 'sales_url', 'sales_url');
  select coalesce(pg_catalog.array_agg(distinct x.code order by x.code), '{}'::text[]) into v_regions
    from pg_catalog.unnest(p_regions) as x(code);
  v_revision := marketplace.touch_solution(p_solution_id, p_revision);
  begin
    update marketplace.solutions s
       set price_covers = v.price_covers, customisation = v.customisation, warranty = v.warranty,
           maintenance = v.maintenance, spare_parts = v.spare_parts, support = v.support,
           manufacturing_country = v.manufacturing_country, manufacturing_place = v.manufacturing_place,
           sales_regions = v_regions, sales_notes = v.sales_notes, sales_url = v.sales_url
     where s.id = p_solution_id;
  exception when check_violation then
    raise exception 'invalid_sales_regions: choose from the list, and worldwide only alone' using errcode = '22023';
  end;
  perform marketplace.record_solution_event('solution_updated', v_company, p_solution_id, 'terms');
  return v_revision;
end;
$$;

-- p_parts: {"hardware": {...}, ...}. A part that is left out has no answer.
create or replace function public.update_solution_openness(p_solution_id uuid, p_revision int, p_parts jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'contributor');
  v_revision int;
  v_source   boolean;
  v_date     date;
  r          record;
begin
  if pg_catalog.jsonb_typeof(p_parts) is distinct from 'object' then
    raise exception 'invalid_fields: expected an object' using errcode = '22023';
  end if;
  v_revision := marketplace.touch_solution(p_solution_id, p_revision);
  delete from marketplace.solution_openness o where o.solution_id = p_solution_id;
  for r in select e.key, e.value, e.value ->> 'openness' as openness from pg_catalog.jsonb_each(p_parts) e loop
    v_source := r.openness in ('open', 'partly');
    v_date := case when v_source then marketplace.clean_date(r.value ->> 'last_release_on', 'release_date') end;
    if v_date > current_date then
      raise exception 'invalid_release_date: a release is in the past' using errcode = '22023';
    end if;
    if r.openness = 'open' and (nullif(r.value ->> 'licence', '') is null or nullif(r.value ->> 'repository_url', '') is null) then
      raise exception 'open_incomplete: name the licence and where the source is published' using errcode = '22023';
    end if;
    if r.openness in ('partly', 'not_applicable') and nullif(pg_catalog.btrim(r.value ->> 'detail'), '') is null then
      raise exception 'openness_detail: say which part is open, or why it does not apply' using errcode = '22023';
    end if;
    begin
      insert into marketplace.solution_openness (
        solution_id, part, openness, licence, repository_url, upkeep, last_release, last_release_on, detail)
      values (p_solution_id, r.key, r.openness,
              case when v_source then marketplace.clean_line(r.value ->> 'licence', 'licence', 80) end,
              case when v_source then marketplace.clean_url(r.value ->> 'repository_url', 'repository_url') end,
              case when v_source then nullif(r.value ->> 'upkeep', '') end,
              case when v_source then marketplace.clean_line(r.value ->> 'last_release', 'last_release', 40) end,
              v_date,
              case when r.openness <> 'not_disclosed' then marketplace.clean_text(r.value ->> 'detail', 'detail', 1000) end);
    exception when check_violation or not_null_violation then
      raise exception 'invalid_openness: an answer is not on the list, or something is missing' using errcode = '22023';
    end;
  end loop;
  perform marketplace.record_solution_event('solution_updated', v_company, p_solution_id, 'openness');
  return v_revision;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  marketplace.commercial_document(uuid), marketplace.clean_count(text, text), marketplace.clean_date(text, text),
  public.set_commercial_offer(uuid, bigint, jsonb), public.set_production(uuid, bigint, jsonb),
  public.update_solution_terms(uuid, int, jsonb, text[]), public.update_solution_openness(uuid, int, jsonb)
  from public, anon, authenticated;
grant execute on function
  public.set_commercial_offer(uuid, bigint, jsonb), public.set_production(uuid, bigint, jsonb),
  public.update_solution_terms(uuid, int, jsonb, text[]), public.update_solution_openness(uuid, int, jsonb)
  to authenticated;
