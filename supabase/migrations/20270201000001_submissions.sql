-- Submitting a solution, checking it, and publishing a locked copy (ADR-021, ADR-022). Reachable only
-- while marketplace_mode is preview or on. In preview, published listings are seen by members of
-- companies and by marketplace staff. Visitors who are not signed in have no access in any mode.
--
-- * An admin or owner of a company submits what they have just read: the database compares its hash.
--   It then stores a copy that nothing can change. The draft stays free to edit.
-- * A moderator who does not belong to the company publishes that copy, or asks for changes and says why.
--   Publishing needs a current check that the company exists. It does not confirm what the listing says.
-- * The company can withdraw a listing at any time; a moderator can remove one, with reasons.
-- * No client role can read or write these tables directly; every access is a function below.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
-- Given when a listing is first published, and never changed after that.
alter table marketplace.solutions
  add column slug text null
    constraint ck_solutions__slug check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 90),
  add constraint uq_solutions__slug unique (slug);
comment on table marketplace.solutions is
  'Working drafts, as companies describe them. RobotID has not checked any of it. Never public: published pages read marketplace.solution_versions.';

create table marketplace.solution_versions (
  id            uuid primary key default gen_random_uuid(),
  solution_id   uuid not null references marketplace.solutions(id) on delete cascade,
  version_no    int not null check (version_no >= 1),
  -- The locked copy: solution_document() and company_document() as they were when it was submitted.
  solution      jsonb not null,
  company       jsonb not null,
  content_hash  text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  image_paths   text[] not null,
  state         text not null default 'submitted' check (state in (
                  'submitted', 'changes_requested', 'published', 'superseded', 'withdrawn', 'removed')),
  -- The wording that the person who submitted it confirmed.
  statement     text not null check (statement ~ '^[a-z0-9-]{1,30}$'),
  submitted_by  uuid null references account.users(id) on delete set null,
  submitted_at  timestamptz not null default now(),
  decided_by    uuid null references account.users(id) on delete set null,
  decided_at    timestamptz null,
  ended_by      uuid null references account.users(id) on delete set null,
  ended_at      timestamptz null,
  -- Why changes were requested, or why the listing was removed. The company reads both.
  reasons       text[] not null default '{}' check (reasons <@ array[
                  'unclear', 'missing_information', 'misleading', 'unsupported', 'wrong_category',
                  'image', 'rights', 'company_not_found', 'not_a_solution', 'unlawful', 'other']),
  note          text null check (char_length(note) between 10 and 1000),
  constraint uq_solution_versions__no unique (solution_id, version_no),
  constraint ck_solution_versions__decided check ((state = 'submitted') = (decided_at is null)),
  constraint ck_solution_versions__ended check ((state in ('superseded', 'withdrawn', 'removed')) = (ended_at is not null)),
  constraint ck_solution_versions__reasons check (
    (state in ('changes_requested', 'removed')) = (cardinality(reasons) > 0 and note is not null))
);
comment on table marketplace.solution_versions is
  'Locked copies of listings: submitted, published and earlier ones. What they say is the company''s own statement.';
create unique index uq_solution_versions__submitted on marketplace.solution_versions (solution_id) where state = 'submitted';
create unique index uq_solution_versions__published on marketplace.solution_versions (solution_id) where state = 'published';
create index ix_solution_versions__images on marketplace.solution_versions using gin (image_paths);
create index ix_solution_versions__submitted_by on marketplace.solution_versions (submitted_by);
create index ix_solution_versions__decided_by on marketplace.solution_versions (decided_by);
create index ix_solution_versions__ended_by on marketplace.solution_versions (ended_by);

-- A moderator found the company in a register. It counts only while what was looked up is unchanged.
create table marketplace.company_checks (
  company_id     uuid primary key references marketplace.companies(id) on delete cascade,
  identity_hash  text not null check (identity_hash ~ '^[0-9a-f]{64}$'),
  register       text not null check (char_length(register) between 2 and 120),
  checked_by     uuid null references account.users(id) on delete set null,
  checked_at     timestamptz not null default now()
);
comment on table marketplace.company_checks is
  'That a company was found in a register, and when. Not a statement about its solutions.';
