-- Preparing to open (ADR-029): visitors read published listings when the marketplace is on and at no other time, and
-- only read; what is not published stays closed to them; images; and what an admin sees before opening.
-- Company A ...5751: owner ...5701. A reader ...5702 and one whose account gets suspended ...5703. Admin ...5704, moderator ...5705.
begin;
create extension if not exists pgtap with schema extensions;

select plan(40);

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

select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"public"' where key = 'registration_mode';
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000005701', 'owner@open.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005702', 'reader@open.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005703', 'unscreened@open.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005704', 'admin@open.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005705', 'mod@open.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000005704', 'admin', '{}', '00000000-0000-4000-8000-000000005704'), ('00000000-0000-4000-8000-000000005705', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005704');
insert into marketplace.companies (id, name, country_code) values ('00000000-0000-4000-8000-000000005751', 'Open Ltd', 'GB'), ('00000000-0000-4000-8000-000000005752', 'Shut Ltd', 'GB');
insert into marketplace.company_members (company_id, user_id, role) values ('00000000-0000-4000-8000-000000005751', '00000000-0000-4000-8000-000000005701', 'owner');
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000005761', '00000000-0000-4000-8000-000000005751', 'Secret draft name', 'open-one'), ('00000000-0000-4000-8000-000000005762', '00000000-0000-4000-8000-000000005751', 'Waiting', 'open-two'), ('00000000-0000-4000-8000-000000005763', '00000000-0000-4000-8000-000000005752', 'Shut', 'shut-one');
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at) values
  ('00000000-0000-4000-8000-000000005761', 1, '{"format": 3, "name": "Arm One", "summary": "Sorts parts."}', '{"format": 2, "name": "Open Ltd", "country_code": "GB"}', repeat('a', 64), array['00000000-0000-4000-8000-000000005751/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'], 'published', 'submission-1', now()),
  ('00000000-0000-4000-8000-000000005762', 1, '{"format": 3, "name": "Arm Two", "summary": "Not published."}', '{"format": 2, "name": "Open Ltd", "country_code": "GB"}', repeat('b', 64), array['00000000-0000-4000-8000-000000005751/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.png'], 'submitted', 'submission-1', null),
  ('00000000-0000-4000-8000-000000005763', 1, '{"format": 3, "name": "Shut", "summary": "Its company is suspended."}', '{"format": 2, "name": "Shut Ltd", "country_code": "GB"}', repeat('c', 64), array['00000000-0000-4000-8000-000000005752/cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.png'], 'published', 'submission-1', now());
update marketplace.companies set status = 'suspended' where id = '00000000-0000-4000-8000-000000005752';

-- While it is off: nothing for visitors
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as(null);
set local role anon;
select is(public.marketplace_open(), false, 'the website is told that it is not open');
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', null, 'a visitor cannot search');
select throws_ok($$select public.marketplace_listing('open-one')$$, '42501', null, 'a visitor cannot open a listing');
select throws_ok($$select public.marketplace_listings()$$, '42501', null, 'a visitor cannot list them');
select throws_ok($$select public.marketplace_frameworks()$$, '42501', null, 'a visitor cannot read about the labels');
select is(public.listing_image_is_public('00000000-0000-4000-8000-000000005751/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'), false, 'nor see an image');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005702', 'aal1');
set local role authenticated;
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', null, 'and neither can a reader who belongs to no company');

-- While it is preview: nothing for visitors
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as(null);
set local role anon;
select is(public.marketplace_open(), false, 'the website is told that it is not open');
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', null, 'a visitor cannot search');
select throws_ok($$select public.marketplace_listing('open-one')$$, '42501', null, 'a visitor cannot open a listing');
select throws_ok($$select public.marketplace_listings()$$, '42501', null, 'a visitor cannot list them');
select throws_ok($$select public.marketplace_frameworks()$$, '42501', null, 'a visitor cannot read about the labels');
select is(public.listing_image_is_public('00000000-0000-4000-8000-000000005751/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'), false, 'nor see an image');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005702', 'aal1');
set local role authenticated;
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', null, 'and neither can a reader who belongs to no company');

