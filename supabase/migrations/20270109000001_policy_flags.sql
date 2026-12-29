-- STU-11: content-policy flags are set and cleared in the Studio (product_backlog.md STU-11;
-- database_design.md §7.7).
--
-- A flag can only add checks, so any editor may set one, at any time. Clearing one removes
-- checks, so it needs a senior editor who did not write the profile, a reason, and a draft.
-- Every change is already logged by tg_content_policy_flags__change_event.

-- ===========================================================================
-- 1. Clearing any flag needs a senior editor (until now only two of them did)
-- ===========================================================================
create or replace function content.policy_flag_clear_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.cleared_at is null and new.cleared_at is not null
     and auth.uid() is not null
     and not util.has_staff_role('senior_editor') then
    raise exception 'clearing % requires a senior editor', old.flag using errcode = '42501';
  end if;
  if old.cleared_at is not null and new.cleared_at is null then
    raise exception 'a cleared policy flag stays cleared; set a new flag' using errcode = 'P0001';
  end if;
  if new.flag is distinct from old.flag or new.target_kind is distinct from old.target_kind
     or new.target_id is distinct from old.target_id then
    raise exception 'policy flags are not re-targeted; clear and set a new flag' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- ===========================================================================
-- 2. What the Studio shows: every flag the profile has or had, with the reasons
-- ===========================================================================
create function editorial.policy_flags_json(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id', f.id, 'flag', f.flag, 'reason', f.rationale, 'set_on', f.set_at::date,
           'cleared_on', f.cleared_at::date, 'cleared_reason', f.cleared_rationale)
         order by (f.cleared_at is not null), f.set_at desc, f.id), '[]'::jsonb)
    from content.content_policy_flags f
   where f.target_kind = 'entity' and f.target_id = p_entity_id;
$$;

create or replace function editorial.entity_review_gate(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.entity_review_gate_base(p_entity_id)
         || editorial.external_review_state(p_entity_id)
         || pg_catalog.jsonb_build_object('policy_flags', editorial.policy_flags_json(p_entity_id));
$$;

-- ===========================================================================
-- 3. Setting and clearing
-- ===========================================================================
create function public.studio_set_policy_flag(p_flag text, p_id uuid, p_reason text, p_set boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := editorial.assert_editor();
  v_entity content.entities%rowtype;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  -- external_review_required has its own function; info_hazard_reviewed is set by publishing;
  -- the other flags belong to concepts and their images.
  if p_flag is null or p_flag not in ('sensitive_system_no_3d', 'policy_level_only', 'defence_variant',
                                      'second_approval_required', 'content_note') then
    raise exception 'invalid_policy_flag' using errcode = '22023';
  end if;
  if p_set is null or pg_catalog.char_length(v_reason) not between 10 and 1000 then
    raise exception 'flag_reason_required: say why, in 10 to 1000 characters' using errcode = '22023';
  end if;
  select e.* into v_entity from content.entities e where e.id = p_id for update;
  if not found then
    raise exception 'entity_not_found' using errcode = 'P0002';
  end if;
  if v_entity.status = 'withdrawn' then
    raise exception 'profile_withdrawn' using errcode = 'P0001';
  end if;

  if p_set then
    insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
    values ('entity', p_id, p_flag::content.policy_flag, v_reason)
    on conflict (target_kind, target_id, flag) where cleared_at is null do nothing;
    return;
  end if;

  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: only a senior editor can clear a policy flag' using errcode = '42501';
  end if;
  if v_entity.created_by = v_actor then
    raise exception 'self_review: the author cannot clear a policy flag' using errcode = 'P0001';
  end if;
  -- Otherwise a profile could lose a check half-way through its reviews.
  if v_entity.status <> 'draft' then
    raise exception 'flag_needs_draft: profile is %', v_entity.status using errcode = 'P0001';
  end if;
  update content.content_policy_flags f
     set cleared_at = pg_catalog.now(), cleared_rationale = v_reason
   where f.target_kind = 'entity' and f.target_id = p_id
     and f.flag = p_flag::content.policy_flag and f.cleared_at is null;
  if not found then
    raise exception 'flag_not_set' using errcode = 'P0002';
  end if;
end;
$$;

-- ===========================================================================
-- 4. Public: published profiles that are shown in 2D only
--    Read live, not from the published version, so a new flag counts at once.
-- ===========================================================================
create function public.two_d_only_profiles()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(e.slug order by e.slug), '[]'::jsonb)
    from content.entities e
   where e.published_version_id is not null and e.status <> 'withdrawn' and e.archived_at is null
     and exists (select 1 from content.content_policy_flags f
                  where f.target_kind = 'entity' and f.target_id = e.id
                    and f.flag = 'sensitive_system_no_3d' and f.cleared_at is null);
$$;

revoke all on function editorial.policy_flags_json(uuid) from public, anon, authenticated;
revoke all on function editorial.entity_review_gate(uuid) from public, anon, authenticated;
revoke all on function public.studio_set_policy_flag(text, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.two_d_only_profiles() from public, anon, authenticated;
grant execute on function public.studio_set_policy_flag(text, uuid, text, boolean) to authenticated;
grant execute on function public.two_d_only_profiles() to anon, authenticated;