create index ix_company_checks__checked_by on marketplace.company_checks (checked_by);

-- Default deny: no policy and no grant. Only the functions below reach these tables.
alter table marketplace.solution_versions enable row level security;
alter table marketplace.company_checks enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.solution_versions force row level security;
    alter table marketplace.company_checks force row level security;
  end if;
end
$$;
revoke all on table marketplace.solution_versions, marketplace.company_checks from public, anon, authenticated;

-- What was submitted cannot change, for anyone, and a decision cannot be taken back.
create or replace function marketplace.guard_solution_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.id, new.solution_id, new.version_no, new.solution, new.company, new.content_hash, new.image_paths,
      new.statement, new.submitted_at)
     is distinct from
     (old.id, old.solution_id, old.version_no, old.solution, old.company, old.content_hash, old.image_paths,
      old.statement, old.submitted_at) then
    raise exception 'locked_copy: a submitted version cannot be changed' using errcode = 'P0001';
  end if;
  if new.state <> old.state
     and not (old.state = 'submitted' and new.state in ('published', 'changes_requested'))
     and not (old.state = 'published' and new.state in ('superseded', 'withdrawn', 'removed')) then
    raise exception 'locked_copy: % cannot become %', old.state, new.state using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tg_solution_versions__locked
  before update on marketplace.solution_versions
  for each row execute function marketplace.guard_solution_version();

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
  'company_checked', 'company_check_removed'));

-- What our staff do about a company. It learns that this happened, not who did it.
create or replace function marketplace.is_staff_event(p_event text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_event in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed');
$$;
-- The rows hold the account ID, so the rule leaves them out. The list is written out because a rule
-- runs with the rights of the reader, who cannot call functions of this schema.
drop policy audit_events_select_company_admins on marketplace.audit_events;
create policy audit_events_select_company_admins on marketplace.audit_events
  for select to authenticated using (
    company_id is not null
    and event not in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed')
    and util.has_company_role(company_id, 'admin'));

-- As in 20270130000001_companies.sql, except for who is named in the history.
create or replace function public.company_workspace(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_role  marketplace.company_role;
  v_admin boolean;
begin
  perform marketplace.assert_company_role(p_company_id, 'contributor', false);
  select m.role into v_role
    from marketplace.company_members m where m.company_id = p_company_id and m.user_id = v_uid;
  v_admin := v_role >= 'admin';
  return pg_catalog.jsonb_build_object(
    'company', (
      select pg_catalog.jsonb_build_object(
               'id', c.id, 'name', c.name, 'legal_name', c.legal_name,
               'registration_number', c.registration_number, 'summary', c.summary,
               'description', c.description, 'website_url', c.website_url,
               'contact_email', c.contact_email, 'country_code', c.country_code, 'town', c.town,
               'revision', c.revision, 'updated_at', c.updated_at)
        from marketplace.companies c where c.id = p_company_id),
    'role', v_role,
    'members', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'user_id', m.user_id, 'email', u.email, 'role', m.role, 'since', m.created_at,
               'me', m.user_id = v_uid)
             order by m.role desc, pg_catalog.lower(u.email), m.user_id)
        from marketplace.company_members m
        join auth.users u on u.id = m.user_id
       where m.company_id = p_company_id), '[]'::jsonb),
    'invites', case when v_admin then coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'id', i.id, 'email', i.email, 'role', i.role, 'expires_at', i.expires_at,
               'expired', i.expires_at <= pg_catalog.now())
             order by i.created_at desc, i.id)
        from marketplace.company_invites i where i.company_id = p_company_id), '[]'::jsonb) end,
    -- People who have left are not named any more.
    'history', case when v_admin then coalesce((
      select pg_catalog.jsonb_agg(h.item order by h.id desc)
        from (select e.id, pg_catalog.jsonb_build_object(
                       'id', e.id, 'at', e.occurred_at, 'event', e.event,
                       'from', e.from_code, 'to', e.to_code,
                       -- Our staff are not named, also when one of them joins the company later.
                       'actor', case when not marketplace.is_staff_event(e.event) then (
                                  select u.email from marketplace.company_members m
                                    join auth.users u on u.id = m.user_id
                                   where m.company_id = p_company_id and m.user_id = e.actor_id) end,
                       'subject', (select u.email from marketplace.company_members m
                                     join auth.users u on u.id = m.user_id
                                    where m.company_id = p_company_id and m.user_id = e.subject_user_id)) as item
                from marketplace.audit_events e
               where e.company_id = p_company_id
               order by e.id desc
               limit 50) h), '[]'::jsonb) end);
