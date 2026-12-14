-- Data-rights queue (AUTH-08) and explicit erasure (PRF-05): who can see and act, deadlines,
-- overdue flags, forward-only status, extensions, audit without free text, erasure on request.
-- Admin AD ...1901; editor E ...1903; readers L ...1902, M ...1904
begin;
create extension if not exists pgtap with schema extensions;

select plan(23);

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

create or replace function pg_temp.act_as(p_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    case when p_id is null then '{"role":"anon"}'
         else json_build_object('sub', p_id::text, 'role', 'authenticated', 'aal', 'aal2')::text end,
    true);
end;
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000001901');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001903');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001902');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001904');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000001901', 'admin', '{}', '00000000-0000-4000-8000-000000001901'),
  ('00000000-0000-4000-8000-000000001903', 'editor', '{}', '00000000-0000-4000-8000-000000001903');

create temp table t (k text primary key, v jsonb) on commit drop;
grant select, insert on t to authenticated, anon;

-- 1-4: explicit erasure request
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.request_erasure()$$, '42501', null, 'visitors cannot request erasure');
select public.submit_dp_complaint('A visitor complaint about my data', 'visitor@example.test');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001902');
set local role authenticated;
insert into t select 'ref', to_jsonb(public.request_erasure());
select ok((select v #>> '{}' from t where k = 'ref') ~ '^DP-[0-9A-F]{12}$', 'a reader gets a reference');
select is(public.request_erasure(), (select v #>> '{}' from t where k = 'ref'), 'asking again returns the same request');
select public.cancel_pending_deletion();
reset role;
select is((select status from account.data_subject_requests
            where reference = (select v #>> '{}' from t where k = 'ref')), 'acknowledged',
  'signing in does not cancel an explicit request');

-- 5-8: only admins see the queue
select pg_temp.act_as('00000000-0000-4000-8000-000000001903');
set local role authenticated;
select throws_ok($$select public.admin_dp_requests('requests')$$, '42501', null, 'an editor cannot see the queue');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001904');
set local role authenticated;
select throws_ok($$select public.admin_dp_requests('complaints')$$, '42501', null, 'a reader cannot see the queue');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001901');
set local role authenticated;
select ok(public.admin_dp_requests('requests')::text like '%' || (select v #>> '{}' from t where k = 'ref') || '%',
  'the admin sees the erasure request');
select ok(public.admin_dp_requests('complaints')::text like '%A visitor complaint about my data%',
  'the admin sees complaint text');

-- 9-11: logging requests received by email or post
insert into t select 'logged', to_jsonb(public.admin_log_dp_request('complaint', 'email', current_date - 3,
  'Complaint received by email', 'writer@example.test'));
select is((select acknowledge_by - requested_at from account.data_subject_requests
            where reference = (select v #>> '{}' from t where k = 'logged')), interval '30 days',
  'a logged complaint must be acknowledged within 30 days of receipt');
select throws_ok($$select public.admin_log_dp_request('erasure', 'post', current_date, 'free text')$$, '22023', null,
  'requests other than complaints carry no free text');
select throws_ok($$select public.admin_log_dp_request('complaint', 'email', current_date + 1, 'x')$$, '22023', null,
  'a future receipt date is refused');

-- 12-16: forward-only status, outcomes, extensions
insert into t select 'logged_id', to_jsonb(id) from account.data_subject_requests
 where reference = (select v #>> '{}' from t where k = 'logged');
select public.admin_update_dp_request(((select v #>> '{}' from t where k = 'logged_id'))::uuid, 'acknowledged');
select isnt((select acknowledged_at from account.data_subject_requests
              where reference = (select v #>> '{}' from t where k = 'logged')), null, 'acknowledging records the time');
select throws_ok($$select public.admin_update_dp_request(((select v #>> '{}' from t where k = 'logged_id'))::uuid, 'received')$$,
  '22023', null, 'a request cannot move backwards');
select throws_ok($$select public.admin_update_dp_request(((select v #>> '{}' from t where k = 'logged_id'))::uuid, 'closed')$$,
  '22023', null, 'closing needs an outcome');
select throws_ok($$select public.admin_update_dp_request(((select v #>> '{}' from t where k = 'logged_id'))::uuid,
    'in_progress', null, current_date + 50, 'complex')$$, '22023', null, 'complaints cannot be extended');
insert into t select 'erasure_id', to_jsonb(id) from account.data_subject_requests
 where reference = (select v #>> '{}' from t where k = 'ref');
select public.admin_update_dp_request(((select v #>> '{}' from t where k = 'erasure_id'))::uuid, 'in_progress', null,
  current_date + 50, 'Several systems to check');
select ok((select (x ->> 'due_by')::timestamptz > now() + interval '45 days'
             from jsonb_array_elements(public.admin_dp_requests('requests')) x
            where x ->> 'reference' = (select v #>> '{}' from t where k = 'ref')),
  'an extension moves the deadline');
reset role;

-- 17: the audit log holds status changes but no free text
select ok(exists (select 1 from editorial.change_events c
                   where c.table_name = 'data_subject_requests'
                     and c.row_id = ((select v #>> '{}' from t where k = 'logged_id'))::uuid)
          and not exists (select 1 from editorial.change_events c
                           where c.table_name = 'data_subject_requests'
                             and (coalesce(c.old_values_json::text, '') || coalesce(c.new_values_json::text, ''))
                                 ~ 'Complaint received by email|writer@example'),
  'changes are audited without complaint text or contact addresses');

-- 18: overdue acknowledgement flag
insert into account.data_subject_requests (kind, channel, status, requested_at, acknowledge_by, due_by, details)
values ('complaint', 'web_form', 'received', now() - interval '40 days', now() - interval '10 days',
        now() - interval '9 days', 'An old unacknowledged complaint');
select pg_temp.act_as('00000000-0000-4000-8000-000000001901');
set local role authenticated;
select ok((select (x ->> 'ack_overdue')::boolean and (x ->> 'overdue')::boolean
             from jsonb_array_elements(public.admin_dp_requests('complaints')) x
            where x ->> 'details' = 'An old unacknowledged complaint'),
  'an unacknowledged complaint past its deadline is flagged');

-- 19-23: erasure on request
select ok(public.admin_erase_on_request(((select v #>> '{}' from t where k = 'erasure_id'))::uuid),
  'the admin erases the account on request');
reset role;
select is((select count(*) from account.users where id = '00000000-0000-4000-8000-000000001902'), 0::bigint,
  'the account is gone');
select is((select status from account.data_subject_requests where id = ((select v #>> '{}' from t where k = 'erasure_id'))::uuid),
  'closed', 'the request is closed');
select pg_temp.act_as('00000000-0000-4000-8000-000000001901');
set local role authenticated;
select throws_ok($$select public.admin_erase_on_request(((select v #>> '{}' from t where k = 'erasure_id'))::uuid)$$,
  'P0002', null, 'a closed request cannot be erased again');
insert into t select 'staff_ref', to_jsonb(public.admin_log_dp_request('erasure', 'email', current_date, null, null,
  replace('00000000-0000-4000-8000-000000001903', '-', '') || '@example.test'));
insert into t select 'staff_id', to_jsonb(id) from account.data_subject_requests
 where reference = (select v #>> '{}' from t where k = 'staff_ref');
select throws_ok($$select public.admin_erase_on_request(((select v #>> '{}' from t where k = 'staff_id'))::uuid)$$,
  '42501', null, 'staff accounts are offboarded, not erased on request');
reset role;

select * from finish();
rollback;