-- On: visitors read what is published, and nothing else
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"on"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as(null);
set local role anon;
select is(public.marketplace_open(), true, 'the website is told that it is open');
select is((select string_agg(x ->> 'slug', ',') from jsonb_array_elements(public.search_solutions(null, '{}', 1) -> 'results') x), 'open-one', 'a visitor finds the one that is published');
select is((select string_agg(x ->> 'slug', ',') from jsonb_array_elements(public.marketplace_listings()) x), 'open-one', 'and the list has the same one');
select is(public.marketplace_listing('open-one') #>> '{solution,name}', 'Arm One', 'a visitor reads the published copy');
select unalike(public.marketplace_listing('open-one')::text, '%Secret draft%', 'never the draft');
select is(public.marketplace_listing('open-two') ->> 'solution', null, 'one that waits for a moderator is not shown');
select is(public.marketplace_listing('shut-one'), '{"state": "withdrawn"}'::jsonb, 'one of a suspended company only says that it is gone');
select ok(jsonb_array_length(public.marketplace_frameworks()) > 0, 'the page about the labels can be read');
select is(public.listing_image_is_public('00000000-0000-4000-8000-000000005751/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'), true, 'a visitor sees the image of a published listing');
select is(public.listing_image_is_public('00000000-0000-4000-8000-000000005751/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.png'), false, 'not of one that waits');
select is(public.listing_image_is_public('00000000-0000-4000-8000-000000005752/cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.png'), false, 'not of a suspended company');
select is(public.listing_image_is_public(null), false, 'and nothing without a name');

-- Visitors only read
select throws_ok($$select public.send_enquiry('open-one', 'Open Ltd', 'enquiry-1', '{}')$$, '42501', null, 'a visitor cannot write to the company');
select throws_ok($$select public.report_marketplace('open-one', null, 'harmful', 'It looks dangerous to me.')$$, '42501', null, 'or send a report');
select throws_ok($$select public.my_enquiries()$$, '42501', null, 'or read enquiries');
select throws_ok($$select public.my_workspace()$$, '42501', null, 'or ask for a workspace');
select throws_ok($$select 1 from marketplace.solution_versions$$, '42501', null, 'or read the table');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select string_agg(p.proname, ',' order by p.proname) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and pg_catalog.has_function_privilege('anon', p.oid, 'execute')
              and p.proname ~ 'marketplace|solution|listing|compan|enquir|evidence_(file|item)|workspace|submission|visitor'), 'listing_image_is_public,marketplace_frameworks,marketplace_listing,marketplace_listings,marketplace_open,report_listing_as_visitor,search_solutions,visitor_report_answer', 'these are all the functions of the marketplace that a visitor can call');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'marketplace' and (pg_catalog.has_function_privilege('anon', p.oid, 'execute')
              or pg_catalog.has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint, 'and nobody can call the inner ones');
select is(array[marketplace.slug_of('Индустрия Industries'), marketplace.slug_of('Compare!'), marketplace.slug_of('For developers'), marketplace.slug_of('Compare Ltd Arm')], array['industries-solution', 'compare-solution', 'for-developers-solution', 'compare-ltd-arm'], 'no listing gets the address of a page of ours');

-- On: people with an account
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005702', 'aal1');
set local role authenticated;
select is(public.marketplace_listing('open-one') #>> '{solution,name}', 'Arm One', 'a reader without a company reads it too');
reset role;
select set_config('request.jwt.claims', '', true);
update account.users set status = 'suspended' where id = '00000000-0000-4000-8000-000000005703';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005703', 'aal1');
set local role authenticated;
select throws_ok($$select public.search_solutions(null, '{}', 1)$$, '42501', null, 'an account that is not active is refused as such');

-- Opening it still takes a later change
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005704', 'aal2');
set local role authenticated;
select throws_like($$select public.admin_set_marketplace_mode('on', 'a long enough reason')$$, 'not_ready%', 'an admin cannot open it');
select is((public.admin_marketplace() -> 'opening') - 'admins' - 'moderators' - 'reviewers', '{"listings": 1, "companies": 1, "retention_approved": false}'::jsonb, 'and sees what is there so far, without the suspended company');
select ok((public.admin_marketplace() #>> '{opening,admins}')::int >= 1 and (public.admin_marketplace() #>> '{opening,moderators}')::int >= 1 and public.admin_marketplace() #> '{opening,reviewers}' is not null, 'and how many people there are to do the work');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005705', 'aal2');
set local role authenticated;
select throws_ok($$select public.admin_marketplace()$$, '42501', null, 'a moderator does not see it');

select * from finish();
rollback;
