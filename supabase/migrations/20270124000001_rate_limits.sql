-- SEC-11: limits where readers and visitors could add rows without one (product_backlog.md SEC-11).
--
-- Quiz, case, export, complaint and report limits already exist
-- (20261215000001, 20261217000001, 20261218000001, 20261219000001, 20261231000001). They count
-- rows, as these do, so the token buckets of database_design.md §7.14 (ops.rate_limits) are not
-- needed yet.

-- The age screen is open to everyone and stores no identifier, so its limit is for the whole
-- site and high: it stops the table from being filled. The website limits each visitor first.
-- The message must not repeat an input: the date of birth is never logged.
create or replace function public.record_age_screen(
  p_date_of_birth  date,
  p_screen_version text,
  p_terms_version  text,
  p_client_hint    text default null)
returns table (age_screen_id uuid, outcome text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if (select pg_catalog.count(*) from account.age_screen_records a
       where a.screened_at > pg_catalog.now() - interval '1 hour') >= 1000 then
    raise exception 'rate_limited: too many age screens in the last hour' using errcode = '53400';
  end if;
  return query
    select r.age_screen_id, r.outcome::text
      from account.record_age_screen(p_date_of_birth, p_screen_version, p_terms_version, p_client_hint) r;
end;
$$;

-- Consent history is append-only and two public functions add to it (record_consent and
-- set_analytics_opt_out), so the limit is on the table. Sixty changes in an hour is far more than
-- a person makes. Rows written at sign-up do not count.
create or replace function account.limit_consent_changes()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (select pg_catalog.count(*) from account.consent_records c
       where c.user_id = new.user_id and c.source = 'settings'
         and c.recorded_at > pg_catalog.now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited: too many consent changes in the last hour' using errcode = '53400';
  end if;
  return new;
end;
$$;
revoke all on function account.limit_consent_changes() from public, anon, authenticated;

create trigger tg_consent_records__limit
  before insert on account.consent_records
  for each row when (new.source = 'settings')
  execute function account.limit_consent_changes();
