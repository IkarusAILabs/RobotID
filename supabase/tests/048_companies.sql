-- Companies, members and invitations (ADR-019): what each role may do and what each is refused, two
-- companies that cannot see each other, the last owner, invitations, erasure and export.
-- Owner ...4801; admin ...4802; contributor ...4803; owner of another company ...4804;
-- moderator ...4805; staff admin ...4806; outsider ...4807; unconfirmed address ...4808; late ...4809
begin;
create extension if not exists pgtap with schema extensions;

select plan(139);

create or replace function pg_temp.sign_up(p_id uuid, p_email text, p_confirmed boolean default true)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values (p_id, p_email, case when p_confirmed then now() end,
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
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000004801', 'owner4801@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004802', 'admin4802@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004803', 'contrib4803@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004804', 'rival4804@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004805', 'moderator4805@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004806', 'staff4806@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004807', 'outsider4807@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004808', 'unconfirmed4808@example.test', false);
select pg_temp.sign_up('00000000-0000-4000-8000-000000004809', 'late4809@example.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000004806', 'admin', '{}', '00000000-0000-4000-8000-000000004806'),
  ('00000000-0000-4000-8000-000000004805', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000004806');
create temp table t (k text primary key, v uuid) on commit drop;
grant select on t to anon, authenticated;
create temp table x (d jsonb) on commit drop;
grant select, insert on x to authenticated;

-- The switch: with the marketplace off, even an invited person and a staff admin get nothing
insert into marketplace.company_invites (company_id, email) values (null, 'owner4801@example.test'), (null, 'rival4804@example.test'),
  (null, 'unconfirmed4808@example.test');
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select is(public.my_workspace(), '{"open": false}'::jsonb,
  'the workspace is closed while the marketplace is off');
select throws_ok($$select public.create_company('Example Robotics', 'GB')$$, '42501', null,
  'and no company can be created');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004806', 'aal2');
set local role authenticated;
select throws_ok($$select public.admin_invite_company('someone@example.test')$$, 'P0001', $m$marketplace_off: open the preview first$m$,
  'an admin cannot invite anyone while it is off');
select lives_ok($$select public.admin_set_marketplace_mode('preview', 'Testing companies', 'pilot',
    array['scope_record', 'legal_review', 'illegal_content', 'children_access', 'children_risk', 'other_rules', 'impact', 'age_assurance', 'notices'],
    'Made-up decision, for this test')$$, 'an admin opens the preview');
reset role;

-- Who can set up a company in preview
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.my_workspace()$$, '42501', null,
  'a visitor cannot call my_workspace');
select throws_ok($$select public.create_company('X Ltd', 'GB')$$, '42501', null,
  'a visitor cannot call create_company');
select throws_ok($$select public.company_workspace('00000000-0000-4000-8000-000000004899')$$, '42501', null,
  'a visitor cannot call company_workspace');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004807', 'aal2');
set local role authenticated;
select is(public.my_workspace() ->> 'open', 'false',
  'a reader without an invitation finds the workspace closed');
select throws_ok($$select public.create_company('Example Robotics', 'GB')$$, '42501', null,
  'and cannot set up a company');
select throws_ok($$select public.admin_company_invites()$$, '42501', null,
  'or see who is invited');
select throws_ok($$select public.admin_invite_company('someone@example.test')$$, '42501', null,
  'or invite anyone');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004808', 'aal2');
set local role authenticated;
select is(public.my_workspace() ->> 'open', 'false',
  'an unconfirmed address does not count as invited');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal1');
set local role authenticated;
select is(public.my_workspace() ->> 'can_create', 'true',
  'an invited person may set up a company');
select throws_ok($$select public.create_company(' ', 'GB')$$, '22023', null,
  'a company needs a name');
select throws_ok($$select public.create_company('Example Robotics', 'Britain')$$, '22023', null,
  'and a country');
select lives_ok($$select public.create_company('  Example   Robotics ', 'gb')$$, 'the invited person sets up a company');
select is(public.my_workspace() -> 'companies' -> 0 ->> 'role', 'owner',
  'and is its owner');
select is(public.my_workspace() ->> 'can_create', 'false',
  'the invitation is used up');
select throws_ok($$select public.create_company('Second Robotics', 'GB')$$, '42501', null,
  'so a second company is refused');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004804', 'aal2');
set local role authenticated;
select public.create_company('Rival Robotics', 'DE');
reset role;
select is((select count(*) from marketplace.company_invites where email in ('owner4801@example.test', 'rival4804@example.test')), 0::bigint,
  'used invitations are deleted');
insert into t select 'a', id from marketplace.companies where name = 'Example Robotics';
insert into t select 'b', id from marketplace.companies where name = 'Rival Robotics';
select is((select name || '/' || country_code from marketplace.companies where id = (select v from t where k = 'a')), 'Example Robotics/GB',
  'the name and country are tidied');

-- Inviting and joining
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal1');
set local role authenticated;
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'admin4802@example.test', 'admin')$$, '42501', $m$mfa_required: use your authenticator app first$m$,
  'inviting an admin needs the authenticator app');
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'admin4802@example.test', 'owner')$$, '22023', null,
  'nobody is invited as an owner');
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'not an address', 'contributor')$$, '22023', null,
  'the address is checked');
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'owner4801@example.test', 'contributor')$$, 'P0001', null,
  'a member is not invited again');
