-- Objecting to a decision of ours (ADR-024), and proposed periods for what the marketplace keeps.
--
-- * An admin or owner of a company objects once to each decision against it: changes asked for, a
--   listing removed, or the company suspended. This works while the company is suspended.
-- * Somebody else than the person who decided answers. For a listing that is a moderator, for a
--   suspension an admin, never for a company they belong to. Agreeing about a suspension lifts it.
--   Agreeing about a listing publishes nothing: the company submits it again.
-- * While an objection is open, moderators can read the copy it is about, and its images are kept.
-- * Three more kinds in the clean-up of 20270128000002_retention.sql. It stays off, and an approval
--   given before did not cover them, so it is withdrawn.
--
-- As elsewhere in this schema: no client role reaches a table, every access is a function below.

create table marketplace.objections (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  company_id     uuid not null references marketplace.companies(id) on delete cascade,
  -- The decision: about a version of a listing, or a suspension.
  version_id     uuid null references marketplace.solution_versions(id) on delete cascade,
  suspension_id  uuid null references marketplace.company_suspensions(id) on delete cascade,
  raised_by      uuid null references account.users(id) on delete set null,
  details        text not null check (char_length(details) between 10 and 2000),
  status         text not null default 'open' check (status in ('open', 'upheld', 'rejected')),
  -- The company reads it.
  answer         text null check (char_length(answer) between 10 and 1000),
  decided_by     uuid null references account.users(id) on delete set null,
  decided_at     timestamptz null,
  constraint uq_objections__version unique (version_id),
  constraint uq_objections__suspension unique (suspension_id),
  constraint ck_objections__subject check ((version_id is null) <> (suspension_id is null)),
  constraint ck_objections__decided check (
    (status = 'open') = (decided_at is null) and (status = 'open') = (answer is null))
);
comment on table marketplace.objections is
  'What a company says against a decision of ours, once for each, and the answer of somebody who did not decide.';
create index ix_objections__open on marketplace.objections (created_at) where status = 'open';
create index ix_objections__company on marketplace.objections (company_id);
create index ix_objections__raised_by on marketplace.objections (raised_by);
create index ix_objections__decided_by on marketplace.objections (decided_by);

alter table marketplace.objections enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table marketplace.objections force row level security;
  end if;
end
$$;
revoke all on table marketplace.objections from public, anon, authenticated;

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
  'objection_raised', 'objection_answered'));

create or replace function marketplace.is_staff_event(p_event text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_event in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                      'company_suspended', 'company_restored', 'objection_answered');
$$;
drop policy audit_events_select_company_admins on marketplace.audit_events;
create policy audit_events_select_company_admins on marketplace.audit_events
  for select to authenticated using (
    company_id is not null
    and event not in ('changes_requested', 'solution_published', 'solution_removed', 'company_checked', 'company_check_removed',
                      'company_suspended', 'company_restored', 'objection_answered')
    and util.has_company_role(company_id, 'admin'));