end;
$$;

-- ---------------------------------------------------------------------------
-- What is copied, and what is still missing
-- ---------------------------------------------------------------------------
-- What a listing shows of the company: format 1. Not the legal name, number or contact address.
create or replace function marketplace.company_document(p_company_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'format', 1, 'name', c.name, 'summary', c.summary, 'description', c.description,
    'website_url', c.website_url, 'country_code', c.country_code, 'town', c.town)
    from marketplace.companies c where c.id = p_company_id;
$$;

-- A reviewer has to be able to find the company.
create or replace function marketplace.company_gaps(p_company_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.array_agg(g.code order by g.n), '{}'::text[])
    from marketplace.companies c
   cross join lateral (values
      (1, 'company_summary', c.summary is null),
      (2, 'company_legal_name', c.legal_name is null)) as g(n, code, missing)
   where c.id = p_company_id and g.missing;
$$;

create or replace function marketplace.hash_of(p_value jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_value::text, 'UTF8')), 'hex');
$$;

create or replace function marketplace.content_hash(p_solution jsonb, p_company jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select marketplace.hash_of(pg_catalog.jsonb_build_object('solution', p_solution, 'company', p_company));
$$;

-- What a check of the company was about. When one of these changes, the check no longer counts.
create or replace function marketplace.company_identity_hash(p_company_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select marketplace.hash_of(pg_catalog.jsonb_build_array(c.name, c.legal_name, c.registration_number, c.country_code))
    from marketplace.companies c where c.id = p_company_id;
$$;

create or replace function marketplace.current_company_check(p_company_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('register', k.register, 'at', k.checked_at)
    from marketplace.company_checks k
   where k.company_id = p_company_id and k.identity_hash = marketplace.company_identity_hash(p_company_id);
$$;

create or replace function marketplace.slug_of(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(pg_catalog.btrim(pg_catalog.left(pg_catalog.btrim(
    pg_catalog.regexp_replace(pg_catalog.lower(p_text), '[^a-z0-9]+', '-', 'g'), '-'), 80), '-'), ''), 'solution');
$$;

-- ---------------------------------------------------------------------------
-- Files of a version that is waiting or published are in use, even when the draft has dropped them
-- ---------------------------------------------------------------------------
create or replace function util.company_media_in_use(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from marketplace.solution_media m where m.storage_path = p_path)
      or exists (select 1 from marketplace.solution_versions v
                  where v.image_paths @> array[p_path] and v.state in ('submitted', 'published'));
$$;

-- Of these files, the ones that nothing uses any more.
create or replace function marketplace.unused_files(p_paths text[])
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.array_agg(distinct x.path), '{}'::text[])
    from pg_catalog.unnest(p_paths) as x(path) where not util.company_media_in_use(x.path);
$$;

-- As in 20270131000001_solutions.sql, except that a published listing has to be withdrawn first, and
-- that files of its versions are handed back as well.
create or replace function public.delete_solution(p_solution_id uuid, p_name text)
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.lock_solution(p_solution_id, 'admin');
  v_paths   text[];
begin
  if not exists (select 1 from marketplace.solutions s
                  where s.id = p_solution_id and s.name = pg_catalog.btrim(coalesce(p_name, ''))) then
    raise exception 'name_mismatch: type the name exactly' using errcode = '22023';
  end if;
  if exists (select 1 from marketplace.solution_versions v
              where v.solution_id = p_solution_id and v.state = 'published') then
    raise exception 'still_published: withdraw the listing first' using errcode = 'P0001';
  end if;
  select coalesce(pg_catalog.array_agg(x.path), '{}'::text[]) into v_paths
    from (select m.storage_path as path from marketplace.solution_media m where m.solution_id = p_solution_id
          union
          select i.path from marketplace.solution_versions v
           cross join lateral pg_catalog.unnest(v.image_paths) as i(path)
           where v.solution_id = p_solution_id) x;
  delete from marketplace.solutions s where s.id = p_solution_id;
  perform marketplace.record_solution_event('solution_deleted', v_company, p_solution_id);
  return marketplace.unused_files(v_paths);
end;
$$;

-- ---------------------------------------------------------------------------
-- The company's side
-- ---------------------------------------------------------------------------
-- What the company may know about the versions of one solution. Who checked it is not among it.
create or replace function marketplace.solution_listing(p_solution_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'content_hash', h.hash,
    'company', marketplace.company_document(s.company_id),
    'company_gaps', pg_catalog.to_jsonb(marketplace.company_gaps(s.company_id)),
    'submitted', (
      select pg_catalog.jsonb_build_object('id', v.id, 'version', v.version_no, 'at', v.submitted_at,
                                           'changed', v.content_hash <> h.hash)
        from marketplace.solution_versions v where v.solution_id = s.id and v.state = 'submitted'),
    'published', (
      select pg_catalog.jsonb_build_object('version', v.version_no, 'at', v.decided_at, 'slug', s.slug,
                                           'changed', v.content_hash <> h.hash)
        from marketplace.solution_versions v where v.solution_id = s.id and v.state = 'published'),
    -- The last answer that asked for something, until a later version is accepted.
    'answer', (
      select pg_catalog.jsonb_build_object('state', v.state, 'version', v.version_no,
               'at', coalesce(v.ended_at, v.decided_at), 'reasons', pg_catalog.to_jsonb(v.reasons), 'note', v.note)
        from marketplace.solution_versions v
       where v.solution_id = s.id and v.state in ('changes_requested', 'removed')
         and v.version_no > coalesce((
           select max(o.version_no) from marketplace.solution_versions o
            where o.solution_id = s.id and o.state in ('published', 'superseded', 'withdrawn')), 0)
       order by coalesce(v.ended_at, v.decided_at) desc, v.version_no desc limit 1))
    from marketplace.solutions s
   cross join lateral (select marketplace.content_hash(
     marketplace.solution_document(s.id), marketplace.company_document(s.company_id)) as hash) h
   where s.id = p_solution_id;
$$;

create or replace function public.company_solutions(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_company_role(p_company_id, 'contributor', false);
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', s.id, 'name', s.name, 'stage', s.stage, 'updated_at', s.updated_at,
             'gaps', pg_catalog.cardinality(marketplace.solution_gaps(s.id)),
             'submitted', x.listing -> 'submitted' <> 'null'::jsonb,
             'published', x.listing -> 'published' <> 'null'::jsonb,
             'answer', x.listing -> 'answer' <> 'null'::jsonb)
           order by pg_catalog.lower(s.name), s.id)
      from marketplace.solutions s
     cross join lateral (select marketplace.solution_listing(s.id) as listing) x
     where s.company_id = p_company_id), '[]'::jsonb);
