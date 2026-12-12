-- Report an error (database_design.md §7.12 editorial.error_reports, §9.4 public.report_error;
-- IA "Report an error" (user-to-provider); Brief §11.2 #7).
--
-- Anyone may report an error: signed in (the report is linked to the account, and the link is
-- nulled on erasure) or not (no personal data is asked for or kept). Reports go to editors
-- only: nobody else can read them, not even the reporter in this slice. Editors triage them
-- in the Studio. Rate limits: 10 reports per account per day; 60 anonymous reports per hour
-- across the site (a backstop; the web server also limits each visitor). Deviation from the
-- design: target_id may be null for a report about the site rather than a profile, with the
-- page path kept instead.

create table editorial.error_reports (
  id                uuid primary key default gen_random_uuid(),
  reporter_user_id  uuid null references account.users(id) on delete set null,
  target_kind       content.content_kind null,
  target_id         uuid null,
  page_path         text null check (page_path is null or (page_path ~ '^/[A-Za-z0-9/_.#?=&-]*$' and pg_catalog.char_length(page_path) <= 200)),
  body              text not null check (pg_catalog.char_length(pg_catalog.btrim(body)) between 10 and 4000),
  status            text not null default 'new' check (status in ('new', 'triaged', 'actioned', 'declined')),
  handled_by        uuid null references account.users(id) on delete set null,
  handled_note      text null check (handled_note is null or pg_catalog.char_length(handled_note) <= 2000),
  handled_at        timestamptz null,
  created_at        timestamptz not null default now(),
  created_by        uuid null references account.users(id) on delete set null,
  constraint ck_error_reports__target check ((target_kind is null) = (target_id is null))
);
create index ix_error_reports__status on editorial.error_reports (status, created_at desc);
create index ix_error_reports__reporter on editorial.error_reports (reporter_user_id);
create index ix_error_reports__target on editorial.error_reports (target_kind, target_id);
create trigger tg_error_reports__created
  before insert on editorial.error_reports
  for each row execute function util.set_created_columns();
create trigger tg_error_reports__change_event
  after insert or update or delete on editorial.error_reports
  for each row execute function util.record_change_event();

alter table editorial.error_reports enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table editorial.error_reports force row level security;
  end if;
end
$$;
-- Staff read through RLS; every write goes through the definer functions below.
grant select on editorial.error_reports to authenticated;
create policy error_reports_select_staff on editorial.error_reports
  for select to authenticated using ((select util.has_staff_role('editor')));

-- ===========================================================================
-- editorial.report_error — the only way in. Returns nothing a caller could use to probe.
-- ===========================================================================
create or replace function editorial.report_error(p_slug text, p_page_path text, p_body text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_user   uuid;
  v_entity uuid;
  v_body   text := pg_catalog.btrim(coalesce(p_body, ''));
  v_path   text := nullif(pg_catalog.btrim(coalesce(p_page_path, '')), '');
begin
  if pg_catalog.char_length(v_body) < 10 then
    raise exception 'report_too_short: describe the error in at least 10 characters' using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_body) > 4000 then
    raise exception 'report_too_long: use at most 4,000 characters' using errcode = '22023';
  end if;
  if v_path is not null and (v_path !~ '^/[A-Za-z0-9/_.#?=&-]*$' or pg_catalog.char_length(v_path) > 200) then
    v_path := null;  -- an odd path is dropped, not an error
  end if;

  if nullif(pg_catalog.btrim(coalesce(p_slug, '')), '') is not null then
    select e.id into v_entity
      from content.entities e
     where e.slug = pg_catalog.btrim(p_slug)
       and e.published_version_id is not null and e.status <> 'withdrawn' and e.archived_at is null;
    if v_entity is null then
      raise exception 'unknown_profile: choose a published profile, or report something else' using errcode = '22023';
    end if;
  end if;

  if v_uid is not null then
    select u.id into v_user from account.users u where u.id = v_uid;
  end if;

  -- Rate limits
  if v_user is not null then
    if (select count(*) from editorial.error_reports r
         where r.reporter_user_id = v_user and r.created_at > pg_catalog.now() - interval '1 day') >= 10 then
      raise exception 'rate_limited: too many reports today' using errcode = 'P0001';
    end if;
  elsif (select count(*) from editorial.error_reports r
          where r.reporter_user_id is null and r.created_at > pg_catalog.now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited: too many reports just now' using errcode = 'P0001';
  end if;

  insert into editorial.error_reports (reporter_user_id, target_kind, target_id, page_path, body, created_by)
  values (v_user,
          case when v_entity is null then null else 'entity'::content.content_kind end,
          v_entity, v_path, v_body, v_user);
end;
$$;

-- ===========================================================================
-- Studio: the inbox and triage
-- ===========================================================================
create or replace function editorial.studio_error_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
begin
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', r.id, 'status', r.status, 'body', r.body, 'page_path', r.page_path,
             'created_at', r.created_at, 'signed_in', r.reporter_user_id is not null,
             'entity_id', e.id, 'entity_name', e.canonical_name, 'entity_slug', e.slug,
             'handled_note', r.handled_note, 'handled_at', r.handled_at,
             'handled_by_me', r.handled_by = v_actor)
           order by (r.status = 'new') desc, (r.status = 'triaged') desc, r.created_at desc)
      from editorial.error_reports r
      left join content.entities e on r.target_kind = 'entity' and e.id = r.target_id), '[]'::jsonb);
end;
$$;

create or replace function editorial.set_error_report_status(p_id uuid, p_status text, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
  v_note  text := nullif(pg_catalog.btrim(coalesce(p_note, '')), '');
begin
  if p_status not in ('triaged', 'actioned', 'declined') then
    raise exception 'invalid_report_status' using errcode = '22023';
  end if;
  if p_status in ('actioned', 'declined') and v_note is null then
    raise exception 'note_required: say what was done about the report' using errcode = '22023';
  end if;
  update editorial.error_reports r
     set status = p_status, handled_by = v_actor, handled_at = pg_catalog.now(),
         handled_note = coalesce(v_note, r.handled_note)
   where r.id = p_id;
  if not found then
    raise exception 'report_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- ===========================================================================
-- RPC wrappers
-- ===========================================================================
create or replace function public.report_error(p_body text, p_slug text default null, p_page_path text default null)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.report_error(p_slug, p_page_path, p_body);
$$;

create or replace function public.studio_error_reports()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.studio_error_reports();
$$;

create or replace function public.studio_set_error_report_status(p_id uuid, p_status text, p_note text default null)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.set_error_report_status(p_id, p_status, p_note);
$$;

revoke all on function editorial.report_error(text, text, text) from public, anon, authenticated;
revoke all on function editorial.studio_error_reports() from public, anon, authenticated;
revoke all on function editorial.set_error_report_status(uuid, text, text) from public, anon, authenticated;
revoke all on function public.report_error(text, text, text) from public, anon, authenticated;
revoke all on function public.studio_error_reports() from public, anon, authenticated;
revoke all on function public.studio_set_error_report_status(uuid, text, text) from public, anon, authenticated;
grant execute on function public.report_error(text, text, text) to anon, authenticated;
grant execute on function public.studio_error_reports() to authenticated;
grant execute on function public.studio_set_error_report_status(uuid, text, text) to authenticated;
