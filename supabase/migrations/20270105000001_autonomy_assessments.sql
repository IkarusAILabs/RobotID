-- RobotID EVD-05: autonomy assessments (database_design.md §7.5).
--
-- How much a robot does by itself is recorded per mode and context, with who supervises it,
-- whether people were operating it, why the editor reads the evidence that way, and the claims
-- that support it. It is never reduced to one label for the whole robot.
--
-- An assessment is part of the profile: it is in the version hash, so changing it needs the usual
-- review, and in the published snapshot. A profile without one keeps the hash it had, so reviews
-- already recorded stay valid, and publishing is not blocked by a missing assessment yet.
--
-- Simplifications of §7.5: no workflow of its own (it moves with the profile); the human-role
-- quote is the verified quote of a linked claim instead of a second copy; `contested`, SAE level
-- and validity dates wait until a profile needs them.

create type content.autonomy_mode as enum (
  'not_established', 'remote_controlled', 'teleoperated', 'assisted_autonomy',
  'task_level_autonomy', 'conditional_autonomy', 'high_autonomy_defined_domain');
create type content.supervision_structure as enum (
  'teleoperation', 'human_in_loop', 'human_on_loop', 'remote_assistance_on_request',
  'safety_driver_or_observer', 'none_documented');

create table content.autonomy_assessments (
  id                      uuid primary key default gen_random_uuid(),
  entity_id               uuid not null references content.entities(id) on delete cascade,
  mode                    content.autonomy_mode not null default 'not_established',
  deployment_context      content.use_context not null,
  context_label           text null check (char_length(btrim(context_label)) between 2 and 80),
  odd_qualifier           text null check (char_length(btrim(odd_qualifier)) between 2 and 200),
  supervision_structure   content.supervision_structure not null default 'none_documented',
  teleoperation_disclosed boolean not null default false,
  is_demonstration_only   boolean not null default false,
  rationale               text not null check (char_length(btrim(rationale)) between 10 and 500),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid null references account.users(id) on delete set null,
  updated_by              uuid null references account.users(id) on delete set null,
  -- "High autonomy" only means something inside stated limits.
  constraint ck_autonomy_assessments__domain_stated check (
    mode <> 'high_autonomy_defined_domain' or odd_qualifier is not null),
  -- Defence systems: who authorises and supervises, never a capability level.
  constraint ck_autonomy_assessments__defence_policy_level check (
    deployment_context <> 'defence_policy_level' or mode = 'not_established')
);
comment on table content.autonomy_assessments is
  'How autonomously a robot works, per mode and context, with its supervision (EVD-05).';
create unique index uq_autonomy_assessments__context
  on content.autonomy_assessments (entity_id, mode, deployment_context, coalesce(context_label, ''));
create trigger tg_autonomy_assessments__audit
  before insert or update on content.autonomy_assessments
  for each row execute function util.set_audit_columns();

create table content.autonomy_assessment_claims (
  autonomy_assessment_id uuid not null references content.autonomy_assessments(id) on delete cascade,
  claim_id               uuid not null references content.claims(id) on delete cascade,
  primary key (autonomy_assessment_id, claim_id)
);
comment on table content.autonomy_assessment_claims is 'The claims of the same profile that support an assessment.';
create index ix_autonomy_assessment_claims__claim on content.autonomy_assessment_claims (claim_id);

alter table content.autonomy_assessments enable row level security;
alter table content.autonomy_assessment_claims enable row level security;
do $$
begin
  if (select rolsuper or rolbypassrls from pg_catalog.pg_roles where rolname = current_user) then
    alter table content.autonomy_assessments force row level security;
    alter table content.autonomy_assessment_claims force row level security;
  end if;
end
$$;
grant select on content.autonomy_assessments to authenticated;
grant select on content.autonomy_assessment_claims to authenticated;
create policy autonomy_assessments_select_staff on content.autonomy_assessments
  for select to authenticated using ((select util.has_staff_role('editor')));
