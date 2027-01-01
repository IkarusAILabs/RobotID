-- Safeguards that the marketplace needs before anyone outside the team uses it (ADR-023).
--
-- * Opening the preview needs a recorded decision. "team": only our own staff can be invited.
--   "pilot": people outside the team can be, and every assessment in ADR-018 has to be confirmed first.
--   The database records what an admin confirmed. It cannot know whether the documents are any good.
-- * An admin can suspend one company. Its members and its listings are closed at once; nothing is deleted.
-- * Readers report a listing, and members something in their own company. Moderators answer.
-- * Erasing an account also clears its address where a company used it as the contact address.
--
-- As elsewhere in this schema: no client role reaches a table, every access is a function below.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table marketplace.preview_decisions (
  id          bigint generated always as identity primary key,
  decided_at  timestamptz not null default now(),
  decided_by  uuid null references account.users(id) on delete set null,
  scope       text not null check (scope in ('team', 'pilot')),
  confirmed   text[] not null default '{}' check (confirmed <@ array[
                'scope_record', 'legal_review', 'illegal_content', 'children_access', 'children_risk',
                'other_rules', 'impact', 'age_assurance', 'notices']),
  -- Who decided, when, and where the documents are kept. Not their content.
  reference   text null check (char_length(reference) between 10 and 500),
  constraint ck_preview_decisions__pilot check (
    scope = 'team' or (cardinality(confirmed) = 9 and reference is not null))
);
comment on table marketplace.preview_decisions is
  'Who opened the preview, for whom, and which assessments they confirmed. Not proof that an assessment is right.';
create index ix_preview_decisions__decided_by on marketplace.preview_decisions (decided_by);

create table marketplace.company_suspensions (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references marketplace.companies(id) on delete cascade,
  -- The members read it.
  note          text not null check (char_length(note) between 10 and 1000),
  suspended_by  uuid null references account.users(id) on delete set null,
  suspended_at  timestamptz not null default now(),
  lifted_by     uuid null references account.users(id) on delete set null,
  lifted_at     timestamptz null
);
comment on table marketplace.company_suspensions is 'When an admin suspended a company, why, and when it was lifted.';
create unique index uq_company_suspensions__open on marketplace.company_suspensions (company_id) where lifted_at is null;
create index ix_company_suspensions__company on marketplace.company_suspensions (company_id);
create index ix_company_suspensions__suspended_by on marketplace.company_suspensions (suspended_by);
create index ix_company_suspensions__lifted_by on marketplace.company_suspensions (lifted_by);

-- The names are kept because a company can delete what was reported.
create table marketplace.content_reports (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  reporter_id    uuid null references account.users(id) on delete set null,
  company_id     uuid null references marketplace.companies(id) on delete set null,
  solution_id    uuid null references marketplace.solutions(id) on delete set null,
  version_id     uuid null references marketplace.solution_versions(id) on delete set null,
  company_name   text not null,
  -- Null: the report is about something inside the company's workspace.
  solution_name  text null,
  reason         text not null check (reason in (
                   'unlawful', 'harmful', 'misleading', 'rights', 'personal_data', 'other')),
  details        text not null check (char_length(details) between 10 and 2000),
  status         text not null default 'open' check (status in ('open', 'acted', 'no_action')),
  -- The person who reported reads it.
  answer         text null check (char_length(answer) between 10 and 1000),
  decided_by     uuid null references account.users(id) on delete set null,
  decided_at     timestamptz null,
  constraint ck_content_reports__decided check (
    (status = 'open') = (decided_at is null) and (status = 'open') = (answer is null))
);
comment on table marketplace.content_reports is
  'Reports of listings and of content inside a company. The company is not told that there was one.';
create index ix_content_reports__open on marketplace.content_reports (created_at) where status = 'open';
create index ix_content_reports__reporter on marketplace.content_reports (reporter_id, created_at desc);
create index ix_content_reports__company on marketplace.content_reports (company_id);
create index ix_content_reports__solution on marketplace.content_reports (solution_id);
create index ix_content_reports__version on marketplace.content_reports (version_id);
create index ix_content_reports__decided_by on marketplace.content_reports (decided_by);

alter table marketplace.preview_decisions enable row level security;
alter table marketplace.company_suspensions enable row level security;
alter table marketplace.content_reports enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.preview_decisions force row level security;
    alter table marketplace.company_suspensions force row level security;
    alter table marketplace.content_reports force row level security;
  end if;
end
$$;
revoke all on table marketplace.preview_decisions, marketplace.company_suspensions, marketplace.content_reports
  from public, anon, authenticated;

-- Every check of company rights, of listings and of files asks for 'active', so this one word closes all.
alter table marketplace.companies drop constraint companies_status_check;
alter table marketplace.companies add constraint companies_status_check
  check (status in ('active', 'no_owner', 'suspended'));

