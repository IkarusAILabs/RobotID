-- Retention: proposed periods, a clean-up that stays off until approved, what it removes and keeps,
-- account deletions that fail one at a time, and the watch that notices.
-- Admin A ...4701; editor E ...4702; readers L1 ...4703, L2 ...4704; former staff F ...4705
begin;
create extension if not exists pgtap with schema extensions;

select plan(44);

create or replace function pg_temp.mk_user(p_id uuid)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, raw_user_meta_data)
  values (p_id, replace(p_id::text, '-', '') || '@example.test',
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
select pg_temp.mk_user(('00000000-0000-4000-8000-00000000470' || g)::uuid) from generate_series(1, 5) g;
insert into editorial.staff_roles (user_id, role, capabilities, granted_by, revoked_at, revoked_by) values
  ('00000000-0000-4000-8000-000000004701', 'admin', '{}', '00000000-0000-4000-8000-000000004701', null, null),
  ('00000000-0000-4000-8000-000000004702', 'editor', '{}', '00000000-0000-4000-8000-000000004701', null, null),
  ('00000000-0000-4000-8000-000000004705', 'editor', '{}', '00000000-0000-4000-8000-000000004701', now(),
   '00000000-0000-4000-8000-000000004701');

-- One old and one recent row of each kind. "Old" is past every proposed period.
insert into account.age_screen_records (id, outcome, screen_version, terms_version, screened_at) values
  ('00000000-0000-4000-8000-000000004710', 'not_passed', 'v1', 't1', now() - interval '31 days'),
  ('00000000-0000-4000-8000-000000004711', 'not_passed', 'v1', 't1', now() - interval '29 days');
insert into account.registration_invites (id, email, created_at, expires_at) values
  ('00000000-0000-4000-8000-000000004712', 'old-047@example.test', now() - interval '60 days', now() - interval '46 days'),
  ('00000000-0000-4000-8000-000000004713', 'new-047@example.test', now() - interval '20 days', now() - interval '6 days');
insert into auth.audit_log_entries (instance_id, id, payload, created_at, ip_address) values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000004714', '{"actor_username": "old-047@example.test"}', now() - interval '91 days', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000004715', '{"actor_username": "new-047@example.test"}', now() - interval '89 days', '');
insert into ops.job_runs (id, job_name, started_at, ended_at, status) values
  ('00000000-0000-4000-8000-000000004716', 'old-047', now() - interval '91 days', now() - interval '91 days', 'succeeded');
insert into editorial.error_reports (id, body, status, handled_at, handled_note) values
  ('00000000-0000-4000-8000-000000004717', 'An old report, answered.', 'actioned', now() - interval '13 months', 'Done'),
  ('00000000-0000-4000-8000-000000004718', 'A recent report, answered.', 'actioned', now() - interval '11 months', 'Done'),
  ('00000000-0000-4000-8000-000000004719', 'A report nobody has answered.', 'new', null, null);
insert into account.data_subject_requests
  (id, kind, channel, status, requested_at, acknowledge_by, due_by, completed_at, contact_email, details, outcome_note) values
  ('00000000-0000-4000-8000-000000004720', 'complaint', 'web_form', 'closed', now() - interval '14 months',
   now() - interval '13 months', now() - interval '13 months', now() - interval '13 months', 'old-047@example.test', 'Old complaint', 'Answered'),
  ('00000000-0000-4000-8000-000000004721', 'complaint', 'web_form', 'responded', now() - interval '14 months',
   now() - interval '13 months', now() - interval '13 months', null, 'open-047@example.test', 'Open complaint', 'Waiting'),
  ('00000000-0000-4000-8000-000000004722', 'complaint', 'web_form', 'closed', now() - interval '74 months',
   now() - interval '73 months', now() - interval '73 months', now() - interval '73 months', null, null, null);

-- 1-7: off until a person approves
select is(ops.retention_setting() -> 'enabled', 'false'::jsonb, 'the clean-up is off');
select is(ops.retention_setting() ->> 'approved_by', null, 'and nobody has approved the periods');
select is(ops.purge_expired(), 0, 'while it is off the job removes nothing');
select is((select count(*) from account.age_screen_records where id = '00000000-0000-4000-8000-000000004710'), 1::bigint,
  'the old rows are still there');
