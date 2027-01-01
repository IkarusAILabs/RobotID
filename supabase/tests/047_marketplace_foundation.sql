-- The marketplace switch, the staff check and the log (ADR-018, ADR-019): closed unless an admin at
-- aal2 opens the preview, never open to everyone yet, and a log that holds no personal data.
-- Admin AD ...4701; reader L ...4702; moderator M ...4703; evidence reviewer V ...4704; editor E ...4705
begin;
create extension if not exists pgtap with schema extensions;

select plan(37);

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
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000004701', 'admin4701@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004702', 'reader4702@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004703', 'moderator4703@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004704', 'reviewer4704@example.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004705', 'editor4705@example.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000004701', 'admin', '{}', '00000000-0000-4000-8000-000000004701'),
  ('00000000-0000-4000-8000-000000004703', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000004701'),
  ('00000000-0000-4000-8000-000000004704', 'editor', '{evidence_review}', '00000000-0000-4000-8000-000000004701'),
  ('00000000-0000-4000-8000-000000004705', 'editor', '{policy_review}', '00000000-0000-4000-8000-000000004701');

-- 1-5: the schema and the setting fail closed
select ok(not has_schema_privilege('anon', 'marketplace', 'usage'), 'visitors have no access to the schema');
select is(marketplace.mode(), 'off', 'the marketplace is off');
delete from editorial.policy_parameters where key = 'marketplace_mode';
select is(marketplace.mode(), 'off', 'a missing setting means off');
insert into editorial.policy_parameters (key, value_json, rationale, source_ref)
values ('marketplace_mode', '"off"', 'test setting', 'test');
select throws_ok($$update editorial.policy_parameters set value_json = '"open"' where key = 'marketplace_mode'$$,
  '23514', null, 'an unknown mode is refused');
select ok(not has_function_privilege('anon', 'marketplace.mode()', 'execute')
          and not has_function_privilege('authenticated', 'marketplace.mode()', 'execute')
          and not has_function_privilege('authenticated', 'marketplace.record_event(text, uuid, uuid, text, text)', 'execute'),
  'nobody can call the inner functions, so nobody can write to the log directly');

-- 6-13: only an admin with a verified authenticator can read or change it
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.admin_marketplace()$$, '42501', null, 'a visitor cannot read the setting');
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason')$$, '42501', null,
  'a visitor cannot change it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004702');
set local role authenticated;
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason')$$, '42501', null,
  'a reader cannot change it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004703');
set local role authenticated;
select throws_ok($$select public.admin_marketplace()$$, '42501', null, 'a moderator cannot read it');
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason')$$, '42501', null,
  'a moderator cannot change it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004701', 'aal1');
set local role authenticated;
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'a long enough reason')$$, '42501',
  'mfa_required: admin actions need a session verified with MFA (aal2)', 'nor an admin who has not used the authenticator');
reset role;
select is(marketplace.mode(), 'off', 'the mode has not moved');
select is((select count(*) from marketplace.audit_events), 0::bigint, 'and nothing is logged');

-- 14-22: changing it
select pg_temp.act_as('00000000-0000-4000-8000-000000004701');
set local role authenticated;
select throws_ok($$select public.admin_set_marketplace_mode('preview', 'short')$$, '22023', null, 'a change needs a reason');
select throws_ok($$select public.admin_set_marketplace_mode('open', 'a long enough reason')$$, '22023', null,
  'an unknown mode is refused here too');
select throws_ok($$select public.admin_set_marketplace_mode('on', 'a long enough reason')$$, 'P0001',
  'not_ready: the marketplace cannot be opened to everyone yet', 'it cannot be opened to everyone yet');
select is(public.admin_set_marketplace_mode('preview', 'Trying the preview', 'team'), 'preview', 'an admin can open the preview');
select is(public.admin_marketplace() ->> 'reason', 'Trying the preview', 'and sees the reason');
select public.admin_set_marketplace_mode('preview', 'The same mode again', 'team');
select is((select count(*) from marketplace.audit_events), 0::bigint, 'an admin without the capability cannot read the log');
reset role;
select is((select count(*) from marketplace.audit_events), 1::bigint, 'setting the same mode again is not a second event');
select is((select from_code || ' to ' || to_code from marketplace.audit_events where event = 'mode_changed'),
  'off to preview', 'the log says what changed');
select is((select actor_id from marketplace.audit_events where event = 'mode_changed'),
  '00000000-0000-4000-8000-000000004701'::uuid, 'and who changed it');

-- 23-30: the staff check needs the capability and the authenticator app
select pg_temp.act_as('00000000-0000-4000-8000-000000004703');
set local role authenticated;
select ok(util.has_marketplace_capability('marketplace_moderation'), 'a moderator passes the check');
select ok(not util.has_marketplace_capability('evidence_review'), 'but is not an evidence reviewer');
select is((select count(*) from marketplace.audit_events), 1::bigint, 'a moderator reads the log');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004703', 'aal1');
set local role authenticated;
select ok(not util.has_marketplace_capability('marketplace_moderation'), 'not without the authenticator app');
select is((select count(*) from marketplace.audit_events), 0::bigint, 'and then reads nothing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004704');
set local role authenticated;
select is((select count(*) from marketplace.audit_events), 1::bigint, 'an evidence reviewer reads the log');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004705');
set local role authenticated;
select ok(not util.has_marketplace_capability('policy_review')
          and (select count(*) from marketplace.audit_events) = 0, 'another capability gives nothing here');
reset role;
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000004703');
set local role authenticated;
select ok(not util.has_marketplace_capability('marketplace_moderation')
          and (select count(*) from marketplace.audit_events) = 0, 'switched off, it is closed to a moderator too');
reset role;

-- 31-37: the log
select set_config('request.jwt.claims', '', true);
select throws_ok($$update marketplace.audit_events set to_code = 'off'$$, 'P0001', null, 'an event cannot be changed');
select throws_ok($$delete from marketplace.audit_events$$, 'P0001', null, 'or removed');
select throws_ok($$truncate marketplace.audit_events$$, 'P0001', null, 'or cleared');
select throws_ok($$select marketplace.record_event('mode_changed', null, null, 'Jo Smith', null)$$, '23514', null,
  'only short codes fit, not a name');
select throws_ok($$select marketplace.record_event('anything', null, null, null, null)$$, '23514', null,
  'only known events are accepted');
select pg_temp.act_as('00000000-0000-4000-8000-000000004702');
select marketplace.record_event('mode_changed', null, '00000000-0000-4000-8000-000000004702', 'off', 'off');
select set_config('request.jwt.claims', '', true);
select ok(account.erase_account('00000000-0000-4000-8000-000000004702'), 'an account in the log can be erased');
select is((select count(*) from marketplace.audit_events
            where from_code = 'off' and to_code = 'off' and actor_id is null and subject_user_id is null), 1::bigint,
  'the event stays without the account');

select * from finish();
rollback;
