-- RobotID Stage 2, slice 2 — staff privileges need MFA (AUTH-07; ADR-004 "Studio requires aal2"),
-- staff_roles writes only through admin functions (AUTH-04), and at least one admin always remains
-- (database_design.md §7.12).
--
-- Applies on top of the slice 1 migrations already pushed to hosted staging; those files are not
-- edited. Nothing here needs superuser.

-- ===========================================================================
-- util.has_staff_role: unchanged role ladder, plus the session must be aal2 (MFA verified).
-- Every staff RLS policy and staff function goes through this helper, so staff signed in
-- with an email code only (aal1) get learner-level access and nothing else.
-- ===========================================================================
create or replace function util.has_staff_role(p_min editorial.staff_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1
       from editorial.staff_roles s
       where s.user_id = auth.uid()
         and s.revoked_at is null
         and case p_min
               when 'editor'        then s.role in ('editor', 'senior_editor', 'admin')
               when 'senior_editor' then s.role in ('senior_editor', 'admin')
               when 'admin'         then s.role = 'admin'
             end
     );
$$;
comment on function util.has_staff_role(editorial.staff_role) is
  'True when the caller holds an active staff role at or above p_min AND the session is aal2 (MFA verified; AUTH-07).';

-- ===========================================================================
-- editorial.assert_admin_mfa: shared guard for the admin functions. Distinguishes
-- "admin without MFA" (mfa_required) from "not an admin" so the Studio can prompt step-up.
-- ===========================================================================
create or replace function editorial.assert_admin_mfa()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if util.has_staff_role('admin') then
    return;
  end if;
  if exists (select 1 from editorial.staff_roles s
              where s.user_id = v_uid and s.revoked_at is null and s.role = 'admin') then
    raise exception 'mfa_required: admin actions need a session verified with MFA (aal2)'
      using errcode = '42501';
  end if;
  raise exception 'not_authorised: this action requires the admin role'
    using errcode = '42501';
end;
$$;

-- ===========================================================================
-- At least one active admin must remain (§7.12). AFTER row trigger, so it sees the
-- statement's result; SECURITY DEFINER so RLS never hides other admins from the check.
-- ===========================================================================
create or replace function editorial.keep_one_active_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin'
     and old.revoked_at is null
     and (tg_op = 'DELETE' or new.revoked_at is not null or new.role <> 'admin')
     and not exists (select 1 from editorial.staff_roles s
                      where s.role = 'admin' and s.revoked_at is null) then
    raise exception 'last_admin: at least one active admin must remain'
      using errcode = 'P0001';
  end if;
  return null;
end;
$$;

create trigger tg_staff_roles__keep_one_admin
  after update or delete on editorial.staff_roles
  for each row execute function editorial.keep_one_active_admin();

-- ===========================================================================
-- staff_roles: admins no longer write the table directly. Grants and revocations go
-- through editorial.grant_staff_role / editorial.revoke_staff_role (next migrations), which
-- enforce MFA, no self-grant/self-revoke and serialisation. Reads are unchanged
-- (own row; admins at aal2 see all).
-- ===========================================================================
drop policy if exists staff_roles_insert_admin on editorial.staff_roles;
drop policy if exists staff_roles_update_admin on editorial.staff_roles;
revoke insert, update, delete on editorial.staff_roles from authenticated;

revoke all on function editorial.assert_admin_mfa() from public, anon, authenticated;
revoke all on function editorial.keep_one_active_admin() from public, anon, authenticated;