select throws_ok($$update editorial.policy_parameters set value_json = value_json || '{"enabled": true}' where key = 'retention'$$,
  '23514', null, 'the table itself refuses to switch it on without an approval');
select throws_ok($$update editorial.policy_parameters set value_json = '{"enabled": true}' where key = 'retention'$$,
  '23514', null, 'or without periods');
select throws_ok($$update editorial.policy_parameters set value_json = '{}' where key = 'retention'$$,
  '23514', null, 'or an empty setting');

-- 8-13: who may change it
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.admin_retention()$$, '42501', null, 'a visitor cannot read the settings');
select ok(public.maintenance_state() in ('ok', 'attention'), 'but may learn whether maintenance needs attention, and no more');
select throws_ok($$select ops.purge_expired()$$, '42501', null, 'or run the clean-up');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004702');
set local role authenticated;
select throws_ok($$select public.admin_retention()$$, '42501', null, 'an editor cannot read them');
select throws_ok($$select public.admin_set_retention_enabled(true, 'Editors should not do this')$$, '42501', null, 'or switch it on');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004701', 'aal1');
set local role authenticated;
select throws_ok($$select public.admin_approve_retention('Someone', 'No second factor was used')$$, '42501', null,
  'an admin needs the second factor');
reset role;

-- 14-25: an admin sets, approves and switches on, in that order
select pg_temp.act_as('00000000-0000-4000-8000-000000004701');
set local role authenticated;
select is((select k ->> 'waiting' from jsonb_array_elements(public.admin_retention() -> 'kinds') k where k ->> 'kind' = 'error_report'),
  '1', 'an admin sees how many reports would go before anything is removed');
select is((select count(*) from jsonb_array_elements(public.admin_retention() -> 'kinds') k where k ->> 'waiting' is null), 0::bigint,
  'every kind can be counted, the sign-in log included');
select throws_like($$select public.admin_set_retention_enabled(true, 'Switching on too early')$$, '%approval_required%',
  'it cannot be switched on before an approval');
select throws_like($$select public.admin_approve_retention(' ', 'Nobody is named here')$$, '%approver_required%', 'an approval names someone');
select throws_like($$select public.admin_approve_retention('Test Approver', 'short')$$, '%reason_required%', 'and gives a reason');
select throws_like($$select public.admin_set_retention_periods('{"auth_log": 1}', 'Far too short a period')$$, '%invalid_period%',
  'a missing or too short period is refused');
select lives_ok($$select public.admin_approve_retention('Test Approver', 'Approved in a test')$$, 'an approval is recorded');
select is(public.admin_retention() -> 'enabled', 'false'::jsonb, 'which does not switch it on');
select lives_ok($$select public.admin_set_retention_enabled(true, 'Switched on in a test')$$, 'then it can be switched on');
select lives_ok($$select public.admin_set_retention_periods('{"failed_age_screen": 30, "invitation": 30, "auth_log": 90,
    "job_log": 90, "error_report": 12, "request_text": 12, "request_record": 72,
    "marketplace_report": 12, "marketplace_version": 12, "marketplace_suspension": 12, "marketplace_enquiry": 12,
    "marketplace_document": 12, "marketplace_review": 12, "marketplace_offer": 12, "marketplace_output": 12}', 'The same periods, saved again')$$,
  'saving periods works');
select ok(public.admin_retention() -> 'enabled' = 'false'::jsonb and public.admin_retention() ->> 'approved_by' is null,
  'and withdraws the approval and switches it off');
select public.admin_approve_retention('Test Approver', 'Approved in a test again');
select public.admin_set_retention_enabled(true, 'Switched on in a test again');
reset role;
select is((select count(*) from editorial.change_events where table_name = 'policy_parameters'
             and new_values_json ->> 'key' = 'retention' and actor_id = '00000000-0000-4000-8000-000000004701'), 5::bigint,
  'every change is logged with the admin');