-- ---------------------------------------------------------------------------
-- The company's side
-- ---------------------------------------------------------------------------
-- Not util.has_company_role(): that needs an active company, and a suspended one has to be heard.
create or replace function marketplace.can_object(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select marketplace.mode() <> 'off' and util.is_active_learner() and exists (
    select 1 from marketplace.company_members m
      join marketplace.companies c on c.id = m.company_id and c.status in ('active', 'suspended')
     where m.company_id = p_company_id and m.user_id = auth.uid() and m.role >= 'admin');
$$;

-- What the company sees of an objection. Not who raised or answered it.
create or replace function marketplace.objection_summary(p_version_id uuid, p_suspension_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
           'at', o.created_at, 'details', o.details, 'status', o.status, 'answer', o.answer, 'answered_at', o.decided_at)
    from marketplace.objections o
   where o.version_id = p_version_id or o.suspension_id = p_suspension_id;
$$;

-- Exactly one of the first two: a version that was sent back or removed, or the present suspension.
create or replace function public.object_to_decision(p_version_id uuid, p_suspension_id uuid, p_details text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_details text := marketplace.clean_text(p_details, 'details', 2000);
  v_company uuid;
  v_solution uuid;
  v_id      uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if (p_version_id is null) = (p_suspension_id is null) then
    raise exception 'invalid_subject: name one decision' using errcode = '22023';
  end if;
  if p_version_id is not null then
    select v.solution_id into v_solution from marketplace.solution_versions v where v.id = p_version_id;
    v_company := marketplace.solution_company(v_solution);
  else
    select s.company_id into v_company from marketplace.company_suspensions s where s.id = p_suspension_id;
  end if;
  -- The same answer whether the decision does not exist or is about another company.
  if not marketplace.can_object(v_company) then
    raise exception 'not_authorised: you cannot do this for that company' using errcode = '42501';
  end if;
  perform marketplace.lock_rows(v_company, null);
  if not marketplace.can_object(v_company) then
    raise exception 'not_authorised: you cannot do this for that company' using errcode = '42501';
  end if;
  if v_details is null or pg_catalog.char_length(v_details) < 10 then
    raise exception 'objection_required: say why you disagree, in 10 to 2,000 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from marketplace.solution_versions v
                  where v.id = p_version_id and v.state in ('changes_requested', 'removed'))
     and not exists (select 1 from marketplace.company_suspensions s
                      where s.id = p_suspension_id and s.lifted_at is null) then
    raise exception 'decision_not_found: there is no such decision to object to' using errcode = 'P0002';
  end if;
  if marketplace.objection_summary(p_version_id, p_suspension_id) is not null then
    raise exception 'already_objected: you have objected to this decision' using errcode = 'P0001';
  end if;
  insert into marketplace.objections (company_id, version_id, suspension_id, raised_by, details)
  values (v_company, p_version_id, p_suspension_id, auth.uid(), v_details)
  returning id into v_id;
  perform marketplace.record_solution_event('objection_raised', v_company, v_solution);
  return v_id;
end;
$$;

-- As in 20270201000001_submissions.sql, and which decision the answer was, and what the company objected to.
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
      select pg_catalog.jsonb_build_object('id', v.id, 'state', v.state, 'version', v.version_no,
               'at', coalesce(v.ended_at, v.decided_at), 'reasons', pg_catalog.to_jsonb(v.reasons), 'note', v.note)
        from marketplace.solution_versions v
       where v.solution_id = s.id and v.state in ('changes_requested', 'removed')
         and v.version_no > coalesce((
           select max(o.version_no) from marketplace.solution_versions o
            where o.solution_id = s.id and o.state in ('published', 'superseded', 'withdrawn')), 0)
       order by coalesce(v.ended_at, v.decided_at) desc, v.version_no desc limit 1),
    'objections', coalesce((
      select pg_catalog.jsonb_agg(marketplace.objection_summary(v.id, null)
               || pg_catalog.jsonb_build_object('version_id', v.id, 'version', v.version_no) order by v.version_no desc)
        from marketplace.objections o join marketplace.solution_versions v on v.id = o.version_id
       where v.solution_id = s.id), '[]'::jsonb))
    from marketplace.solutions s
   cross join lateral (select marketplace.content_hash(
     marketplace.solution_document(s.id), marketplace.company_document(s.company_id)) as hash) h
   where s.id = p_solution_id;
$$;

-- As in 20270201000002_marketplace_safeguards.sql, and the latest suspension with the objection to it: while it lasts, and
-- for 90 days afterwards when there was an objection, so that the company can read our answer.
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
-- Our side
-- ---------------------------------------------------------------------------
create or replace function marketplace.has_open_objection(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from marketplace.objections o where o.version_id = p_version_id and o.status = 'open');
$$;

-- As in 20270201000001_submissions.sql, and a copy that somebody objects about.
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
    'reasons', pg_catalog.to_jsonb(v.reasons), 'note', v.note,
    'topics', marketplace.capability_topics());
end;
$$;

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
     where v.image_paths @> array[p_path] and (c.status = 'active' or marketplace.has_open_objection(v.id))
       and ((v.state = 'published' and marketplace.can_browse())
         or ((v.state = 'submitted' or marketplace.has_open_objection(v.id)) and util.can_review_company(s.company_id, 'marketplace_moderation'))));
$$;