end;
$$;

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
    'options', (
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'code', t.code, 'kind', t.kind, 'name', t.name, 'hint', t.hint, 'unit', t.unit)
             order by t.kind, t.sort_order)
        from marketplace.taxonomy_terms t));
end;
$$;

-- p_content_hash: of what the person had on the screen. p_confirmed: that it is true, that they may
-- publish it, and that it will be checked.
create or replace function public.submit_solution(p_solution_id uuid, p_content_hash text, p_confirmed boolean)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company  uuid := marketplace.lock_solution(p_solution_id, 'admin');
  v_solution jsonb := marketplace.solution_document(p_solution_id);
  v_about    jsonb := marketplace.company_document(v_company);
  v_hash     text := marketplace.content_hash(v_solution, v_about);
  v_id       uuid;
begin
  if p_confirmed is distinct from true then
    raise exception 'confirmation_required: confirm the statement first' using errcode = '22023';
  end if;
  if exists (select 1 from marketplace.solution_versions v
              where v.solution_id = p_solution_id and v.state = 'submitted') then
    raise exception 'already_submitted: a version is waiting to be checked' using errcode = 'P0001';
  end if;
  if p_content_hash is distinct from v_hash then
    raise exception 'changed_since: this has changed since you opened it' using errcode = 'P0001';
  end if;
  if pg_catalog.cardinality(marketplace.solution_gaps(p_solution_id)) > 0
     or pg_catalog.cardinality(marketplace.company_gaps(v_company)) > 0 then
    raise exception 'incomplete: something required is missing' using errcode = 'P0001';
  end if;
  if exists (select 1 from marketplace.solution_versions v
              where v.solution_id = p_solution_id and v.state = 'published' and v.content_hash = v_hash) then
    raise exception 'nothing_changed: this is what is published already' using errcode = 'P0001';
  end if;
  insert into marketplace.solution_versions
    (solution_id, version_no, solution, company, content_hash, image_paths, statement, submitted_by)
  values (
    p_solution_id,
    1 + coalesce((select max(v.version_no) from marketplace.solution_versions v where v.solution_id = p_solution_id), 0),
    v_solution, v_about, v_hash,
    array(select i ->> 'path' from pg_catalog.jsonb_array_elements(v_solution -> 'images') as i),
    'submission-1', auth.uid())
  returning id into v_id;
  perform marketplace.record_solution_event('solution_submitted', v_company, p_solution_id);
  return v_id;