select lives_ok($$select public.invite_company_member((select v from t where k = 'a'), 'Contrib4803@example.test ', 'contributor')$$, 'an owner invites a contributor');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select lives_ok($$select public.invite_company_member((select v from t where k = 'a'), 'admin4802@example.test', 'admin')$$, 'and, with the authenticator app, an admin');
select is(jsonb_array_length(public.company_workspace((select v from t where k = 'a')) -> 'invites'), 2,
  'the owner sees both invitations');
select throws_ok($$select count(*) from marketplace.company_invites$$, '42501', null,
  'but nobody reads the table of addresses directly');
reset role;
insert into t select 'inv_c', id from marketplace.company_invites where email = 'contrib4803@example.test';
insert into t select 'inv_a', id from marketplace.company_invites where email = 'admin4802@example.test';
select pg_temp.act_as('00000000-0000-4000-8000-000000004804', 'aal2');
set local role authenticated;
select throws_ok($$select public.answer_company_invite((select v from t where k = 'inv_a'), true)$$, 'P0002', null,
  'an invitation works only for its own address');
select ok(not public.withdraw_company_invite((select v from t where k = 'inv_a')),
  'another company cannot withdraw it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal2');
set local role authenticated;
select is(public.my_workspace() -> 'invites' -> 0 ->> 'company', 'Example Robotics',
  'an invited person sees who invited them');
select is(public.answer_company_invite((select v from t where k = 'inv_a'), true), (select v from t where k = 'a'),
  'and joins');
select throws_ok($$select public.answer_company_invite((select v from t where k = 'inv_a'), true)$$, 'P0002', null,
  'an invitation works once');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004803', 'aal1');
set local role authenticated;
select lives_ok($$select public.answer_company_invite((select v from t where k = 'inv_c'), true)$$, 'a contributor joins');
reset role;
select is((select count(*) from marketplace.company_invites where company_id is not null), 0::bigint,
  'answered invitations are deleted');

-- A contributor reads and changes nothing
select pg_temp.act_as('00000000-0000-4000-8000-000000004803', 'aal2');
set local role authenticated;
select is(public.company_workspace((select v from t where k = 'a')) ->> 'role', 'contributor',
  'a contributor reads the company');
select is(jsonb_array_length(public.company_workspace((select v from t where k = 'a')) -> 'members'), 3,
  'and its members');
select ok(public.company_workspace((select v from t where k = 'a')) -> 'invites' = 'null'::jsonb and public.company_workspace((select v from t where k = 'a')) -> 'history' = 'null'::jsonb,
  'but not invitations or history');
