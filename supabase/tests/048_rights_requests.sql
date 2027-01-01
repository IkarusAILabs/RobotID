-- Rights requests: every kind, from the privacy page or logged; free text only where needed; the
-- identity check before an answer or an erasure; owner, how it was answered, history without words.
-- Admin A ...4801; editor E ...4802; reader R ...4803; former staff F ...4804
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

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
select pg_temp.mk_user(('00000000-0000-4000-8000-00000000480' || g)::uuid) from generate_series(1, 4) g;
insert into editorial.staff_roles (user_id, role, capabilities, granted_by, revoked_at, revoked_by) values
  ('00000000-0000-4000-8000-000000004801', 'admin', '{}', '00000000-0000-4000-8000-000000004801', null, null),
  ('00000000-0000-4000-8000-000000004802', 'editor', '{}', '00000000-0000-4000-8000-000000004801', null, null),
  ('00000000-0000-4000-8000-000000004804', 'editor', '{}', '00000000-0000-4000-8000-000000004801', now(),
   '00000000-0000-4000-8000-000000004801');

create temp table t (k text primary key, ref text) on commit drop;
grant select, insert on t to authenticated, anon;
create or replace function pg_temp.id_of(p_k text) returns uuid language sql security definer as $$
  select d.id from account.data_subject_requests d join pg_temp.t on t.ref = d.reference where t.k = p_k;
$$;

-- 1-8: a visitor asks
select pg_temp.act_as(null);
set local role anon;
select throws_like($$select public.submit_rights_request('access')$$, '%contact_email_required%', 'a visitor must say where to reply');
select throws_like($$select public.submit_rights_request('objection', null, 'visitor@example.test')$$, '%request_details_required%',
  'an objection has to say what it is about');
select throws_like($$select public.submit_rights_request('access', 'Some free text here', 'visitor@example.test')$$, '%details_not_needed%',
  'a request for a copy carries no free text');
select throws_like($$select public.submit_rights_request('export', null, 'visitor@example.test')$$, '%invalid_kind%', 'a kind that is not offered is refused');
select throws_like($$select public.submit_rights_request('access', null, 'not an address')$$, '%invalid_contact_email%', 'so is a bad address');
insert into t select 'visitor', public.submit_rights_request('access', null, 'visitor@example.test');
insert into t select 'objection', public.submit_rights_request('objection', 'Ocelot: stop using my report', 'visitor@example.test');
reset role;
select ok((select ref ~ '^DP-[0-9A-F]{12}$' from t where k = 'visitor'), 'the visitor gets a reference');
select is((select kind::text || '/' || identity_status || '/' || status from account.data_subject_requests where id = pg_temp.id_of('visitor')),
  'access/not_checked/received', 'we do not know who a visitor is');
select ok((select due_by between requested_at + interval '27 days' and requested_at + interval '32 days'
             from account.data_subject_requests where id = pg_temp.id_of('visitor')), 'it is due within a month');

-- 9-12: a reader asks
select pg_temp.act_as('00000000-0000-4000-8000-000000004803');
set local role authenticated;
insert into t select 'reader', public.submit_rights_request('rectification', 'Ocelot: my address changed');
insert into t select 'erase', public.submit_rights_request('erasure');
select is(public.request_erasure(), (select ref from t where k = 'erase'), 'an erasure request from the form is the one from the profile');
select throws_ok($$select public.admin_handle_dp_request(pg_temp.id_of('reader'), 'confirmed', 'other')$$, '42501', null,
  'a reader cannot decide their own identity check');
reset role;
select is((select array_agg(distinct identity_status || '/' || identity_method) from account.data_subject_requests
            where id in (pg_temp.id_of('reader'), pg_temp.id_of('erase'))), array['confirmed/signed_in'],
  'a signed-in reader has shown who they are');
insert into account.data_subject_requests (user_id, kind, channel, due_by)
  select '00000000-0000-4000-8000-000000004803', 'access', 'web_form', now() from generate_series(1, 3);
select pg_temp.act_as('00000000-0000-4000-8000-000000004803');
set local role authenticated;
select throws_ok($$select public.submit_rights_request('access')$$, '53400', null, 'at most five requests a day');
reset role;

-- 13-15: who may handle them
select pg_temp.act_as('00000000-0000-4000-8000-000000004802');
set local role authenticated;
select throws_ok($$select public.admin_handle_dp_request(pg_temp.id_of('visitor'), 'asked')$$, '42501', null, 'an editor cannot');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801', 'aal1');
set local role authenticated;
select throws_ok($$select public.admin_handle_dp_request(pg_temp.id_of('visitor'), 'asked')$$, '42501', null, 'an admin needs the second factor');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004801');
set local role authenticated;
select ok(public.admin_dp_requests('requests')::text like '%' || (select ref from t where k = 'visitor') || '%'
          and public.admin_dp_requests('requests')::text like '%' || (select ref from t where k = 'objection') || '%',
  'the admin sees every kind in the queue');

-- 16-26: identity first, then the answer
select throws_like($$select public.admin_update_dp_request(pg_temp.id_of('visitor'), 'responded', 'Sent a copy', null, null, 'contact_address')$$,
  '%identity_not_decided%', 'nothing is answered before the identity check');