end;
$$;

-- Nobody has decided about it, so nothing of it is kept. Returns the files that nothing uses any more.
create or replace function public.cancel_submission(p_version_id uuid)
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_solution uuid;
  v_company  uuid;
  v_paths    text[];
begin
  select v.solution_id into v_solution from marketplace.solution_versions v where v.id = p_version_id;
  v_company := marketplace.lock_solution(v_solution, 'admin');
  delete from marketplace.solution_versions v where v.id = p_version_id and v.state = 'submitted'
  returning v.image_paths into v_paths;
  if not found then
    raise exception 'submission_not_found: it is no longer waiting' using errcode = 'P0002';
  end if;
  perform marketplace.record_solution_event('submission_cancelled', v_company, v_solution);
  return marketplace.unused_files(v_paths);
end;
$$;

-- Takes effect at once. The address keeps saying that the listing was withdrawn. A version that is
-- waiting is taken back as well, so that the listing cannot return without the company.
create or replace function public.withdraw_solution(p_solution_id uuid)
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_company uuid := marketplace.lock_solution(p_solution_id, 'admin');
  v_paths   text[];
  v_waiting text[];
begin
  update marketplace.solution_versions v
     set state = 'withdrawn', ended_by = auth.uid(), ended_at = pg_catalog.now()
   where v.solution_id = p_solution_id and v.state = 'published'
  returning v.image_paths into v_paths;
  if not found then
    raise exception 'not_published: there is no listing to withdraw' using errcode = 'P0002';
  end if;
  perform marketplace.record_solution_event('solution_withdrawn', v_company, p_solution_id);
  delete from marketplace.solution_versions v where v.solution_id = p_solution_id and v.state = 'submitted'
  returning v.image_paths into v_waiting;
  if found then
    perform marketplace.record_solution_event('submission_cancelled', v_company, p_solution_id);
  end if;
  return marketplace.unused_files(v_paths || coalesce(v_waiting, '{}'::text[]));
end;
$$;