-- As in 20270201000001_submissions.sql, with two more events.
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
  'company_suspended', 'company_restored'));

create or replace function marketplace.is_staff_event(p_event text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_event in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                     'company_suspended', 'company_restored');
$$;
drop policy audit_events_select_company_admins on marketplace.audit_events;
create policy audit_events_select_company_admins on marketplace.audit_events
  for select to authenticated using (
    company_id is not null
    and event not in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                      'company_suspended', 'company_restored')
    and util.has_company_role(company_id, 'admin'));

-- ---------------------------------------------------------------------------
-- Opening the preview
-- ---------------------------------------------------------------------------
-- Who the preview was last opened for. Without a decision, the narrower answer.
create or replace function marketplace.preview_scope()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select d.scope from marketplace.preview_decisions d order by d.id desc limit 1), 'team');
$$;

create or replace function marketplace.is_staff(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from editorial.staff_roles r where r.user_id = p_user_id and r.revoked_at is null);
$$;

create or replace function marketplace.is_staff_address(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u
                  where pg_catalog.lower(pg_catalog.btrim(u.email)) = p_email and marketplace.is_staff(u.id));
$$;

-- Members of companies, or people with an open invitation, who are not our staff.
create or replace function marketplace.has_outsiders()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from marketplace.company_members m where not marketplace.is_staff(m.user_id))
      or exists (select 1 from marketplace.company_invites i
                  where i.expires_at > pg_catalog.now() and not marketplace.is_staff_address(i.email));
$$;

create or replace function marketplace.assert_may_invite(p_email text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if marketplace.mode() <> 'on' and marketplace.preview_scope() = 'team' and not marketplace.is_staff_address(p_email) then
    raise exception 'team_only: the preview is open to our own staff only' using errcode = 'P0001';
  end if;
end;
$$;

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
                   from marketplace.preview_decisions d order by d.id desc limit 1));
end;
$$;