select is((select count(*) from marketplace.audit_events), 0::bigint,
  'the log is closed to a contributor');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 1, 'X Ltd', '', '', '', '', '', '', 'GB', '')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'a contributor cannot change the profile');
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'x4899@example.test', 'contributor')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or invite');
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004803', 'owner')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or promote themselves');
select throws_ok($$select public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004802')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or remove anyone');
select throws_ok($$select public.delete_company((select v from t where k = 'a'), 'Example Robotics')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or delete the company');
select throws_ok($$insert into marketplace.company_members (company_id, user_id, role) select id, auth.uid(), 'owner' from marketplace.companies$$, '42501', null,
  'and cannot write to the tables');
select throws_ok($$update marketplace.companies set name = 'Mine'$$, '42501', null,
  'in any way');
reset role;

-- An admin edits the profile and manages contributors, not admins or owners
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal2');
set local role authenticated;
select is(public.update_company((select v from t where k = 'a'), 1, 'Example Robotics', 'Example Robotics Ltd', '01234567', 'Arms for small workshops.', E'First line.\r\nSecond line.', 'https://example.test/about', 'Sales@Example.test', 'GB', 'Leeds'), 2,
  'an admin changes the profile');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 1, 'Example Robotics', '', '', '', '', '', '', 'GB', '')$$, 'P0001', $m$stale: somebody else has changed this since you opened it$m$,
  'an out-of-date form does not overwrite it');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Example Robotics', '', '', '', '', 'http://example.test', '', 'GB', '')$$, '22023', $m$invalid_website_url: enter an address that starts with https://$m$,
  'this website address is refused: http://example.test');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Example Robotics', '', '', '', '', 'https://user@example.test', '', 'GB', '')$$, '22023', $m$invalid_website_url: enter an address that starts with https://$m$,
  'this website address is refused: https://user@example.test');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Example Robotics', '', '', '', '', 'https://localhost', '', 'GB', '')$$, '22023', $m$invalid_website_url: enter an address that starts with https://$m$,
  'this website address is refused: https://localhost');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Example Robotics', '', '', '', '', 'javascript:alert(1)', '', 'GB', '')$$, '22023', $m$invalid_website_url: enter an address that starts with https://$m$,
  'this website address is refused: javascript:alert(1)');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Example Robotics', '', '', '', '', 'https://example.test/"x', '', 'GB', '')$$, '22023', $m$invalid_website_url: enter an address that starts with https://$m$,
  'this website address is refused: https://example.test/quote x');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Example Robotics', '', '', '', repeat('x', 4001), '', '', 'GB', '')$$, '22023', null,
  'a long description is refused');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Example Robotics', '', '', '', '', '', 'nobody', 'GB', '')$$, '22023', null,
  'a contact address is checked');
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'late4809@example.test', 'admin')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'an admin cannot invite an admin');
select lives_ok($$select public.invite_company_member((select v from t where k = 'a'), 'late4809@example.test', 'contributor')$$, 'but can invite a contributor');
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004803', 'admin')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'an admin cannot change roles');
select throws_ok($$select public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or remove an owner');
select throws_ok($$select public.delete_company((select v from t where k = 'a'), 'Example Robotics')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or delete the company');
select ok((select count(*) from marketplace.audit_events where company_id = (select v from t where k = 'a')) > 0 and (select count(*) from marketplace.audit_events where company_id is distinct from (select v from t where k = 'a')) = 0,
  'an admin reads their own companys log and no other');
reset role;
select is((select description || '|' || contact_email from marketplace.companies where id = (select v from t where k = 'a')), E'First line.\nSecond line.|sales@example.test',
  'line breaks are kept and the address is tidied');

-- Another company sees and changes nothing
select pg_temp.act_as('00000000-0000-4000-8000-000000004804', 'aal2');
set local role authenticated;
select is((select string_agg(name, ',') from marketplace.companies), 'Rival Robotics',
  'an owner sees only their own company');
select is((select count(*) from marketplace.company_members), 1::bigint,
  'and only its members');
select is((select count(*) from marketplace.audit_events where company_id = (select v from t where k = 'a')), 0::bigint,
  'and only its log');
select throws_ok($$select public.company_workspace((select v from t where k = 'a'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'the owner of one company cannot read another');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Taken', '', '', '', '', '', '', 'GB', '')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'the owner of one company cannot change another');
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'x4899@example.test', 'contributor')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'the owner of one company cannot invite to another');
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004803', 'admin')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'the owner of one company cannot change roles in another');
select throws_ok($$select public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004803')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'the owner of one company cannot remove members from another');
select throws_ok($$select public.delete_company((select v from t where k = 'a'), 'Example Robotics')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'the owner of one company cannot delete another');
select throws_ok($$select public.company_workspace('00000000-0000-4000-8000-000000004899')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'and a company that does not exist gives the same answer');
reset role;

-- Staff: a moderator reads companies but changes nothing; others read nothing
select pg_temp.act_as('00000000-0000-4000-8000-000000004805', 'aal2');
set local role authenticated;
select is((select count(*) from marketplace.companies), 2::bigint,
  'a moderator reads companies');
select is((select count(*) from marketplace.company_members), 0::bigint,
  'but not their members');
select throws_ok($$select public.update_company((select v from t where k = 'a'), 2, 'Taken', '', '', '', '', '', '', 'GB', '')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'and cannot change one');
select ok(util.can_review_company((select v from t where k = 'a'), 'marketplace_moderation'),
  'a moderator may review a company');
reset role;
insert into marketplace.company_members (company_id, user_id, role) values ((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004805', 'contributor');
select pg_temp.act_as('00000000-0000-4000-8000-000000004805', 'aal2');
set local role authenticated;
select ok(not util.can_review_company((select v from t where k = 'a'), 'marketplace_moderation') and util.can_review_company((select v from t where k = 'b'), 'marketplace_moderation'),
  'but not one they belong to');
select is((select count(*) from marketplace.audit_events where company_id = (select v from t where k = 'a')), 0::bigint,
  'nor read its log');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004805', 'aal1');
set local role authenticated;
select is((select string_agg(name, ',') from marketplace.companies), 'Example Robotics',
  'without the authenticator app only their own company is left');
reset role;
delete from marketplace.company_members where user_id = '00000000-0000-4000-8000-000000004805';
select pg_temp.act_as('00000000-0000-4000-8000-000000004806', 'aal2');
set local role authenticated;
select is((select count(*) from marketplace.companies), 0::bigint,
  'a staff admin without the capability reads none');
select throws_ok($$select public.company_workspace((select v from t where k = 'a'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'through the functions either');
reset role;

-- Roles, and the last owner
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal1');
set local role authenticated;
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004803', 'admin')$$, '42501', $m$mfa_required: use your authenticator app first$m$,
  'changing a role needs the authenticator app');
select throws_ok($$select public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004802')$$, '42501', $m$mfa_required: use your authenticator app first$m$,
  'so does removing an admin');
select throws_ok($$select public.delete_company((select v from t where k = 'a'), 'Example Robotics')$$, '42501', $m$mfa_required: use your authenticator app first$m$,
  'and deleting the company');
select throws_ok($$select public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801')$$, 'P0001', $m$last_owner: a company needs an owner$m$,
  'the only owner cannot leave');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801', 'admin')$$, 'P0001', $m$last_owner: a company needs an owner$m$,
  'or step down');
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004804', 'admin')$$, 'P0002', null,
  'someone outside the company has no role to change');
select ok(public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004802', 'owner'),
  'an owner appoints a second owner');
select ok(not public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004802', 'owner'),
  'doing it again changes nothing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal1');
set local role authenticated;
select throws_ok($$select public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801')$$, '42501', $m$mfa_required: use your authenticator app first$m$,
  'an owner needs the authenticator app to leave');
reset role;
update account.users set status = 'suspended' where id = '00000000-0000-4000-8000-000000004802';
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801', 'admin')$$, 'P0001', $m$last_owner: a company needs an owner$m$,
  'an owner who cannot sign in does not count');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal2');
set local role authenticated;
select throws_ok($$select public.company_workspace((select v from t where k = 'a'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'and a suspended account has no company rights');
reset role;
update account.users set status = 'active' where id = '00000000-0000-4000-8000-000000004802';
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select ok(public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801', 'admin'),
  'then the first owner can step down');
select throws_ok($$select public.change_company_role((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801', 'owner')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'and cannot take it back');
select ok(public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004803'),
  'an admin removes a contributor');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004803', 'aal2');
set local role authenticated;
select is(public.my_workspace() ->> 'open', 'false',
  'who has no access any more');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal2');
set local role authenticated;
select is((select count(*) from jsonb_array_elements(public.company_workspace((select v from t where k = 'a')) -> 'history') h where h ->> 'event' = 'member_removed' and h ->> 'from' = 'contributor' and h ->> 'subject' is null), 1::bigint,
  'and is not named in the history');
reset role;

-- Invitations: expired, withdrawn, declined
insert into t select 'inv_l', id from marketplace.company_invites where email = 'late4809@example.test';
update marketplace.company_invites set created_at = now() - interval '15 days', expires_at = now() - interval '1 day' where email = 'late4809@example.test';
select pg_temp.act_as('00000000-0000-4000-8000-000000004809', 'aal2');
set local role authenticated;
select is(public.my_workspace() ->> 'open', 'false',
  'an expired invitation opens nothing');
select throws_ok($$select public.answer_company_invite((select v from t where k = 'inv_l'), true)$$, '42501', null,
  'and cannot be accepted');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal2');
set local role authenticated;
select public.invite_company_member((select v from t where k = 'a'), 'other4899@example.test', 'contributor');
reset role;
select is((select count(*) from marketplace.company_invites where email = 'late4809@example.test'), 0::bigint,
  'the next invitation clears expired ones');
insert into t select 'inv_o', id from marketplace.company_invites where email = 'other4899@example.test';
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal2');
set local role authenticated;
select ok(public.withdraw_company_invite((select v from t where k = 'inv_o')),
  'an invitation can be withdrawn');
select public.invite_company_member((select v from t where k = 'a'), 'late4809@example.test', 'admin');
reset role;
insert into t select 'inv_m', id from marketplace.company_invites where email = 'late4809@example.test';
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal1');
set local role authenticated;
select throws_ok($$select public.withdraw_company_invite((select v from t where k = 'inv_m'))$$, '42501', $m$mfa_required: use your authenticator app first$m$,
  'withdrawing an invitation for an admin needs the authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select throws_ok($$select public.withdraw_company_invite((select v from t where k = 'inv_m'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'an admin cannot withdraw an invitation for an admin');
select throws_ok($$select public.invite_company_member((select v from t where k = 'a'), 'late4809@example.test', 'contributor')$$, '42501', null,
  'or replace it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004809', 'aal2');
set local role authenticated;
select is(public.answer_company_invite((select v from t where k = 'inv_m'), false), null::uuid,
  'an invitation can be declined');
select is(public.my_workspace() ->> 'open', 'false',
  'and is gone');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004806', 'aal2');
set local role authenticated;
select lives_ok($$select public.admin_invite_company('late4809@example.test')$$, 'a staff admin invites someone to set up a company');
select is(jsonb_array_length(public.admin_company_invites() -> 'invites'), 2,
  'and sees the open invitations');
reset role;
insert into t select 'inv_f', id from marketplace.company_invites where email = 'late4809@example.test';
select pg_temp.act_as('00000000-0000-4000-8000-000000004809', 'aal2');
set local role authenticated;
select throws_ok($$select public.answer_company_invite((select v from t where k = 'inv_f'), true)$$, 'P0002', null,
  'such an invitation is used by setting up a company, not by joining one');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004806', 'aal2');
set local role authenticated;
select ok(public.admin_withdraw_company_invite((select v from t where k = 'inv_f')),
  'and can be withdrawn');
reset role;
select ok(not exists (select 1 from marketplace.audit_events e where to_jsonb(e)::text ~ '@|Robotics'),
  'the log holds no address and no company name');
select ok(not exists (select 1 from editorial.change_events e where to_jsonb(e)::text ~ 'Example Robotics|4809@'),
  'and neither does the permanent change log');

-- Switching off closes everything and loses nothing; export still works
select pg_temp.act_as('00000000-0000-4000-8000-000000004806', 'aal2');
set local role authenticated;
select public.admin_set_marketplace_mode('off', 'Closing the preview');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004802', 'aal2');
set local role authenticated;
select is(public.my_workspace(), '{"open": false}'::jsonb,
  'switched off, a member finds the workspace closed');
select throws_ok($$select public.company_workspace((select v from t where k = 'a'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'and cannot read the company');
select is((select count(*) from marketplace.companies), 0::bigint,
  'not even directly');
select is(public.export_my_data() -> 'companies' -> 0 ->> 'company', 'Example Robotics',
  'their data export still lists it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004804', 'aal2');
set local role authenticated;
insert into x select public.export_my_data();
select ok((select jsonb_array_length(d -> 'companies') = 1 and jsonb_array_length(d -> 'company_activity') = 1 and d::text !~ 'Example Robotics' from x),
  'an export holds the person''s own company and actions only');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004805', 'aal2');
set local role authenticated;
select ok((select count(*) from marketplace.companies) = 0 and (select count(*) from marketplace.audit_events) = 0,
  'switched off, staff read nothing either');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.company_invites (company_id, email, role, created_at, expires_at) values ((select v from t where k = 'a'), 'old4899@example.test', 'contributor', now() - interval '15 days', now() - interval '1 day');
select is(marketplace.purge_expired_invites(), 1,
  'the nightly job deletes expired invitations while it is off');
select is((select string_agg(email, ',') from marketplace.company_invites), 'unconfirmed4808@example.test',
  'and leaves the others');

-- Erasing accounts
select set_config('request.jwt.claims', '', true);
insert into marketplace.company_invites (company_id, email, role) values ((select v from t where k = 'a'), 'late4809@example.test', 'contributor');
select ok(account.erase_account('00000000-0000-4000-8000-000000004802'),
  'the only owner of a company can be erased');
select is((select status || coalesce(contact_email, '/none') from marketplace.companies where id = (select v from t where k = 'a')), 'no_owner/none',
  'the company closes and its contact address goes');
select is((select count(*) from marketplace.company_invites where company_id = (select v from t where k = 'a')), 0::bigint,
  'with its invitations');
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select is(public.my_workspace() -> 'companies' -> 0 ->> 'status', 'no_owner',
  'a remaining member sees that it is closed');
select throws_ok($$select public.company_workspace((select v from t where k = 'a'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'and cannot use it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004807', 'aal2');
set local role authenticated;
select throws_ok($$select public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004807')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'someone who does not belong to it cannot leave it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal2');
set local role authenticated;
select ok(public.remove_company_member((select v from t where k = 'a'), '00000000-0000-4000-8000-000000004801'),
  'but can leave it');
reset role;
select is((select count(*) from marketplace.companies where id = (select v from t where k = 'a')), 0::bigint,
  'and the last to leave deletes it');
select set_config('request.jwt.claims', '', true);
select ok(account.erase_account('00000000-0000-4000-8000-000000004804'),
  'the only member of a company can be erased');
select is((select count(*) from marketplace.companies where id = (select v from t where k = 'b')), 0::bigint,
  'and the company is deleted');
select is((select count(*) from marketplace.audit_events where company_id = (select v from t where k = 'b') and event = 'company_deleted'), 1::bigint,
  'the log says so');
select ok(account.erase_account('00000000-0000-4000-8000-000000004808'),
  'an invited person can be erased');
select is((select count(*) from marketplace.company_invites where email = 'unconfirmed4808@example.test'), 0::bigint,
  'and their address goes with them');
select is((select count(*) from marketplace.audit_events where actor_id in ('00000000-0000-4000-8000-000000004802', '00000000-0000-4000-8000-000000004804') or subject_user_id in ('00000000-0000-4000-8000-000000004802', '00000000-0000-4000-8000-000000004804')), 0::bigint,
  'erased accounts are unlinked from the log');

-- Open to everyone (only a migration can do this today): no invitation needed, five companies at most; deleting one
update editorial.policy_parameters set value_json = '"on"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000004807', 'aal2');
set local role authenticated;
select public.create_company('Company ' || n, 'GB') from generate_series(1, 5) n;
select throws_ok($$select public.create_company('Company 6', 'GB')$$, 'P0001', null,
  'a person can own five companies');
select throws_ok($$select public.delete_company((select id from marketplace.companies where name = 'Company 1'), 'Company')$$, '22023', null,
  'deleting needs the exact name');
select ok(public.delete_company((select id from marketplace.companies where name = 'Company 1'), 'Company 1'),
  'an owner deletes a company');
select is(jsonb_array_length(public.my_workspace() -> 'companies'), 4,
  'and it is gone');
reset role;

select * from finish();
rollback;
