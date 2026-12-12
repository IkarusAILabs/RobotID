-- Studio access: staff privileges need MFA (aal2), role administration by admins only
-- (AUTH-04, AUTH-07, SEC-09; database_design.md §4, §7.12, §9.2; ADR-004)
-- A1 ...a01 admin, A2 ...a02 admin, ED ...a03 editor, SE ...a04 senior_editor + policy_review,
-- LRN ...a05 learner, T ...a06 learner (grant target), ANON ...a07 anonymous session,
-- draft entity ...a10
begin;
create extension if not exists pgtap with schema extensions;

select plan(46);

-- Test helpers (session-temporary; run as the migration/test role, never under `set role`).
create or replace function pg_temp.mk_user(p_id uuid, p_anonymous boolean default false)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, is_anonymous, raw_user_meta_data)
  values (p_id,
          case when p_anonymous then null else 'staff-' || replace(p_id::text, '-', '') || '@example.test' end,
          p_anonymous,
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

create or replace function pg_temp.mk_staff(p_id uuid, p_role text, p_caps text[] default '{}')
returns void
language plpgsql
as $$
begin
  perform pg_temp.mk_user(p_id);
  insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
  values (p_id, p_role::editorial.staff_role, p_caps::editorial.staff_capability[], p_id);
end;
$$;

-- Sets the JWT claims (null = anon) with an explicit assurance level. Call before `set local role`.
create or replace function pg_temp.act_as(p_id uuid, p_aal text)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', p_aal)::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000a01', 'admin');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000a02', 'admin');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000a03', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000a04', 'senior_editor', array['policy_review']);
select pg_temp.mk_user('00000000-0000-4000-8000-000000000a05');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000a06');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000a07', true);
insert into content.entities (id, kind, canonical_name, slug)
values ('00000000-0000-4000-8000-000000000a10', 'robot', 'Test draft 010', 'test-draft-010');

-- ---------------------------------------------------------------------------
-- my_staff_roles (1–5)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000a05', 'aal1');
set local role authenticated;
select is((select count(*) from public.my_staff_roles()), 0::bigint, 'a learner has no staff roles');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000a03', 'aal1');
set local role authenticated;
select is((select role from public.my_staff_roles()), 'editor', 'an editor at aal1 sees own role');
select is((select mfa_verified from public.my_staff_roles()), false, 'mfa_verified is false at aal1');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000a04', 'aal2');
set local role authenticated;
select is((select capabilities from public.my_staff_roles()), array['policy_review'],
  'capability flags are returned');
select is((select mfa_verified from public.my_staff_roles()), true, 'mfa_verified is true at aal2');
reset role;

-- ---------------------------------------------------------------------------
-- Staff at aal1 get nothing beyond a learner (AUTH-07) (6–14)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000a03', 'aal1');
set local role authenticated;
select is(util.has_staff_role('editor'), false, 'has_staff_role is false at aal1');
select is((select count(*) from content.entities where id = '00000000-0000-4000-8000-000000000a10'), 0::bigint,
  'an editor at aal1 cannot see drafts');
select throws_ok(
  $$insert into staging.sources (url, url_normalised, tier) values ('https://example.test/a', 'example.test/a-010', 'T2')$$,
  '42501', null, 'an editor at aal1 cannot write staging.sources');
select is((select count(*) from editorial.change_events), 0::bigint, 'an editor at aal1 reads no audit events');
select is((select count(*) from editorial.policy_parameters), 0::bigint, 'an editor at aal1 reads no policy parameters');
select throws_ok($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000a10', 'x')$$,
  '42501', null, 'an editor at aal1 cannot publish');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000a04', 'aal1');
set local role authenticated;
select throws_ok(
  $$select public.remove_underage_account('00000000-0000-4000-8000-000000000a05', 'self_disclosed_under_18')$$,
  '42501', null, 'a senior editor at aal1 cannot remove accounts');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000a01', 'aal1');
set local role authenticated;
select is((select count(*) from account.users), 1::bigint, 'an admin at aal1 sees only own account row');
select is((select count(*) from editorial.staff_roles), 1::bigint, 'an admin at aal1 sees only own staff role');
reset role;