-- ---------------------------------------------------------------------------
-- The staff side: the marketplace_moderation capability at aal2, never for one's own company
-- ---------------------------------------------------------------------------
create or replace function marketplace.assert_moderator(p_company_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not (util.is_active_learner() and util.can_review_company(p_company_id, 'marketplace_moderation')) then
    raise exception 'not_authorised: you cannot moderate this' using errcode = '42501';
  end if;
end;
$$;

-- Locks in the same order as everything else, then checks again.
create or replace function marketplace.lock_for_moderation(p_company_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_moderator(p_company_id);
  perform marketplace.lock_rows(p_company_id, null);
  perform marketplace.assert_moderator(p_company_id);
end;
$$;

create or replace function marketplace.clean_note(p_note text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_note text := marketplace.clean_text(p_note, 'note', 1000);
begin
  if v_note is null or pg_catalog.char_length(v_note) < 10 then
    raise exception 'note_required: tell the company what is wrong, in 10 to 1,000 characters' using errcode = '22023';
  end if;
  return v_note;
end;
$$;

create or replace function marketplace.clean_reasons(p_reasons text[])
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text[] := array(select distinct x.code from pg_catalog.unnest(p_reasons) as x(code) where x.code is not null order by 1);
begin
  if pg_catalog.cardinality(v) = 0 or not v <@ array[
       'unclear', 'missing_information', 'misleading', 'unsupported', 'wrong_category',
       'image', 'rights', 'company_not_found', 'not_a_solution', 'unlawful', 'other'] then
    raise exception 'reasons_required: choose at least one reason from the list' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- What is waiting, the oldest first, and what is published. Companies of the caller are left out, and
-- what they submitted themselves before they left one.
create or replace function public.studio_listings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_moderator(null);
  return (
    with open_versions as (
      select v.id, v.state, v.version_no, v.submitted_at, v.decided_at, v.solution ->> 'name' as name,
             v.company ->> 'name' as company, s.slug,
             marketplace.current_company_check(s.company_id) is not null as company_checked
        from marketplace.solution_versions v
        join marketplace.solutions s on s.id = v.solution_id
        join marketplace.companies c on c.id = s.company_id and c.status = 'active'
       where v.state in ('submitted', 'published')
         and (v.state = 'published' or v.submitted_by is distinct from auth.uid())
         and util.can_review_company(s.company_id, 'marketplace_moderation'))
    select pg_catalog.jsonb_build_object(
      'waiting', coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', o.id, 'name', o.name, 'company', o.company, 'version', o.version_no, 'at', o.submitted_at,
        'company_checked', o.company_checked) order by o.submitted_at, o.id) filter (where o.state = 'submitted'), '[]'::jsonb),
      'published', coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', o.id, 'name', o.name, 'company', o.company, 'version', o.version_no, 'at', o.decided_at,
        'slug', o.slug) order by pg_catalog.lower(o.name), o.id) filter (where o.state = 'published'), '[]'::jsonb))
      from open_versions o);
end;
$$;

-- One copy that is waiting or published. Drafts and earlier versions are not staff's to read.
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
   where x.id = p_version_id and x.state in ('submitted', 'published');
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
    -- Names of the parts that differ from the published version, or null when there is none.
    'changed', case when v_previous is not null then coalesce((
      select pg_catalog.jsonb_agg(n.key order by n.key)
        from pg_catalog.jsonb_each(v.solution || pg_catalog.jsonb_build_object('company', v.company)) n
       where n.value is distinct from v_previous -> n.key), '[]'::jsonb) end,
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
    'topics', marketplace.capability_topics());
end;
$$;

create or replace function marketplace.capability_topics()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('code', t.code, 'kind', t.kind, 'name', t.name) order by t.sort_order)
    from marketplace.taxonomy_terms t where t.kind = 'capability';
$$;