-- 26-34: what it removes and what it keeps
select set_config('request.jwt.claims', '', true);
select ok(ops.purge_expired() >= 7, 'switched on, the job removes what is past its period');
select is((select array_agg(right(id::text, 2) order by id) from account.age_screen_records
            where id::text like '%0000471_'), array['11'], 'the older refused age screen goes, the recent one stays');
select is((select array_agg(email order by email) from account.registration_invites where email like '%-047@example.test'),
  array['new-047@example.test'], 'the older expired invitation goes');
select is((select array_agg(right(id::text, 2)) from auth.audit_log_entries where id::text like '%0000471_'), array['15']::text[],
  'the older sign-in log entry goes, with its email address');
select is((select array_agg(right(id::text, 2) order by id) from editorial.error_reports where id::text like '%0000471_'),
  array['18', '19'], 'the older answered report goes; a report nobody answered stays however old');
select ok((select details is null and contact_email is null and outcome_note is null and status = 'closed'
             from account.data_subject_requests where id = '00000000-0000-4000-8000-000000004720'),
  'a closed complaint loses its text and address, and the record stays');
select ok((select details is not null and contact_email is not null
             from account.data_subject_requests where id = '00000000-0000-4000-8000-000000004721'), 'an open complaint is untouched');
select is((select count(*) from account.data_subject_requests where id = '00000000-0000-4000-8000-000000004722'), 0::bigint,
  'a request closed six years ago goes');
select ok((select c.diff_summary ~ '1 error_report' and to_jsonb(c)::text !~* 'example\.test|complaint'
             from editorial.change_events c where c.schema_name = 'ops' and c.table_name = 'retention'),
  'the log keeps how many of each kind, and nothing about whose');

-- 35-39: deleting accounts
select pg_temp.act_as('00000000-0000-4000-8000-000000004705');
set local role authenticated;
select throws_like($$select public.delete_my_account('DELETE')$$, '%former_staff_account%',
  'a former member of staff is told, not promised an erasure that cannot happen');
reset role;
select set_config('request.jwt.claims', '', true);
update account.users set status = 'pending_deletion', deletion_requested_at = now() - interval '17 days',
       deletion_scheduled_for = now() - interval '3 days'
 where id in ('00000000-0000-4000-8000-000000004703', '00000000-0000-4000-8000-000000004705');
select is((ops.maintenance_problems() ->> 'overdue_accounts')::integer, 2, 'the watch counts accounts that should be gone');
select is(ops.purge_pending_deletions(), 1, 'an account that cannot be erased does not stop the next one');
select is((select array_agg(right(id::text, 1) order by id) from account.users
            where id in ('00000000-0000-4000-8000-000000004703', '00000000-0000-4000-8000-000000004705')), array['5'],
  'the reader is erased and the other account is left whole');
select is((select status || ': ' || error_text from ops.job_runs where job_name = 'purge_pending_deletions'
            order by started_at desc limit 1), 'failed: 1 account(s) could not be erased: 23503', 'and the run says so');

-- 40-44: the watch
select is(ops.maintenance_problems() ->> 'attention', 'true', 'a failed deletion needs attention');
select ok(ops.maintenance_problems()::text !~ '0000470|example', 'the watch never says whose');
update account.users set status = 'active', deletion_requested_at = null, deletion_scheduled_for = null
 where id = '00000000-0000-4000-8000-000000004705';
delete from ops.job_runs where job_name in ('purge_pending_deletions', 'purge_auth_users');
insert into ops.auth_user_deletions (user_id, queued_at) values ('00000000-0000-4000-8000-0000000047ff', now() - interval '2 days');
select is((ops.maintenance_problems() ->> 'stuck_sign_ins')::integer, 1, 'a sign-in record that was not removed is noticed');
select is((select count(*) from jsonb_array_elements(ops.maintenance_problems() -> 'jobs') j where j ->> 'state' = 'late'), 2::bigint,
  'so are jobs that did not run');
select ops.purge_pending_deletions();
select ops.purge_auth_users();
select is(public.maintenance_state(), 'ok', 'once everything has run, nothing needs attention');

select * from finish();
rollback;