-- 15: and at aal2 the same editor does see the draft
select pg_temp.act_as('00000000-0000-4000-8000-000000000a03', 'aal2');
set local role authenticated;
select is((select count(*) from content.entities where id = '00000000-0000-4000-8000-000000000a10'), 1::bigint,
  'the editor at aal2 sees drafts');
reset role;

-- ---------------------------------------------------------------------------
-- Who may grant (16–22)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000a01', 'aal1');
set local role authenticated;
select throws_like($$select public.grant_staff_role('00000000-0000-4000-8000-000000000a06', 'editor')$$,
  '%mfa_required%', 'an admin at aal1 cannot grant roles (MFA required)');
select throws_like($$select public.revoke_staff_role('00000000-0000-4000-8000-000000000a03')$$,
  '%mfa_required%', 'an admin at aal1 cannot revoke roles (MFA required)');
select throws_like($$select * from public.staff_directory()$$,
  '%mfa_required%', 'an admin at aal1 cannot read the staff directory');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000a04', 'aal2');
set local role authenticated;
select throws_like($$select public.grant_staff_role('00000000-0000-4000-8000-000000000a06', 'editor')$$,
  '%not_authorised%', 'a senior editor cannot grant roles');
select throws_ok($$select * from public.staff_directory()$$, '42501', null,
  'a senior editor cannot read the staff directory');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000a03', 'aal2');
set local role authenticated;
select throws_like($$select public.grant_staff_role('00000000-0000-4000-8000-000000000a03', 'admin')$$,
  '%not_authorised%', 'an editor cannot elevate themselves');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000000a05', 'aal2');
set local role authenticated;
select throws_ok($$select public.grant_staff_role('00000000-0000-4000-8000-000000000a05', 'admin')$$,
  '42501', null, 'a learner cannot grant roles');
reset role;

-- ---------------------------------------------------------------------------
-- Admin at aal2: grant, change, audit (23–32)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000a01', 'aal2');
set local role authenticated;
select isnt(public.grant_staff_role('00000000-0000-4000-8000-000000000a06', 'editor', array['policy_review']), null,
  'an admin at aal2 grants the editor role');
select throws_like($$select public.grant_staff_role('00000000-0000-4000-8000-000000000a01', 'editor')$$,
  '%self_grant_not_allowed%', 'an admin cannot change their own role');
select throws_like($$select public.grant_staff_role('00000000-0000-4000-8000-000000000a07', 'editor')$$,
  '%anonymous_account%', 'an anonymous session cannot be made staff');
select throws_ok($$select public.grant_staff_role('00000000-0000-4000-8000-0000000009ff', 'editor')$$,
  'P0002', null, 'granting to a non-existent account fails');
select throws_ok(
  $$insert into editorial.staff_roles (user_id, role, granted_by)
     values ('00000000-0000-4000-8000-000000000a05', 'admin', '00000000-0000-4000-8000-000000000a01')$$,
  '42501', null, 'admins cannot write staff_roles directly (functions only)');
reset role;

select is((select role::text || ':' || capabilities::text || ':' || granted_by::text
             from editorial.staff_roles
            where user_id = '00000000-0000-4000-8000-000000000a06' and revoked_at is null),
  'editor:{policy_review}:00000000-0000-4000-8000-000000000a01', 'the grant is stored with its granting admin');
select is((select count(*) from editorial.change_events c
             join editorial.staff_roles s on s.id = c.row_id
            where c.schema_name = 'editorial' and c.table_name = 'staff_roles' and c.operation = 'insert'
              and s.user_id = '00000000-0000-4000-8000-000000000a06'
              and c.actor_id = '00000000-0000-4000-8000-000000000a01'),
  1::bigint, 'the grant is written to editorial.change_events with the admin as actor (SEC-09)');

select pg_temp.act_as('00000000-0000-4000-8000-000000000a01', 'aal2');
set local role authenticated;
select lives_ok($$select public.grant_staff_role('00000000-0000-4000-8000-000000000a06', 'senior_editor')$$,
  'an admin changes the role');