-- p_register: where the company was found. Empty takes an earlier check back. p_revision is the one
-- the page was loaded with, so that nobody confirms details they have not seen.
create or replace function public.studio_check_company(p_company_id uuid, p_revision int, p_register text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_register text := marketplace.clean_line(p_register, 'register', 120);
begin
  perform marketplace.lock_for_moderation(p_company_id);
  if v_register is null then
    delete from marketplace.company_checks k where k.company_id = p_company_id;
    if found then
      perform marketplace.record_event('company_check_removed', p_company_id, null, null, null);
    end if;
    return false;
  end if;
  if pg_catalog.char_length(v_register) < 2 then
    raise exception 'invalid_register: name the register' using errcode = '22023';
  end if;
  if not exists (select 1 from marketplace.companies c where c.id = p_company_id and c.revision = p_revision) then
    raise exception 'changed_since: the company has changed this since you opened it' using errcode = 'P0001';
  end if;
  if exists (select 1 from marketplace.companies c where c.id = p_company_id and c.legal_name is null) then
    raise exception 'incomplete: the company has not given its legal name' using errcode = 'P0001';
  end if;
  insert into marketplace.company_checks (company_id, identity_hash, register, checked_by)
  values (p_company_id, marketplace.company_identity_hash(p_company_id), v_register, auth.uid())
  on conflict (company_id) do update
    set identity_hash = excluded.identity_hash, register = excluded.register,
        checked_by = excluded.checked_by, checked_at = excluded.checked_at;
  perform marketplace.record_event('company_checked', p_company_id, null, null, null);
  return true;
end;
$$;

-- p_content_hash: of the copy the moderator read. Returns the address when it is published, else null.
create or replace function public.studio_decide_listing(
  p_version_id uuid, p_content_hash text, p_publish boolean, p_reasons text[], p_note text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v         marketplace.solution_versions%rowtype;
  v_company uuid;
  v_base    text;
  v_slug    text;
  v_n       int := 1;
begin
  select marketplace.solution_company(x.solution_id) into v_company
    from marketplace.solution_versions x where x.id = p_version_id;
  perform marketplace.lock_for_moderation(v_company);
  select x.* into v from marketplace.solution_versions x
   where x.id = p_version_id and x.state = 'submitted' for update;
  if not found or not exists (select 1 from marketplace.companies c where c.id = v_company and c.status = 'active') then
    raise exception 'submission_not_found: it is no longer waiting' using errcode = 'P0002';
  end if;
  if v.submitted_by = auth.uid() then
    raise exception 'not_authorised: you submitted this yourself' using errcode = '42501';
  end if;
  if p_publish is null then
    raise exception 'invalid_decision: publish it or ask for changes' using errcode = '22023';
  end if;
  if p_content_hash is distinct from v.content_hash then
    raise exception 'changed_since: this is not the version you read' using errcode = 'P0001';
  end if;

  if not p_publish then
    update marketplace.solution_versions x
       set state = 'changes_requested', decided_by = auth.uid(), decided_at = pg_catalog.now(),
           reasons = marketplace.clean_reasons(p_reasons), note = marketplace.clean_note(p_note)
     where x.id = v.id;
    perform marketplace.record_solution_event('changes_requested', v_company, v.solution_id);
    return null;
  end if;

  if marketplace.current_company_check(v_company) is null then
    raise exception 'company_not_checked: check the company first' using errcode = 'P0001';
  end if;
  -- The check is about the present name, so the copy has to carry that name.
  if exists (select 1 from marketplace.companies c
              where c.id = v_company and (c.name, c.country_code)
                    is distinct from (v.company ->> 'name', v.company ->> 'country_code')) then
    raise exception 'company_changed: the company has changed its name or country since' using errcode = 'P0001';
  end if;
  select s.slug into v_slug from marketplace.solutions s where s.id = v.solution_id;
  if v_slug is null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.slug'));
    v_base := marketplace.slug_of((v.company ->> 'name') || ' ' || (v.solution ->> 'name'));
    v_slug := v_base;
    while exists (select 1 from marketplace.solutions s where s.slug = v_slug) loop
      v_n := v_n + 1;
      v_slug := v_base || '-' || v_n;
    end loop;
    update marketplace.solutions s set slug = v_slug where s.id = v.solution_id;
  end if;
  update marketplace.solution_versions x
     set state = 'superseded', ended_by = auth.uid(), ended_at = pg_catalog.now()
   where x.solution_id = v.solution_id and x.state = 'published';
  update marketplace.solution_versions x
     set state = 'published', decided_by = auth.uid(), decided_at = pg_catalog.now()
   where x.id = v.id;
  perform marketplace.record_solution_event('solution_published', v_company, v.solution_id);
  return v_slug;
end;
$$;

create or replace function public.studio_remove_listing(p_version_id uuid, p_reasons text[], p_note text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_solution uuid;
  v_company  uuid;
begin
  select x.solution_id, marketplace.solution_company(x.solution_id) into v_solution, v_company
    from marketplace.solution_versions x where x.id = p_version_id;
  perform marketplace.lock_for_moderation(v_company);
  update marketplace.solution_versions x
     set state = 'removed', ended_by = auth.uid(), ended_at = pg_catalog.now(),
         reasons = marketplace.clean_reasons(p_reasons), note = marketplace.clean_note(p_note)
   where x.id = p_version_id and x.state = 'published';
  if not found then
    raise exception 'submission_not_found: it is no longer published' using errcode = 'P0002';
  end if;
  perform marketplace.record_solution_event('solution_removed', v_company, v_solution);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reading published listings. Only the locked copy; never a draft.
-- ---------------------------------------------------------------------------
create or replace function marketplace.can_browse()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select util.is_active_learner()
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
         end;
$$;

create or replace function marketplace.assert_can_browse()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not marketplace.can_browse() then
    raise exception 'not_authorised: the marketplace is not open to you' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.marketplace_listings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform marketplace.assert_can_browse();
  return coalesce((
    select pg_catalog.jsonb_agg(l.item order by l.name, l.slug)
      from (select pg_catalog.lower(v.solution ->> 'name') as name, s.slug,
                   pg_catalog.jsonb_build_object(
                     'slug', s.slug, 'name', v.solution -> 'name', 'summary', v.solution -> 'summary',
                     'stage', v.solution -> 'stage', 'company', v.company -> 'name',
                     'country_code', v.company -> 'country_code', 'published_at', v.decided_at) as item
              from marketplace.solution_versions v
              join marketplace.solutions s on s.id = v.solution_id
              join marketplace.companies c on c.id = s.company_id and c.status = 'active'
             where v.state = 'published'
             order by 1, 2
             limit 500) l), '[]'::jsonb);
end;
$$;

-- Null when nothing was ever published at this address. A listing that is gone says so, not why.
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
           'topics', marketplace.capability_topics()) into v_out
    from marketplace.solution_versions v
    join marketplace.companies c on c.id = v_company and c.status = 'active'
   where v.solution_id = v_solution and v.state = 'published';
  return coalesce(v_out, pg_catalog.jsonb_build_object('state', 'withdrawn'));
end;
$$;

-- ---------------------------------------------------------------------------
-- The store: moderators see the images of a version that is waiting, and whoever may browse sees
-- those of a published one. Both only while that is so.
-- ---------------------------------------------------------------------------
create or replace function util.can_view_listed_media(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select marketplace.mode() <> 'off' and exists (
    select 1
      from marketplace.solution_versions v
      join marketplace.solutions s on s.id = v.solution_id
      join marketplace.companies c on c.id = s.company_id
     where v.image_paths @> array[p_path] and c.status = 'active'
       and ((v.state = 'published' and marketplace.can_browse())
         or (v.state = 'submitted' and util.can_review_company(s.company_id, 'marketplace_moderation'))));
$$;

do $$
begin
  if pg_catalog.to_regclass('storage.buckets') is not null then
    execute 'drop policy if exists marketplace_media_read_listed on storage.objects';
    execute $p$create policy marketplace_media_read_listed on storage.objects for select to authenticated
      using (bucket_id = 'marketplace-media' and util.can_view_listed_media(name))$p$;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  marketplace.guard_solution_version(), marketplace.is_staff_event(text), marketplace.company_document(uuid), marketplace.company_gaps(uuid),
  marketplace.hash_of(jsonb), marketplace.content_hash(jsonb, jsonb), marketplace.company_identity_hash(uuid),
  marketplace.current_company_check(uuid), marketplace.slug_of(text), marketplace.unused_files(text[]),
  marketplace.solution_listing(uuid), marketplace.assert_moderator(uuid), marketplace.lock_for_moderation(uuid),
  marketplace.clean_note(text), marketplace.clean_reasons(text[]), marketplace.capability_topics(),
  marketplace.can_browse(), marketplace.assert_can_browse(), util.can_view_listed_media(text),
  public.submit_solution(uuid, text, boolean), public.cancel_submission(uuid), public.withdraw_solution(uuid),
  public.studio_listings(), public.studio_listing(uuid), public.studio_check_company(uuid, int, text),
  public.studio_decide_listing(uuid, text, boolean, text[], text),
  public.studio_remove_listing(uuid, text[], text),
  public.marketplace_listings(), public.marketplace_listing(text)
  from public, anon, authenticated;
-- Called by the store's row-level security as the signed-in user.
grant execute on function util.can_view_listed_media(text) to authenticated;
grant execute on function
  public.submit_solution(uuid, text, boolean), public.cancel_submission(uuid), public.withdraw_solution(uuid),
  public.studio_listings(), public.studio_listing(uuid), public.studio_check_company(uuid, int, text),
  public.studio_decide_listing(uuid, text, boolean, text[], text),
  public.studio_remove_listing(uuid, text[], text),
  public.marketplace_listings(), public.marketplace_listing(text)
  to authenticated;