create policy autonomy_assessment_claims_select_staff on content.autonomy_assessment_claims
  for select to authenticated using ((select util.has_staff_role('editor')));

-- A profile's assessments. With p_live_only, only claims that will be or are published are named.
create or replace function editorial.autonomy_json(p_entity_id uuid, p_live_only boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id', a.id, 'mode', a.mode, 'deployment_context', a.deployment_context,
           'context_label', a.context_label, 'odd_qualifier', a.odd_qualifier,
           'supervision_structure', a.supervision_structure,
           'teleoperation_disclosed', a.teleoperation_disclosed,
           'is_demonstration_only', a.is_demonstration_only,
           'rationale', a.rationale,
           'claim_ids', coalesce((
             select pg_catalog.jsonb_agg(ac.claim_id order by ac.claim_id)
               from content.autonomy_assessment_claims ac
               join content.claims c on c.id = ac.claim_id
              where ac.autonomy_assessment_id = a.id
                and (not p_live_only or (c.status in ('approved', 'published') and c.rank <> 'deprecated'))),
             '[]'::jsonb))
         order by a.deployment_context, a.context_label nulls first, a.mode, a.id), '[]'::jsonb)
    from content.autonomy_assessments a
   where a.entity_id = p_entity_id;
$$;

-- The three functions below keep their earlier bodies under a new name and add the assessments.
alter function editorial.entity_version_hash(uuid) rename to entity_version_hash_base;
create function editorial.entity_version_hash(p_entity_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when exists (select 1 from content.autonomy_assessments a where a.entity_id = p_entity_id)
           then pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
                  editorial.entity_version_hash_base(p_entity_id)
                    || editorial.autonomy_json(p_entity_id, false)::text, 'UTF8')), 'hex')
           else editorial.entity_version_hash_base(p_entity_id)
         end;
$$;

