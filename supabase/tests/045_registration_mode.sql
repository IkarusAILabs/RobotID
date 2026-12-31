-- Who can open an account: disabled, restricted (invitation) and public; existing accounts are
-- never affected; only an admin at aal2 changes the mode or invites; the log holds no address.
-- Admin AD ...4501; editor E ...4503; reader L ...4502; sign-ups ...4511 to ...4519
begin;
create extension if not exists pgtap with schema extensions;

select plan(32);

create or replace function pg_temp.sign_up(p_id uuid, p_email text)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, raw_user_meta_data)
  values (p_id, p_email,
          jsonb_build_object('age_screen_id', v_screen, 'consents', jsonb_build_object('terms_and_privacy', true)));
end;
$$;

create or replace function pg_temp.act_as(p_id uuid, p_aal text default 'aal2')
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
update editorial.policy_parameters set value_json = '"public"' where key = 'registration_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000004501', 'admin4501@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004502', 'reader4502@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004503', 'editor4503@example.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000004501', 'admin', '{}', '00000000-0000-4000-8000-000000004501'),
  ('00000000-0000-4000-8000-000000004503', 'editor', '{}', '00000000-0000-4000-8000-000000004501');

-- 1-4: the rule sits on auth.users, and the setting fails closed
select has_trigger('auth', 'users', 'tg_auth_users__check_registration', 'every new auth user passes the check');
delete from editorial.policy_parameters where key = 'registration_mode';
select is(account.registration_mode(), 'restricted', 'a missing setting means restricted');
insert into editorial.policy_parameters (key, value_json, rationale, source_ref)
values ('registration_mode', '"restricted"', 'test setting', 'test');
select throws_ok($$update editorial.policy_parameters set value_json = '"open"' where key = 'registration_mode'$$,
  '23514', null, 'an unknown mode is refused');
select pg_temp.act_as(null);
set local role anon;
select is(public.registration_mode(), 'restricted', 'visitors can read the mode');
reset role;

-- 5-9: restricted, with no invitation
select throws_ok($$select pg_temp.sign_up('00000000-0000-4000-8000-000000004511', 'new4511@example.test')$$,
  'P0001', 'registration_invite_required: new accounts are by invitation',
  'an uninvited address is refused, and the message does not repeat it');
select throws_ok(
  $$insert into auth.users (id, is_anonymous, raw_user_meta_data)
    values ('00000000-0000-4000-8000-000000004512', true, '{}')$$,
  'P0001', 'registration_invite_required: new accounts are by invitation', 'an anonymous session is refused');
select is((select count(*) from auth.users where id in ('00000000-0000-4000-8000-000000004511',
            '00000000-0000-4000-8000-000000004512')), 0::bigint, 'no auth user is left behind');
select lives_ok($$update auth.users set last_sign_in_at = now() where id = '00000000-0000-4000-8000-000000004502'$$,
  'an existing account can still sign in');
select is((select status::text from account.users where id = '00000000-0000-4000-8000-000000004502'), 'active',
  'and is unchanged');

-- 10-16: only an admin with a verified authenticator can manage it
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.admin_registration()$$, '42501', null, 'a visitor cannot see invitations');
select throws_ok($$select public.admin_set_registration_mode('public', 'a long enough reason')$$, '42501', null,
  'a visitor cannot change the mode');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004502');
set local role authenticated;
select throws_ok($$select public.admin_invite_reader('friend@example.test')$$, '42501', null, 'a reader cannot invite');
select throws_ok($$select * from account.registration_invites$$, '42501', null, 'nor read the table');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004503');
set local role authenticated;
select throws_ok($$select public.admin_set_registration_mode('public', 'a long enough reason')$$, '42501', null,
  'an editor cannot change the mode');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004501', 'aal1');
set local role authenticated;
select throws_ok($$select public.admin_set_registration_mode('public', 'a long enough reason')$$, '42501', null,
  'nor an admin who has not used the authenticator');
reset role;
select is(account.registration_mode(), 'restricted', 'the mode has not moved');

-- 17-22: inviting
select pg_temp.act_as('00000000-0000-4000-8000-000000004501');
set local role authenticated;
select throws_ok($$select public.admin_invite_reader('not an address')$$, '22023', null, 'an address is checked');
select throws_ok($$select public.admin_invite_reader('reader4502@example.test')$$, 'P0001', null,
  'an address with an account is not invited');
select lives_ok($$select public.admin_invite_reader('  New4513@Example.test ')$$, 'an admin invites an address');
select lives_ok($$select public.admin_invite_reader('new4513@example.test')$$, 'and can invite it again');
select public.admin_invite_reader('late4514@example.test');
select is(jsonb_array_length(public.admin_registration() -> 'invites'), 2, 'each address is listed once');
reset role;
select ok(not exists (select 1 from editorial.change_events
                       where table_name = 'registration_invites' and to_jsonb(change_events)::text ilike '%4513%'),
  'the log does not hold the address');

-- 23-27: using an invitation
select set_config('request.jwt.claims', '', true);
update account.registration_invites
   set created_at = now() - interval '15 days', expires_at = now() - interval '1 day'
 where email = 'late4514@example.test';
select throws_ok($$select pg_temp.sign_up('00000000-0000-4000-8000-000000004514', 'late4514@example.test')$$,
  'P0001', null, 'an expired invitation does not work');
select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data)
    values ('00000000-0000-4000-8000-000000004513', 'new4513@example.test', '{}')$$,
  'P0001', 'age_screen_required: sign-up needs a passed age screen', 'an invitation does not replace the age screen');
select is((select count(*) from account.registration_invites where email = 'new4513@example.test'), 1::bigint,
  'and is kept when the sign-up fails');
select lives_ok($$select pg_temp.sign_up('00000000-0000-4000-8000-000000004513', 'new4513@example.test')$$,
  'an invited adult can open an account');
select is((select count(*) from account.registration_invites where email = 'new4513@example.test'), 0::bigint,
  'the invitation is deleted once used');

-- 28-32: withdrawing, and changing the mode
create temp table t (k text primary key, v uuid) on commit drop;
grant select on t to authenticated;
insert into t select 'late', id from account.registration_invites where email = 'late4514@example.test';
select pg_temp.act_as('00000000-0000-4000-8000-000000004501');
set local role authenticated;
select ok(public.admin_withdraw_invite((select v from t where k = 'late')), 'an invitation can be withdrawn');
select throws_ok($$select public.admin_set_registration_mode('disabled', 'short')$$, '22023', null,
  'a change needs a reason');
select is(public.admin_set_registration_mode('disabled', 'Closing while we test'), 'disabled', 'an admin can close it');
select public.admin_invite_reader('late4515@example.test');
reset role;
select is((select new_values_json ->> 'rationale' from editorial.change_events
            where table_name = 'policy_parameters' order by id desc limit 1), 'Closing while we test',
  'the change and its reason are logged');
select set_config('request.jwt.claims', '', true);
select throws_ok($$select pg_temp.sign_up('00000000-0000-4000-8000-000000004515', 'late4515@example.test')$$,
  'P0001', 'registration_closed: new accounts cannot be opened', 'when closed, an invitation does not help');

select * from finish();
rollback;