reset role;
select is((select count(*)::text || ':' || max(role::text) from editorial.staff_roles
            where user_id = '00000000-0000-4000-8000-000000000a06' and revoked_at is null),
  '1:senior_editor', 'one active role remains, now senior_editor');
select is((select count(*) from editorial.staff_roles
            where user_id = '00000000-0000-4000-8000-000000000a06'
              and revoked_at is not null and revoked_by = '00000000-0000-4000-8000-000000000a01'),
  1::bigint, 'the previous role row is revoked, keeping the history');

-- staff_directory and email lookup (33–35)
select pg_temp.act_as('00000000-0000-4000-8000-000000000a01', 'aal2');
set local role authenticated;
select is((select email || ':' || role from public.staff_directory()
            where user_id = '00000000-0000-4000-8000-000000000a03'),
  'staff-00000000000040008000000000000a03@example.test:editor', 'the staff directory lists email and role');
select is((select count(*) from public.staff_directory() where user_id = '00000000-0000-4000-8000-000000000a05'),
  0::bigint, 'learners are not in the staff directory');
select is(public.find_account_by_email('STAFF-00000000000040008000000000000a06@example.test'),
  '00000000-0000-4000-8000-000000000a06'::uuid, 'an admin resolves an email to an account id');
reset role;

-- ---------------------------------------------------------------------------
-- Revocation, audit, self-revoke, last-admin protection, anon (36–46)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000a01', 'aal2');
set local role authenticated;
select is(public.revoke_staff_role('00000000-0000-4000-8000-000000000a06'), true, 'an admin revokes a role');
select is(public.revoke_staff_role('00000000-0000-4000-8000-000000000a06'), false,
  'revoking when no role is active returns false');
select throws_like($$select public.revoke_staff_role('00000000-0000-4000-8000-000000000a01')$$,
  '%self_revoke_not_allowed%', 'an admin cannot revoke their own role');
select is(public.revoke_staff_role('00000000-0000-4000-8000-000000000a02'), true,
  'an admin revokes another admin while one admin remains');
reset role;

select is((select count(*) from editorial.change_events c
             join editorial.staff_roles s on s.id = c.row_id
            where c.table_name = 'staff_roles' and c.operation = 'update'
              and 'revoked_at' = any (c.changed_columns)
              and s.user_id = '00000000-0000-4000-8000-000000000a02'
              and c.actor_id = '00000000-0000-4000-8000-000000000a01'),
  1::bigint, 'the revocation is written to editorial.change_events');

select pg_temp.act_as('00000000-0000-4000-8000-000000000a03', 'aal2');
set local role authenticated;
select throws_ok($$select public.revoke_staff_role('00000000-0000-4000-8000-000000000a04')$$, '42501', null,
  'an editor cannot revoke roles');
reset role;

-- Make A1 the only active admin (other admins, e.g. from seed.sql, are revoked inside this
-- rolled-back transaction), then try to remove A1 as the table owner.
select set_config('request.jwt.claims', '', true);
select lives_ok(
  $$update editorial.staff_roles
       set revoked_at = now(), revoked_by = '00000000-0000-4000-8000-000000000a01'
     where role = 'admin' and revoked_at is null and user_id <> '00000000-0000-4000-8000-000000000a01'$$,
  'other admins can be revoked while A1 remains');
select throws_like(
  $$update editorial.staff_roles
       set revoked_at = now(), revoked_by = '00000000-0000-4000-8000-000000000a01'
     where user_id = '00000000-0000-4000-8000-000000000a01' and revoked_at is null$$,
  '%last_admin%', 'the last active admin cannot be revoked');
select throws_like(
  $$update editorial.staff_roles set role = 'editor'
     where user_id = '00000000-0000-4000-8000-000000000a01' and revoked_at is null$$,
  '%last_admin%', 'the last active admin cannot be demoted');
select throws_like(
  $$delete from editorial.staff_roles where user_id = '00000000-0000-4000-8000-000000000a01'$$,
  '%last_admin%', 'the last active admin cannot be deleted');

-- anon
select pg_temp.act_as(null, null);
set local role anon;
select throws_ok($$select * from public.staff_directory()$$, '42501', null, 'anon cannot call staff_directory');
reset role;

select * from finish();
rollback;