alter function editorial.build_entity_snapshot(uuid) rename to build_entity_snapshot_base;
create function editorial.build_entity_snapshot(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.build_entity_snapshot_base(p_entity_id)
         || pg_catalog.jsonb_build_object('autonomy', editorial.autonomy_json(p_entity_id, true));
$$;

-- A mode other than "not established" needs a live supporting claim of at least medium confidence
-- that is not a marketing term.
alter function editorial.entity_automated_checks(uuid) rename to entity_automated_checks_base;
create function editorial.entity_automated_checks(p_entity_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.entity_automated_checks_base(p_entity_id)
         || case when exists (
              select 1 from content.autonomy_assessments a
               where a.entity_id = p_entity_id
                 and a.mode <> 'not_established'
                 and not exists (
                   select 1 from content.autonomy_assessment_claims ac
                     join content.claims c on c.id = ac.claim_id
                    where ac.autonomy_assessment_id = a.id
                      and c.status in ('approved', 'published')
                      and c.rank <> 'deprecated'
                      and c.confidence_band <> 'low'
                      and c.term_type <> 'marketing'))
            then array['autonomy_without_evidence']::text[] else '{}'::text[] end;
$$;

-- Locks the profile row and refuses when it cannot be edited.
create or replace function editorial.assert_profile_editable(p_entity_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status content.workflow_status;
begin
  select e.status into v_status from content.entities e where e.id = p_entity_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_status = 'published' then
    raise exception 'profile_locked: reopen the published profile as a draft to change it' using errcode = 'P0001';
  end if;
  if v_status = 'withdrawn' then
    raise exception 'profile_withdrawn: a withdrawn profile cannot be changed' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.studio_autonomy(p_entity_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return editorial.autonomy_json(p_entity_id, false);
end;
$$;

-- Adds an assessment, or replaces the one given.
create or replace function public.studio_save_autonomy(p_entity_id uuid, p_fields jsonb, p_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id     uuid := p_id;
  v_claims uuid[];
begin
  perform editorial.assert_editor();
  perform editorial.assert_profile_editable(p_entity_id);
  select coalesce(pg_catalog.array_agg(distinct x::uuid), '{}') into v_claims
    from pg_catalog.jsonb_array_elements_text(coalesce(p_fields -> 'claim_ids', '[]'::jsonb)) as t(x);
  if exists (select 1 from pg_catalog.unnest(v_claims) as u(id)
              where not exists (select 1 from content.claims c
                                 where c.id = u.id and c.entity_id = p_entity_id and c.rank <> 'deprecated')) then
    raise exception 'autonomy_claim_invalid: choose claims of this profile' using errcode = '22023';
  end if;
  if v_id is null then
    insert into content.autonomy_assessments (entity_id, mode, deployment_context, context_label, odd_qualifier,
      supervision_structure, teleoperation_disclosed, is_demonstration_only, rationale)
    values (p_entity_id,
            (p_fields ->> 'mode')::content.autonomy_mode,
            (p_fields ->> 'deployment_context')::content.use_context,
            nullif(pg_catalog.btrim(p_fields ->> 'context_label'), ''),
            nullif(pg_catalog.btrim(p_fields ->> 'odd_qualifier'), ''),
            (p_fields ->> 'supervision_structure')::content.supervision_structure,
            coalesce((p_fields ->> 'teleoperation_disclosed')::boolean, false),
            coalesce((p_fields ->> 'is_demonstration_only')::boolean, false),
            pg_catalog.btrim(coalesce(p_fields ->> 'rationale', '')))
    returning id into v_id;
  else
    update content.autonomy_assessments a
       set mode = (p_fields ->> 'mode')::content.autonomy_mode,
           deployment_context = (p_fields ->> 'deployment_context')::content.use_context,
           context_label = nullif(pg_catalog.btrim(p_fields ->> 'context_label'), ''),
           odd_qualifier = nullif(pg_catalog.btrim(p_fields ->> 'odd_qualifier'), ''),
           supervision_structure = (p_fields ->> 'supervision_structure')::content.supervision_structure,
           teleoperation_disclosed = coalesce((p_fields ->> 'teleoperation_disclosed')::boolean, false),
           is_demonstration_only = coalesce((p_fields ->> 'is_demonstration_only')::boolean, false),
           rationale = pg_catalog.btrim(coalesce(p_fields ->> 'rationale', ''))
     where a.id = v_id and a.entity_id = p_entity_id;
    if not found then
      raise exception 'autonomy_not_found' using errcode = 'P0002';
    end if;
    delete from content.autonomy_assessment_claims ac where ac.autonomy_assessment_id = v_id;
  end if;
  insert into content.autonomy_assessment_claims (autonomy_assessment_id, claim_id)
  select v_id, u.id from pg_catalog.unnest(v_claims) as u(id);
  return v_id;
end;
$$;

create or replace function public.studio_delete_autonomy(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_entity uuid;
begin
  perform editorial.assert_editor();
  select a.entity_id into v_entity from content.autonomy_assessments a where a.id = p_id;
  if v_entity is null then
    raise exception 'autonomy_not_found' using errcode = 'P0002';
  end if;
  perform editorial.assert_profile_editable(v_entity);
  delete from content.autonomy_assessments a where a.id = p_id;
end;
$$;

revoke all on function editorial.autonomy_json(uuid, boolean) from public, anon, authenticated;
revoke all on function editorial.entity_version_hash(uuid) from public, anon, authenticated;
revoke all on function editorial.build_entity_snapshot(uuid) from public, anon, authenticated;
revoke all on function editorial.entity_automated_checks(uuid) from public, anon, authenticated;
revoke all on function editorial.assert_profile_editable(uuid) from public, anon, authenticated;
revoke all on function public.studio_autonomy(uuid) from public, anon, authenticated;
revoke all on function public.studio_save_autonomy(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.studio_delete_autonomy(uuid) from public, anon, authenticated;
grant execute on function public.studio_autonomy(uuid) to authenticated;
grant execute on function public.studio_save_autonomy(uuid, jsonb, uuid) to authenticated;
grant execute on function public.studio_delete_autonomy(uuid) to authenticated;
