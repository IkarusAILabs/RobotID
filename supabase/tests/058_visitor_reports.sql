-- Reports from people without an account (ADR-030): when they can send one and about what, that we keep neither who they
-- are nor their number, that only the number opens the answer, what a moderator sees, and the limit.
-- Company A ...5851: owner ...5801. A reader ...5802. Moderator ...5803. Company B ...5852 is suspended.
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

create or replace function pg_temp.sign_up(p_id uuid, p_email text)
returns void
language plpgsql
as $$
declare
  v_screen uuid;
begin
  select r.age_screen_id into v_screen
    from account.record_age_screen(date '1990-01-01', 'test-screen-v1', 'test-terms-v1', null) r;
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values (p_id, p_email, now(),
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

create temp table k (name text primary key, number text) on commit drop;
grant select, insert on k to anon, authenticated;

select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"public"' where key = 'registration_mode';
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000005801', 'owner@visitor.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005802', 'reader@visitor.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005803', 'mod@visitor.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values ('00000000-0000-4000-8000-000000005803', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005803');
insert into marketplace.companies (id, name, country_code) values ('00000000-0000-4000-8000-000000005851', 'Open Ltd', 'GB'), ('00000000-0000-4000-8000-000000005852', 'Shut Ltd', 'GB');
insert into marketplace.company_members (company_id, user_id, role) values ('00000000-0000-4000-8000-000000005851', '00000000-0000-4000-8000-000000005801', 'owner');
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000005861', '00000000-0000-4000-8000-000000005851', 'Arm One', 'open-one'), ('00000000-0000-4000-8000-000000005862', '00000000-0000-4000-8000-000000005851', 'Waiting', 'open-two'), ('00000000-0000-4000-8000-000000005863', '00000000-0000-4000-8000-000000005852', 'Shut', 'shut-one');
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at) values
  ('00000000-0000-4000-8000-000000005861', 1, '{"format": 3, "name": "Arm One", "summary": "Sorts parts."}', '{"format": 2, "name": "Open Ltd"}', repeat('a', 64), '{}', 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005862', 1, '{"format": 3, "name": "Arm Two", "summary": "Waits."}', '{"format": 2, "name": "Open Ltd"}', repeat('b', 64), '{}', 'submitted', 'submission-1', null),
  ('00000000-0000-4000-8000-000000005863', 1, '{"format": 3, "name": "Shut", "summary": "Suspended."}', '{"format": 2, "name": "Shut Ltd"}', repeat('c', 64), '{}', 'published', 'submission-1', now());
update marketplace.companies set status = 'suspended' where id = '00000000-0000-4000-8000-000000005852';
-- Whatever else the database holds does not count towards the limit here.
update marketplace.content_reports set created_at = now() - interval '2 hours' where answer_key_hash is not null;

-- While it is off: nothing
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.report_listing_as_visitor('open-one', 'harmful', 'It looks dangerous to me.')$$, '42501', null, 'a visitor cannot report a listing (off)');
select throws_ok($$select public.visitor_report_answer('00000-00000-00000-00000')$$, '42501', null, 'or ask for an answer (off)');

-- While it is preview: nothing
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.report_listing_as_visitor('open-one', 'harmful', 'It looks dangerous to me.')$$, '42501', null, 'a visitor cannot report a listing (preview)');
select throws_ok($$select public.visitor_report_answer('00000-00000-00000-00000')$$, '42501', null, 'or ask for an answer (preview)');

-- Open: a visitor reports what is published, and gets a number
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"on"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as(null);
set local role anon;
insert into k select 'first', public.report_listing_as_visitor('open-one', 'harmful', 'It looks dangerous to me.');
select matches((select number from k), '^[0-9A-F]{5}(-[0-9A-F]{5}){3}$', 'the number can be written down');
select throws_ok($$select public.report_listing_as_visitor('nothing-here', 'harmful', 'It looks dangerous to me.')$$, 'P0002', null, 'an unknown listing cannot be reported');
select throws_ok($$select public.report_listing_as_visitor('open-two', 'harmful', 'It looks dangerous to me.')$$, 'P0002', null, 'nor one that waits for a moderator');
select throws_ok($$select public.report_listing_as_visitor('shut-one', 'harmful', 'It looks dangerous to me.')$$, 'P0002', null, 'nor one of a suspended company');
select throws_like($$select public.report_listing_as_visitor('open-one', 'boring', 'It looks dangerous to me.')$$, 'report_reason_required%', 'a reason is needed');
select throws_like($$select public.report_listing_as_visitor('open-one', 'harmful', 'Too short')$$, 'details_required%', 'and a description');
select throws_ok($$select 1 from marketplace.content_reports$$, '42501', null, 'the table stays closed');
select throws_ok($$select public.report_marketplace('open-one', null, 'harmful', 'It looks dangerous to me.')$$, '42501', null, 'and so does the way in for people with an account');