-- The last three are needed for the preview only. Dropped first: the arguments have changed.
drop function public.admin_set_marketplace_mode(text, text);
create function public.admin_set_marketplace_mode(
  p_mode text, p_reason text, p_scope text default null, p_confirmed text[] default '{}', p_reference text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reason    text := pg_catalog.btrim(coalesce(p_reason, ''));
  v_confirmed text[] := '{}';
  v_reference text;
  v_before    text;
begin
  perform editorial.assert_admin_mfa();
  if p_mode is null or p_mode not in ('off', 'preview', 'on') then
    raise exception 'invalid_mode: choose off or preview' using errcode = '22023';
  end if;
  if p_mode = 'on' then
    raise exception 'not_ready: the marketplace cannot be opened to everyone yet' using errcode = 'P0001';
  end if;
  if pg_catalog.char_length(v_reason) not between 10 and 500 then
    raise exception 'reason_required: give a reason of 10 to 500 characters' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:marketplace.mode'));

  if p_mode = 'preview' then
    if p_scope is null or p_scope not in ('team', 'pilot') then
      raise exception 'decision_required: say who the preview is for' using errcode = '22023';
    end if;
    if p_scope = 'pilot' then
      v_confirmed := array(select distinct x.code from pg_catalog.unnest(p_confirmed) as x(code) where x.code is not null order by 1);
      if not v_confirmed @> array['scope_record', 'legal_review', 'illegal_content', 'children_access', 'children_risk',
                                  'other_rules', 'impact', 'age_assurance', 'notices'] then
        raise exception 'assessments_missing: everything ADR-018 lists has to be done first' using errcode = '22023';
      end if;
      v_reference := marketplace.clean_line(p_reference, 'reference', 500);
      if v_reference is null or pg_catalog.char_length(v_reference) < 10 then
        raise exception 'reference_required: say who decided and where the documents are' using errcode = '22023';
      end if;
    elsif marketplace.has_outsiders() then
      raise exception 'outsiders_present: people outside the team belong to a company or are invited' using errcode = 'P0001';
    end if;
    insert into marketplace.preview_decisions (decided_by, scope, confirmed, reference)
    values (auth.uid(), p_scope, v_confirmed, v_reference);
  end if;

  v_before := marketplace.mode();
  insert into editorial.policy_parameters (key, value_json, rationale, source_ref)
  values ('marketplace_mode', pg_catalog.to_jsonb(p_mode), v_reason, 'Studio: marketplace')
  on conflict (key) do update
    set value_json = excluded.value_json, rationale = excluded.rationale, source_ref = excluded.source_ref;
  if v_before <> p_mode then
    perform marketplace.record_event('mode_changed', null, null, v_before, p_mode);
  end if;
  return p_mode;
end;
$$;

-- As in 20270130000001_companies.sql, except that the address has to be allowed in this preview.
create or replace function public.admin_invite_company(p_email text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_id    uuid;
begin
  perform editorial.assert_admin_mfa();
  -- Not while somebody narrows the preview to the team.
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtext('robotid:marketplace.mode'));
  if marketplace.mode() = 'off' then
    raise exception 'marketplace_off: open the preview first' using errcode = 'P0001';
  end if;
  v_email := marketplace.clean_email(p_email);
  if v_email is null then
    raise exception 'invalid_email: enter one email address' using errcode = '22023';
  end if;
  perform marketplace.assert_may_invite(v_email);
  delete from marketplace.company_invites i
   where i.company_id is null and i.expires_at <= pg_catalog.now();
  insert into marketplace.company_invites (company_id, email, invited_by)
  values (null, v_email, auth.uid())
  on conflict (company_id, email) do update
    set invited_by = excluded.invited_by, created_at = excluded.created_at, expires_at = excluded.expires_at
  returning id into v_id;
  perform marketplace.record_event('founder_invited', null, null, null, null);
  return v_id;
end;
$$;

create or replace function public.invite_company_member(p_company_id uuid, p_email text, p_role text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_role  marketplace.company_role;
  v_id    uuid;
begin
  if p_role is null or p_role not in ('contributor', 'admin') then
    raise exception 'invalid_role: invite a contributor or an admin' using errcode = '22023';
  end if;
  v_role := p_role::marketplace.company_role;
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtext('robotid:marketplace.mode'));
  if v_role = 'admin' then
    perform marketplace.lock_company(p_company_id, 'owner', true);
  else
    perform marketplace.lock_company(p_company_id, 'admin', false);
  end if;
  v_email := marketplace.clean_email(p_email);
  if v_email is null then
    raise exception 'invalid_email: enter one email address' using errcode = '22023';
  end if;
  if exists (select 1 from marketplace.company_members m join auth.users u on u.id = m.user_id
              where m.company_id = p_company_id and pg_catalog.lower(u.email) = v_email) then
    raise exception 'already_member: that person is a member already' using errcode = 'P0001';
  end if;
  perform marketplace.assert_may_invite(v_email);
  delete from marketplace.company_invites i
   where i.company_id = p_company_id and i.expires_at <= pg_catalog.now();
  -- Inviting an address again starts its fourteen days afresh. Replacing an invitation for an admin
  -- needs the same rights as making one.
  if exists (select 1 from marketplace.company_invites i
              where i.company_id = p_company_id and i.email = v_email and i.role = 'admin') then
    perform marketplace.assert_company_role(p_company_id, 'owner', true);
  end if;
  if (select count(*) from marketplace.company_invites i
       where i.company_id = p_company_id and i.email <> v_email) >= 20 then
    raise exception 'too_many_invites: twenty invitations are open already' using errcode = 'P0001';
  end if;
  insert into marketplace.company_invites (company_id, email, role, invited_by)
  values (p_company_id, v_email, v_role, auth.uid())
  on conflict (company_id, email) do update
    set role = excluded.role, invited_by = excluded.invited_by,
        created_at = excluded.created_at, expires_at = excluded.expires_at
  returning id into v_id;
  perform marketplace.record_event('member_invited', p_company_id, null, null, p_role);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Suspending a company. Works in every mode, and never for an admin's own company.
-- ---------------------------------------------------------------------------
create or replace function public.admin_companies()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_admin_mfa();
  return pg_catalog.jsonb_build_object(
    'open_reports', (select count(*) from marketplace.content_reports r where r.status = 'open'),
    'companies', coalesce((
      select pg_catalog.jsonb_agg(l.item order by l.name, l.id)
        from (select pg_catalog.lower(c.name) as name, c.id, pg_catalog.jsonb_build_object(
                       'id', c.id, 'name', c.name, 'status', c.status, 'created_at', c.created_at,
                       'members', (select count(*) from marketplace.company_members m where m.company_id = c.id),
                       'mine', exists (select 1 from marketplace.company_members m
                                        where m.company_id = c.id and m.user_id = auth.uid()),
                       'suspended_at', s.suspended_at, 'note', s.note) as item
                from marketplace.companies c
                left join marketplace.company_suspensions s
                  on s.company_id = c.id and s.lifted_at is null and c.status = 'suspended'
               order by 1, 2
               limit 500) l), '[]'::jsonb));
end;
$$;

create or replace function public.admin_set_company_suspended(p_company_id uuid, p_suspended boolean, p_note text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  perform editorial.assert_admin_mfa();
  if p_suspended is null then
    raise exception 'invalid_answer: suspend or restore' using errcode = '22023';
  end if;
  perform marketplace.lock_rows(p_company_id, null);
  if exists (select 1 from marketplace.company_members m where m.company_id = p_company_id and m.user_id = auth.uid()) then
    raise exception 'not_authorised: you belong to this company' using errcode = '42501';
  end if;
  select c.status into v_status from marketplace.companies c where c.id = p_company_id;
  if v_status is distinct from (case when p_suspended then 'active' else 'suspended' end) then
    raise exception 'company_changed_status: it is not in the state you saw' using errcode = 'P0001';
  end if;
  if p_suspended then
    insert into marketplace.company_suspensions (company_id, note, suspended_by)
    values (p_company_id, marketplace.clean_note(p_note), auth.uid());
  else
    update marketplace.company_suspensions s set lifted_by = auth.uid(), lifted_at = pg_catalog.now()
     where s.company_id = p_company_id and s.lifted_at is null;
  end if;
  update marketplace.companies c set status = case when p_suspended then 'suspended' else 'active' end
   where c.id = p_company_id;
  perform marketplace.record_event(
    case when p_suspended then 'company_suspended' else 'company_restored' end, p_company_id, null, null, null);
  return p_suspended;
end;
$$;

-- As in 20270130000001_companies.sql, with our message to a suspended company.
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
-- Reports
-- ---------------------------------------------------------------------------
-- p_slug: a published listing, for whoever may read it. p_company_id: something inside the caller's
-- own company, such as a draft or an image. Exactly one of them.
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
                and r.solution_id is not distinct from v_solution) then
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

-- What the caller reported, and our answers. Open to somebody whose own company is suspended.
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
             'reason', r.reason, 'status', r.status, 'answer', r.answer) order by r.created_at desc, r.id)
      from (select * from marketplace.content_reports x
             where x.reporter_id = auth.uid() order by x.created_at desc, x.id limit 50) r), '[]'::jsonb);
