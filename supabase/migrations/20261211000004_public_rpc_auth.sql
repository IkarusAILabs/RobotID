-- RobotID Stage 2, slice 2 — public RPC wrappers for sign-in, consent and Studio access.
-- Thin SECURITY DEFINER shims (the Data API exposes `public` only); every check lives in the
-- wrapped function, which reads auth.uid() / auth.jwt() itself. Enum arguments are taken as
-- text here (as public.publish_entity does) so the generated TypeScript types stay simple.

-- ---------------------------------------------------------------------------
-- Learner: consent and analytics objection
-- ---------------------------------------------------------------------------
create or replace function public.record_consent(p_consent_key text, p_granted boolean)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select account.record_consent(p_consent_key, p_granted);
$$;

create or replace function public.set_analytics_opt_out(p_opt_out boolean)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select account.set_analytics_opt_out(p_opt_out);
$$;

-- ---------------------------------------------------------------------------
-- Any signed-in user: own staff role (empty for learners)
-- ---------------------------------------------------------------------------
create or replace function public.my_staff_roles()
returns table (role text, capabilities text[], granted_at timestamptz, mfa_verified boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.role, r.capabilities, r.granted_at, r.mfa_verified
    from editorial.my_staff_roles() r;
$$;

-- ---------------------------------------------------------------------------
-- Admin (aal2) only
-- ---------------------------------------------------------------------------
create or replace function public.grant_staff_role(
  p_user_id      uuid,
  p_role         text,
  p_capabilities text[] default '{}')
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.grant_staff_role(
    p_user_id,
    p_role::editorial.staff_role,
    coalesce(p_capabilities, '{}'::text[])::editorial.staff_capability[]);
$$;

create or replace function public.revoke_staff_role(p_user_id uuid)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.revoke_staff_role(p_user_id);
$$;

create or replace function public.staff_directory()
returns table (user_id uuid, email text, role text, capabilities text[],
               granted_at timestamptz, granted_by uuid, mfa_enrolled boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select d.user_id, d.email, d.role, d.capabilities, d.granted_at, d.granted_by, d.mfa_enrolled
    from editorial.staff_directory() d;
$$;

create or replace function public.find_account_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select editorial.find_account_by_email(p_email);
$$;

-- ---------------------------------------------------------------------------
-- Grants: nothing for anon; authenticated only (role checks inside).
-- ---------------------------------------------------------------------------
revoke all on function public.record_consent(text, boolean) from public, anon, authenticated;
revoke all on function public.set_analytics_opt_out(boolean) from public, anon, authenticated;
revoke all on function public.my_staff_roles() from public, anon, authenticated;
revoke all on function public.grant_staff_role(uuid, text, text[]) from public, anon, authenticated;
revoke all on function public.revoke_staff_role(uuid) from public, anon, authenticated;
revoke all on function public.staff_directory() from public, anon, authenticated;
revoke all on function public.find_account_by_email(text) from public, anon, authenticated;

grant execute on function public.record_consent(text, boolean) to authenticated;
grant execute on function public.set_analytics_opt_out(boolean) to authenticated;
grant execute on function public.my_staff_roles() to authenticated;
grant execute on function public.grant_staff_role(uuid, text, text[]) to authenticated;
grant execute on function public.revoke_staff_role(uuid) to authenticated;
grant execute on function public.staff_directory() to authenticated;
grant execute on function public.find_account_by_email(text) to authenticated;
