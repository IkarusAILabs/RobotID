-- STU-11, the reader's side: a profile flagged for distressing content opens with a note
-- (product_backlog.md STU-11, DS-08; design_system.md §5.9).
--
-- The editor writes the note with the flag. It is part of the version: it goes into the snapshot
-- that readers see, and into the version hash, so a changed note needs its reviews again. The
-- reason for the flag stays in the Studio.

alter table content.content_policy_flags
  add column reader_note text null,
  add constraint ck_cpf__reader_note check (
    reader_note is null
    or (flag = 'content_note' and target_kind = 'entity' and char_length(reader_note) between 20 and 500));

-- ===========================================================================
-- 1. The note of a profile, in its hash and its published version
--    Without a note both stay exactly as they were, so reviews under way still count.
-- ===========================================================================
create function editorial.entity_reader_note(p_entity_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select f.reader_note
    from content.content_policy_flags f
   where f.target_kind = 'entity' and f.target_id = p_entity_id
     and f.flag = 'content_note' and f.cleared_at is null;
$$;

alter function editorial.entity_version_hash(uuid) rename to entity_version_hash_without_note;
create function editorial.entity_version_hash(p_entity_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when editorial.entity_reader_note(p_entity_id) is null
           then editorial.entity_version_hash_without_note(p_entity_id)
           else pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
                  editorial.entity_version_hash_without_note(p_entity_id)
                    || editorial.entity_reader_note(p_entity_id), 'UTF8')), 'hex')
         end;
$$;

alter function editorial.build_entity_snapshot(uuid) rename to build_entity_snapshot_without_note;
create function editorial.build_entity_snapshot(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.build_entity_snapshot_without_note(p_entity_id)
         || case
              when editorial.entity_reader_note(p_entity_id) is null then '{}'::jsonb
              else pg_catalog.jsonb_build_object('content_note', editorial.entity_reader_note(p_entity_id))
            end;
$$;

-- ===========================================================================
-- 2. What the Studio shows
-- ===========================================================================
create or replace function editorial.policy_flags_json(p_entity_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'id', f.id, 'flag', f.flag, 'reason', f.rationale, 'reader_note', f.reader_note,
           'set_on', f.set_at::date, 'cleared_on', f.cleared_at::date, 'cleared_reason', f.cleared_rationale)
         order by (f.cleared_at is not null), f.set_at desc, f.id), '[]'::jsonb)
    from content.content_policy_flags f
   where f.target_kind = 'entity' and f.target_id = p_entity_id;
$$;

-- ===========================================================================
-- 3. Setting and clearing: as in 20270109000001, with the note
-- ===========================================================================
drop function public.studio_set_policy_flag(text, uuid, text, boolean);
create function public.studio_set_policy_flag(
  p_flag text, p_id uuid, p_reason text, p_set boolean, p_reader_note text default null)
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
  v_note   text := pg_catalog.btrim(coalesce(p_reader_note, ''));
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

  if p_set and p_flag = 'content_note' then
    if pg_catalog.char_length(v_note) not between 20 and 500 then
      raise exception 'reader_note_required: say what the page mentions, in 20 to 500 characters' using errcode = '22023';
    end if;
    -- The note changes the version, so it would undo the reviews of one that is being reviewed.
    if v_entity.status not in ('draft', 'published') then
      raise exception 'note_needs_draft: profile is %', v_entity.status using errcode = 'P0001';
    end if;
    -- Setting it again changes the note; every earlier wording stays in editorial.change_events.
    insert into content.content_policy_flags (target_kind, target_id, flag, rationale, reader_note)
    values ('entity', p_id, 'content_note', v_reason, v_note)
    on conflict (target_kind, target_id, flag) where cleared_at is null
    do update set rationale = excluded.rationale, reader_note = excluded.reader_note;
    return;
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

revoke all on function editorial.entity_reader_note(uuid) from public, anon, authenticated;
revoke all on function editorial.entity_version_hash(uuid) from public, anon, authenticated;
revoke all on function editorial.build_entity_snapshot(uuid) from public, anon, authenticated;
revoke all on function public.studio_set_policy_flag(text, uuid, text, boolean, text) from public, anon, authenticated;
grant execute on function public.studio_set_policy_flag(text, uuid, text, boolean, text) to authenticated;