end;
$$;

-- Nobody sees a report about a company they belong to, or decides about their own. Moderators are not
-- told who reported. Admins see how many are open (admin_companies), so that none waits unseen.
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
         and util.can_review_company(r.company_id, 'marketplace_moderation'))
    select pg_catalog.jsonb_build_object(
      'open', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                 'id', r.id, 'at', r.created_at, 'company', r.company_name, 'solution', r.solution_name,
                 'reason', r.reason, 'details', r.details,
                 -- The version to open, while it is still published.
                 'version_id', case when r.version_state = 'published' then r.version_id end)
               order by r.created_at, r.id)
          from mine r where r.status = 'open'), '[]'::jsonb),
      'closed', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                 'id', c.id, 'at', c.decided_at, 'company', c.company_name, 'solution', c.solution_name,
                 'reason', c.reason, 'status', c.status, 'answer', c.answer) order by c.decided_at desc, c.id)
          from (select * from mine m where m.status <> 'open' order by m.decided_at desc, m.id limit 50) c), '[]'::jsonb)));
end;
$$;

-- Records the answer. Removing a listing and suspending a company are steps of their own.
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
  update marketplace.content_reports r
     set status = case when p_acted then 'acted' else 'no_action' end, answer = v_answer,
         decided_by = auth.uid(), decided_at = pg_catalog.now()
   where r.id = p_report_id and r.status = 'open' and r.reporter_id is distinct from auth.uid();
  if not found then
    raise exception 'report_not_found: it is no longer open' using errcode = 'P0002';
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Erasure and export
-- ---------------------------------------------------------------------------
-- As in 20270130000001_companies.sql, and the person's address goes wherever a company gives it as its
-- contact address. The revision moves, so that a form that is still open cannot put it back.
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

alter function account.export_my_data() rename to export_my_data_with_companies;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_companies();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'marketplace_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'at', r.created_at, 'company', r.company_name, 'solution', r.solution_name,
               'reason', r.reason, 'details', r.details, 'status', r.status, 'answer', r.answer)
             order by r.created_at, r.id)
        from marketplace.content_reports r
       where r.reporter_id = auth.uid()), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  marketplace.preview_scope(), marketplace.is_staff(uuid), marketplace.is_staff_address(text),
  marketplace.has_outsiders(), marketplace.assert_may_invite(text),
  account.export_my_data(), account.export_my_data_with_companies(),
  public.admin_set_marketplace_mode(text, text, text, text[], text),
  public.admin_companies(), public.admin_set_company_suspended(uuid, boolean, text),
  public.report_marketplace(text, uuid, text, text), public.my_marketplace_reports(),
  public.studio_reports(), public.studio_answer_report(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function
  public.admin_set_marketplace_mode(text, text, text, text[], text),
  public.admin_companies(), public.admin_set_company_suspended(uuid, boolean, text),
  public.report_marketplace(text, uuid, text, text), public.my_marketplace_reports(),
  public.studio_reports(), public.studio_answer_report(uuid, boolean, text)
  to authenticated;