select throws_like($$select public.admin_handle_dp_request(pg_temp.id_of('visitor'), 'confirmed')$$, '%identity_method_required%',
  'confirming says how');
select throws_like($$select public.admin_handle_dp_request(pg_temp.id_of('visitor'), 'perhaps')$$, '%invalid_identity%', 'an unknown result is refused');
select public.admin_handle_dp_request(pg_temp.id_of('visitor'), 'asked', null, 'me');
select throws_like($$select public.admin_update_dp_request(pg_temp.id_of('visitor'), 'closed', 'No reply', null, null, 'none')$$,
  '%identity_not_decided%', 'asking is not an answer either');
select public.admin_handle_dp_request(pg_temp.id_of('visitor'), 'confirmed', 'other');
select throws_like($$select public.admin_update_dp_request(pg_temp.id_of('visitor'), 'responded', 'Sent a copy')$$,
  '%response_channel_required%', 'the answer records how it was sent');
select throws_like($$select public.admin_update_dp_request(pg_temp.id_of('visitor'), 'responded', 'Sent a copy', null, null, 'pigeon')$$,
  '%invalid_response_channel%', 'by a known way');
select lives_ok($$select public.admin_update_dp_request(pg_temp.id_of('visitor'), 'responded', 'Ocelot: sent a copy', null, null, 'contact_address')$$,
  'then it can be answered');
reset role;
create temp table shown on commit drop as
  select x from jsonb_array_elements(public.admin_dp_requests('requests')) x where x ->> 'reference' = (select ref from t where k = 'visitor');
grant select on shown to authenticated;
set local role authenticated;
select ok((select (x ->> 'mine')::boolean and x ->> 'owner_email' like '%4801@example.test' from shown), 'the queue shows who is dealing with it');
select is((select jsonb_array_length(x -> 'history') from shown), 3, 'and each of the three steps');
select is((select (x -> 'history' -> 2 ->> 'status_before') || '>' || (x -> 'history' -> 2 ->> 'status') from shown), 'received>responded',
  'in order');
select public.admin_handle_dp_request(pg_temp.id_of('visitor'), 'confirmed', 'other', 'nobody');
reset role;
select is((select owner_user_id from account.data_subject_requests where id = pg_temp.id_of('visitor')), null, 'an owner can step back');

-- 27-32: requests by email or post, and erasure
select pg_temp.act_as('00000000-0000-4000-8000-000000004801');
set local role authenticated;
insert into t select 'posted', public.admin_log_dp_request('restriction', 'post', current_date, 'Ocelot: do not use my report', 'writer@example.test');
insert into t select 'mailed', public.admin_log_dp_request('erasure', 'email', current_date, null, 'writer@example.test',
  replace('00000000-0000-4000-8000-000000004803', '-', '') || '@example.test');
insert into t select 'former', public.admin_log_dp_request('erasure', 'email', current_date, null, null,
  replace('00000000-0000-4000-8000-000000004804', '-', '') || '@example.test');
select throws_like($$select public.admin_log_dp_request('portability', 'post', current_date, 'Some free text')$$, '%details_not_needed%',
  'free text is refused where it is not needed');
reset role;
select is((select count(*) from account.data_subject_requests where id in (pg_temp.id_of('posted'), pg_temp.id_of('mailed'))
             and contact_email = 'writer@example.test'), 2::bigint, 'any request can carry a reply address');
select pg_temp.act_as('00000000-0000-4000-8000-000000004801');
set local role authenticated;
select throws_like($$select public.admin_erase_on_request(pg_temp.id_of('mailed'))$$, '%identity_not_decided%',
  'an email asking for erasure erases nobody until we know who sent it');
select public.admin_handle_dp_request(pg_temp.id_of('former'), 'confirmed', 'account_email');
select throws_like($$select public.admin_erase_on_request(pg_temp.id_of('former'))$$, '%former_staff_account%',
  'a former member of staff is refused with the reason');
select public.admin_handle_dp_request(pg_temp.id_of('mailed'), 'confirmed', 'account_email');
select is(public.admin_erase_on_request(pg_temp.id_of('mailed')), true, 'once confirmed, the account is erased');
select throws_ok($$select public.admin_handle_dp_request(pg_temp.id_of('mailed'), 'asked')$$, 'P0002', null, 'a closed request stays as it was');
reset role;

-- 33-36: what is kept
select throws_ok($$insert into account.data_subject_requests (kind, channel, details) values ('access', 'web_form', 'free text')$$,
  '23514', null, 'the table refuses free text where it is not needed');
select throws_ok($$insert into account.data_subject_requests (kind, channel, identity_status) values ('access', 'web_form', 'confirmed')$$,
  '23514', null, 'and a confirmed identity without saying how');
select is((select count(*) from editorial.change_events c where c.table_name = 'data_subject_requests'
             and to_jsonb(c)::text ~* 'ocelot|visitor@|writer@'), 0::bigint, 'the permanent log holds no words and no addresses');
select ok((select user_id is null and status = 'responded' from account.data_subject_requests where id = pg_temp.id_of('visitor'))
          and not exists (select 1 from account.data_subject_requests where user_id = '00000000-0000-4000-8000-000000004803'),
  'requests outlive the account without a link to it');

select * from finish();
rollback;