create or replace function util.company_media_in_use(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from marketplace.solution_media m where m.storage_path = p_path)
      or exists (select 1 from marketplace.solution_versions v
                  where v.image_paths @> array[p_path] and (v.state in ('submitted', 'published') or marketplace.has_open_objection(v.id)));
$$;

-- Open objections the caller may read: about listings for moderators, about suspensions for admins.
-- can_answer is false for a decision of their own. Who objected is not shown.
create or replace function public.studio_objections()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_moderator boolean := util.is_active_learner() and util.has_marketplace_capability('marketplace_moderation');
  v_admin     boolean := util.is_active_learner() and util.has_staff_role('admin');
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not (v_moderator or v_admin) then
    raise exception 'not_authorised: you cannot moderate this' using errcode = '42501';
  end if;
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'id', o.id, 'kind', case when o.version_id is not null then 'listing' else 'suspension' end,
             'at', o.created_at, 'details', o.details,
             'company', coalesce(v.company ->> 'name', c.name), 'solution', v.solution ->> 'name',
             'version_id', v.id, 'version', v.version_no, 'state', v.state,
             'decided_at', coalesce(v.ended_at, v.decided_at, s.suspended_at),
             'reasons', pg_catalog.to_jsonb(v.reasons), 'note', coalesce(v.note, s.note),
             'can_answer', not marketplace.decided_objected(o.id, auth.uid()))
           order by o.created_at, o.id)
      from marketplace.objections o
      join marketplace.companies c on c.id = o.company_id
      left join marketplace.solution_versions v on v.id = o.version_id
      left join marketplace.company_suspensions s on s.id = o.suspension_id
     where o.status = 'open'
       and ((v_moderator and o.version_id is not null) or (v_admin and o.suspension_id is not null))
       and not exists (select 1 from marketplace.company_members m
                        where m.company_id = o.company_id and m.user_id = auth.uid())), '[]'::jsonb);
end;
$$;

-- Whether this person made the decision that the objection is about, submitted that version (also when
-- they have left the company since), or raised the objection.
create or replace function marketplace.decided_objected(p_objection_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from marketplace.objections o
      left join marketplace.solution_versions v on v.id = o.version_id
      left join marketplace.company_suspensions s on s.id = o.suspension_id
     where o.id = p_objection_id
       and p_user_id in (o.raised_by, s.suspended_by, v.submitted_by, case when v.state = 'removed' then v.ended_by else v.decided_by end));
$$;

