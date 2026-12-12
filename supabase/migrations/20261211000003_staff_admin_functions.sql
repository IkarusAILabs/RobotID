-- RobotID Stage 2, slice 2 — Studio access: staff role administration (AUTH-04, AUTH-07, SEC-09;
-- database_design.md §4, §7.12, §9.2; ADR-004; #DL101).
--
-- * Every admin function requires the admin role in an aal2 (MFA-verified) session
--   (editorial.assert_admin_mfa → util.has_staff_role('admin')).
-- * No self-grant and no self-revoke (no self-elevation; an admin cannot remove their own admin role).
-- * At least one active admin remains (trigger tg_staff_roles__keep_one_admin, migration 20261211000001).
-- * Audit (SEC-09): every insert/update of editorial.staff_roles is written to the append-only
--   editorial.change_events by the existing trigger tg_staff_roles__change_event, with
--   actor_id = the calling admin.
-- * Role changes are serialised with a transaction-scoped advisory lock, so two admins cannot
--   concurrently remove each other.
-- * One active role per person (partial unique index). Changing a role or its capabilities revokes
--   the active row and inserts a new one, so staff_roles keeps the history.
-- * First admin on a fresh hosted project: insert the staff_roles row as the project owner
--   (SQL editor), with granted_by = the same user id. See supabase/README.md.

-- ===========================================================================
-- editorial.my_staff_roles: the caller's active role and capabilities (empty for learners).
-- Works at aal1 too, so the app can tell a staff member to complete MFA; mfa_verified says
-- whether the current session is aal2 (only then do the roles grant anything).
-- ===========================================================================
create or replace function editorial.my_staff_roles()
returns table (role text, capabilities text[], granted_at timestamptz, mfa_verified boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.role::text,
         s.capabilities::text[],
         s.granted_at,
         coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    from editorial.staff_roles s
   where s.user_id = auth.uid()
     and s.revoked_at is null
   order by s.granted_at;
$$;

-- ===========================================================================
-- editorial.grant_staff_role: grant or change a staff role. Returns the active staff_roles id.
-- ===========================================================================
create or replace function editorial.grant_staff_role(
  p_user_id      uuid,
  p_role         editorial.staff_role,
  p_capabilities editorial.staff_capability[] default '{}')
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor    uuid := auth.uid();
  v_status   account.user_status;
  v_anon     boolean;
  v_caps     editorial.staff_capability[];
  v_cur_id   uuid;
  v_cur_role editorial.staff_role;
  v_cur_caps editorial.staff_capability[];
  v_id       uuid;
begin
  perform editorial.assert_admin_mfa();
  if p_user_id is null or p_role is null then
    raise exception 'invalid_arguments: user id and role are required' using errcode = '22023';
  end if;
  if p_user_id = v_actor then
    raise exception 'self_grant_not_allowed: another admin must change your role' using errcode = '42501';
  end if;

  -- Serialise staff-role changes, then re-check the caller (another admin may have just revoked them).
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:editorial.staff_roles'));
  perform editorial.assert_admin_mfa();

  select u.status, u.is_anonymous_session into v_status, v_anon
    from account.users u where u.id = p_user_id;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'active' then
    raise exception 'account_not_active' using errcode = 'P0001';
  end if;
  if v_anon then
    raise exception 'anonymous_account: staff need a permanent (email) account' using errcode = '22023';
  end if;

  v_caps := array(select distinct c
                    from pg_catalog.unnest(coalesce(p_capabilities, '{}'::editorial.staff_capability[])) as t(c)
                   where c is not null
                   order by c);

  select s.id, s.role, s.capabilities into v_cur_id, v_cur_role, v_cur_caps
    from editorial.staff_roles s
   where s.user_id = p_user_id and s.revoked_at is null
   for update;

  if v_cur_id is not null then
    if v_cur_role = p_role
       and array(select c from pg_catalog.unnest(v_cur_caps) as t(c) order by c) = v_caps then
      return v_cur_id;  -- nothing to change
    end if;
    update editorial.staff_roles
       set revoked_at = pg_catalog.now(), revoked_by = v_actor
     where id = v_cur_id;
  end if;

  insert into editorial.staff_roles (user_id, role, capabilities, granted_by, granted_at)
  values (p_user_id, p_role, v_caps, v_actor, pg_catalog.now())
  returning id into v_id;
  return v_id;
end;
$$;

-- ===========================================================================
-- editorial.revoke_staff_role: removes the user's active staff role. Returns false when the
-- user had none.
-- ===========================================================================
create or replace function editorial.revoke_staff_role(p_user_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  perform editorial.assert_admin_mfa();
  if p_user_id is null then
    raise exception 'invalid_arguments: user id is required' using errcode = '22023';
  end if;
  if p_user_id = v_actor then
    raise exception 'self_revoke_not_allowed: another admin must revoke your role' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('robotid:editorial.staff_roles'));
  perform editorial.assert_admin_mfa();

  update editorial.staff_roles
     set revoked_at = pg_catalog.now(), revoked_by = v_actor
   where user_id = p_user_id
     and revoked_at is null;
  return found;
end;
$$;

-- ===========================================================================
-- editorial.staff_directory: active staff with sign-in email (from auth.users) and whether a
-- verified MFA factor is enrolled. Admin + aal2 only. Never exposed as a view (auth.users
-- must not be reachable through the Data API).
-- ===========================================================================
create or replace function editorial.staff_directory()
returns table (user_id uuid, email text, role text, capabilities text[],
               granted_at timestamptz, granted_by uuid, mfa_enrolled boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform editorial.assert_admin_mfa();
  return query
    select s.user_id,
           u.email::text,
           s.role::text,
           s.capabilities::text[],
           s.granted_at,
           s.granted_by,
           exists (select 1 from auth.mfa_factors f
                    where f.user_id = s.user_id and f.status::text = 'verified')
      from editorial.staff_roles s
      left join auth.users u on u.id = s.user_id
     where s.revoked_at is null
     order by s.role desc, s.granted_at;
end;
$$;

-- ===========================================================================
-- editorial.find_account_by_email: lets the admin roles screen resolve an invitee's email to a
-- user id before granting. Admin + aal2 only; returns null when there is no such account.
-- ===========================================================================
create or replace function editorial.find_account_by_email(p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform editorial.assert_admin_mfa();
  if p_email is null or pg_catalog.btrim(p_email) = '' then
    raise exception 'email_required' using errcode = '22023';
  end if;
  select u.id into v_id
    from auth.users u
    join account.users a on a.id = u.id
   where pg_catalog.lower(u.email) = pg_catalog.lower(pg_catalog.btrim(p_email))
   limit 1;
  return v_id;
end;
$$;

revoke all on function editorial.my_staff_roles() from public, anon, authenticated;
revoke all on function editorial.grant_staff_role(uuid, editorial.staff_role, editorial.staff_capability[])
  from public, anon, authenticated;
revoke all on function editorial.revoke_staff_role(uuid) from public, anon, authenticated;
revoke all on function editorial.staff_directory() from public, anon, authenticated;
revoke all on function editorial.find_account_by_email(text) from public, anon, authenticated;

grant execute on function editorial.my_staff_roles() to authenticated;
grant execute on function editorial.grant_staff_role(uuid, editorial.staff_role, editorial.staff_capability[])
  to authenticated;
grant execute on function editorial.revoke_staff_role(uuid) to authenticated;
grant execute on function editorial.staff_directory() to authenticated;
grant execute on function editorial.find_account_by_email(text) to authenticated;

-- Function signatures callable by `authenticated` use these types.
grant usage on type editorial.staff_role, editorial.staff_capability to authenticated;