-- Only the number opens the answer
select is(public.visitor_report_answer((select number from k)) - array['id', 'at'], '{"company": "Open Ltd", "solution": "Arm One", "reason": "harmful", "enquiry": false, "status": "open", "answer": null}'::jsonb, 'the visitor sees that it waits, and not the text again');
select is(public.visitor_report_answer(translate(lower((select number from k)), '-01', ' ol')) ->> 'status', 'open', 'small letters, spaces, O for 0 and L for 1 do not matter');
select is(public.visitor_report_answer('00000-00000-00000-00000'), null, 'another number finds nothing');
select is(public.visitor_report_answer(''), null, 'nor does an empty one');
select is(public.visitor_report_answer(null), null, 'or none');

-- What we keep
reset role;
select set_config('request.jwt.claims', '', true);
select ok((select bool_and(r.reporter_id is null and r.answer_key_hash is not null) from marketplace.content_reports r where r.solution_id = '00000000-0000-4000-8000-000000005861'), 'not who it was');
select ok(not exists (select 1 from marketplace.content_reports r, k where r::text ilike '%' || replace(k.number, '-', '') || '%' or r::text ilike '%' || k.number || '%'), 'and not the number');
select throws_ok($$update marketplace.content_reports set reporter_id = '00000000-0000-4000-8000-000000005802' where solution_id = '00000000-0000-4000-8000-000000005861'$$, '23514', null, 'such a report never names an account');
select is(marketplace.slug_of('Reports'), 'reports-solution', 'no listing gets the address of the page with the answers');

-- People with an account
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005802', 'aal1');
set local role authenticated;
select throws_ok($$select public.report_listing_as_visitor('open-one', 'harmful', 'It looks dangerous to me.')$$, '42501', null, 'report with it');
select is(public.visitor_report_answer((select number from k)) ->> 'status', 'open', 'but can use a number they have');
select is(public.my_marketplace_reports(), '[]'::jsonb, 'which does not make the report theirs');

-- A moderator answers
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005803', 'aal2');
set local role authenticated;
select is((select (r ->> 'visitor')::boolean from jsonb_array_elements(public.studio_reports() -> 'open') r where r ->> 'solution' = 'Arm One'), true, 'the list says that it came without an account');
select unalike(public.studio_reports()::text, '%answer_key%', 'and nothing about the number');
select ok(public.studio_answer_report((select (r ->> 'id')::uuid from jsonb_array_elements(public.studio_reports() -> 'open') r where r ->> 'solution' = 'Arm One'), true, 'We have asked the company to correct it.'), 'the answer is saved');
reset role;
select pg_temp.act_as(null);
set local role anon;
select is((select public.visitor_report_answer((select number from k)) ->> 'answer'), 'We have asked the company to correct it.', 'and the visitor reads it');

-- Sixty an hour, from all visitors together
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.content_reports (company_id, company_name, solution_name, reason, details, answer_key_hash)
  select '00000000-0000-4000-8000-000000005851', 'Open Ltd', 'Arm One', 'other', 'One of many reports.', marketplace.answer_key_hash(lpad(g::text, 20, '0')) from generate_series(1, 58) g;
reset role;
select pg_temp.act_as(null);
set local role anon;
select lives_ok($$select public.report_listing_as_visitor('open-one', 'harmful', 'It looks dangerous to me.')$$, 'the sixtieth is accepted');
select throws_like($$select public.report_listing_as_visitor('open-one', 'harmful', 'It looks dangerous to me.')$$, 'too_many_visitor_reports%', 'the next one is not');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005802', 'aal1');
set local role authenticated;
select lives_ok($$select public.report_marketplace('open-one', null, 'harmful', 'It looks dangerous to me.')$$, 'somebody with an account can still report');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.content_reports (company_id, company_name, solution_name, reason, details, answer_key_hash, created_at)
  select '00000000-0000-4000-8000-000000005851', 'Open Ltd', 'Arm One', 'other', 'One of many reports.', marketplace.answer_key_hash(lpad(g::text, 20, '0')), now() - interval '1 day' from generate_series(101, 200) g;
select pg_temp.act_as('00000000-0000-4000-8000-000000005803', 'aal2');
set local role authenticated;
select is(jsonb_array_length(public.studio_reports() -> 'open'), 100, 'a moderator gets a hundred at most');
select ok((public.studio_reports() ->> 'open_total')::int > 150, 'and how many there are');
select is((select bool_or((r ->> 'visitor')::boolean) from jsonb_array_elements(public.studio_reports() -> 'open') with ordinality as x(r, n) where n <= 1), false, 'those of people with an account come first, also when they are newer');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.content_reports set created_at = now() - interval '61 minutes' where answer_key_hash is not null;
reset role;
select pg_temp.act_as(null);
set local role anon;
select lives_ok($$select public.report_listing_as_visitor('open-one', 'harmful', 'It looks dangerous to me.')$$, 'and after an hour visitors can again');

-- Closed again
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.visitor_report_answer('00000-00000-00000-00000')$$, '42501', null, 'the answers close with the marketplace');

select * from finish();
rollback;