create or replace function public.studio_answer_objection(p_objection_id uuid, p_upheld boolean, p_answer text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_answer  text := marketplace.clean_text(p_answer, 'answer', 1000);
  o         marketplace.objections%rowtype;
begin
  select x.* into o from marketplace.objections x where x.id = p_objection_id;
  if o.suspension_id is null then
    perform marketplace.lock_for_moderation(o.company_id);
  else
    perform editorial.assert_admin_mfa();
    perform marketplace.lock_rows(o.company_id, null);
    if exists (select 1 from marketplace.company_members m where m.company_id = o.company_id and m.user_id = auth.uid()) then
      raise exception 'not_authorised: you belong to this company' using errcode = '42501';
    end if;
  end if;
  if marketplace.decided_objected(p_objection_id, auth.uid()) then
    raise exception 'own_decision: somebody who did not decide has to answer' using errcode = '42501';
  end if;
  if p_upheld is null then
    raise exception 'invalid_decision: say whether you agree' using errcode = '22023';
  end if;
  if v_answer is null or pg_catalog.char_length(v_answer) < 10 then
    raise exception 'objection_answer_required: answer the company, in 10 to 1,000 characters' using errcode = '22023';
  end if;
  update marketplace.objections x
     set status = case when p_upheld then 'upheld' else 'rejected' end, answer = v_answer,
         decided_by = auth.uid(), decided_at = pg_catalog.now()
   where x.id = p_objection_id and x.status = 'open';
  if not found then
    raise exception 'objection_not_found: it is no longer open' using errcode = 'P0002';
  end if;
  perform marketplace.record_solution_event('objection_answered', o.company_id,
    (select v.solution_id from marketplace.solution_versions v where v.id = o.version_id));
  if p_upheld and o.suspension_id is not null then
    update marketplace.company_suspensions s set lifted_by = auth.uid(), lifted_at = pg_catalog.now()
     where s.id = o.suspension_id and s.lifted_at is null;
    if found then
      -- Not when it has lost its last owner in the meantime.
      update marketplace.companies c set status = 'active' where c.id = o.company_id and c.status = 'suspended';
    end if;
    if found then
      perform marketplace.record_event('company_restored', o.company_id, null, null, null);
    end if;
  end if;
  return p_upheld;
end;
$$;

-- As in 20270201000002_marketplace_safeguards.sql. Restoring a company also settles an open objection
-- to its suspension, whoever restores it: the company gets what it asked for.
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
    update marketplace.objections o
       set status = 'upheld', answer = 'We have restored the company.', decided_by = auth.uid(), decided_at = pg_catalog.now()
      from marketplace.company_suspensions s
     where s.id = o.suspension_id and s.company_id = p_company_id and o.status = 'open';
  end if;
  update marketplace.companies c set status = case when p_suspended then 'suspended' else 'active' end
   where c.id = p_company_id;
  perform marketplace.record_event(
    case when p_suspended then 'company_suspended' else 'company_restored' end, p_company_id, null, null, null);
  return p_suspended;
end;
$$;

-- As in 20270201000002_marketplace_safeguards.sql, and how many objections are open.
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
    'open_objections', (select count(*) from marketplace.objections o where o.status = 'open'),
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

-- ---------------------------------------------------------------------------
-- Export
-- ---------------------------------------------------------------------------
alter function account.export_my_data() rename to export_my_data_with_reports;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_reports();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'marketplace_objections', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'at', o.created_at, 'company', c.name, 'details', o.details, 'status', o.status, 'answer', o.answer)
             order by o.created_at, o.id)
        from marketplace.objections o join marketplace.companies c on c.id = o.company_id
       where o.raised_by = auth.uid()), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------
-- How long it is kept: proposals, and the clean-up is off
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
         ('marketplace_suspension', 'months', 6, 84);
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
    -- published, one whose objection was answered since the cutoff, or any of a solution with an open
    -- objection: without the later ones, an old refusal would look like the last answer. Oldest first,
    -- for the same reason.
    when 'marketplace_version' then return query
      select v.id from marketplace.solution_versions v
       where v.state not in ('submitted', 'published') and coalesce(v.ended_at, v.decided_at) < v_cutoff
         and not exists (select 1 from marketplace.objections o
                          where o.version_id = v.id and o.decided_at >= v_cutoff)
         and not exists (select 1 from marketplace.objections o join marketplace.solution_versions w on w.id = o.version_id
                          where w.solution_id = v.solution_id and o.status = 'open')
       order by coalesce(v.ended_at, v.decided_at), v.version_no;
    when 'marketplace_suspension' then return query
      select s.id from marketplace.company_suspensions s
       where s.lifted_at < v_cutoff
         and not exists (select 1 from marketplace.objections o where o.suspension_id = s.id and o.status = 'open');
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

-- Nobody has approved the new periods, so the setting goes back to off and not approved.
update editorial.policy_parameters p
   set value_json = p.value_json
         || '{"enabled": false, "approved_by": null, "approved_on": null}'::jsonb
         || pg_catalog.jsonb_build_object('periods', (p.value_json -> 'periods')
              || '{"marketplace_report": 12, "marketplace_version": 24, "marketplace_suspension": 24}'::jsonb),
       rationale = 'Periods for the marketplace were added. All of them need an approval, so the clean-up is off.'
 where p.key = 'retention';

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function
  marketplace.can_object(uuid), marketplace.objection_summary(uuid, uuid), marketplace.has_open_objection(uuid),
  marketplace.decided_objected(uuid, uuid), account.export_my_data(), account.export_my_data_with_reports(),
  public.object_to_decision(uuid, uuid, text), public.studio_objections(),
  public.studio_answer_objection(uuid, boolean, text)
  from public, anon, authenticated;
grant execute on function
  public.object_to_decision(uuid, uuid, text), public.studio_objections(),
  public.studio_answer_objection(uuid, boolean, text)
  to authenticated;
