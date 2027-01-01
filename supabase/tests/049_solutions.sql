-- Solutions (ADR-021): what members write, what is refused, that missing information stays visible, that
-- another company and staff see nothing, images, limits and the log.
-- Company A ...4951: owner ...4901, admin ...4902, contributor ...4903. Company B ...4952: owner ...4904.
-- Moderator ...4905; staff admin ...4906
begin;
create extension if not exists pgtap with schema extensions;

select plan(96);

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
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000004901', 'owner@solutions.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004902', 'admin@solutions.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004903', 'contrib@solutions.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004904', 'rival@solutions.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004905', 'moderator@solutions.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000004906', 'staffadmin@solutions.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000004906', 'admin', '{}', '00000000-0000-4000-8000-000000004906'),
  ('00000000-0000-4000-8000-000000004905', 'editor', '{marketplace_moderation,evidence_review}', '00000000-0000-4000-8000-000000004906');
insert into marketplace.companies (id, name, country_code) values
  ('00000000-0000-4000-8000-000000004951', 'Company A', 'GB'), ('00000000-0000-4000-8000-000000004952', 'Company B', 'GB');
insert into marketplace.company_members (company_id, user_id, role) values
  ('00000000-0000-4000-8000-000000004951', '00000000-0000-4000-8000-000000004901', 'owner'), ('00000000-0000-4000-8000-000000004951', '00000000-0000-4000-8000-000000004902', 'admin'),
  ('00000000-0000-4000-8000-000000004951', '00000000-0000-4000-8000-000000004903', 'contributor'), ('00000000-0000-4000-8000-000000004952', '00000000-0000-4000-8000-000000004904', 'owner');
create temp table t (k text primary key, v uuid) on commit drop;
grant select on t to anon, authenticated;

-- Who can reach the tables: nobody directly
select is((select count(*) from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'marketplace' and c.relname in ('taxonomy_terms', 'solutions', 'solution_terms',
                  'solution_capabilities', 'solution_specifications', 'solution_media')
              and c.relrowsecurity and c.relforcerowsecurity
              and not pg_catalog.has_any_column_privilege('anon', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_any_column_privilege('authenticated', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_table_privilege('authenticated', c.oid, 'delete, truncate, trigger')), 6::bigint,
  'all six tables have row-level security and no rights for anyone signed in or out');
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select public.company_solutions('00000000-0000-4000-8000-000000004951')$$, '42501', null,
  'a visitor cannot call company_solutions');
select throws_ok($$select public.create_solution('00000000-0000-4000-8000-000000004951', 'Arm')$$, '42501', null,
  'a visitor cannot call create_solution');
select throws_ok($$select public.solution_workspace('00000000-0000-4000-8000-000000004999')$$, '42501', null,
  'a visitor cannot call solution_workspace');
select throws_ok($$select public.admin_unused_media()$$, '42501', null,
  'a visitor cannot call admin_unused_media');
reset role;

-- Any member writes solutions
select pg_temp.act_as('00000000-0000-4000-8000-000000004903', 'aal1');
set local role authenticated;
select is(public.company_solutions('00000000-0000-4000-8000-000000004951'), '[]'::jsonb,
  'a company starts with no solutions');
select throws_ok($$select public.create_solution('00000000-0000-4000-8000-000000004951', ' ')$$, '22023', null,
  'a solution needs a name');
select lives_ok($$select public.create_solution('00000000-0000-4000-8000-000000004951', '  Picker   Arm ')$$, 'a contributor adds one');
reset role;
insert into t select 'arm', id from marketplace.solutions where name = 'Picker Arm';
select pg_temp.act_as('00000000-0000-4000-8000-000000004903', 'aal1');
set local role authenticated;
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'gaps', '["summary", "description", "stage", "problem", "how_it_solves", "limitations", "industry", "problem_type", "robot_type", "capabilities", "image"]'::jsonb,
  'a new one lists everything that is missing');
select is(public.solution_workspace((select v from t where k = 'arm')) ->> 'can_delete', 'false',
  'a contributor is told that they cannot delete it');
select is(public.update_solution((select v from t where k = 'arm'), 1, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.'), array['manufacturing', 'order_picking', 'robot_arm', 'robot_arm']), 2,
  'a contributor writes the details');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'gaps', '["capabilities", "image"]'::jsonb,
  'and less is missing');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'document' ->> 'summary', 'Picks parts.',
  'spaces are tidied');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'document' ->> 'description', E'One.\nTwo.',
  'line breaks are kept');
select ok(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'made_by' = 'null'::jsonb,
  'an empty field stays empty: nothing is filled in for the company');
select is((select string_agg(x ->> 'code', ',') from jsonb_array_elements(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'terms') x), 'manufacturing,order_picking,robot_arm',
  'the chosen terms are kept once each');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 1, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.'), '{}')$$, 'P0001', $m$stale: somebody else has changed this since you opened it$m$,
  'an out-of-date form does not overwrite it');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 2, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.') || '{"stage": "finished"}', '{}')$$, '22023', null,
  'an unknown stage is refused');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 2, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.') || '{"video_url": "http://example.test"}', '{}')$$, '22023', null,
  'a video address must be https');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 2, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.') || '{"documentation_url": "javascript:alert(1)"}', '{}')$$, '22023', null,
  'so must a documentation address');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 2, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.') || jsonb_build_object('problem', repeat('x', 2001)), '{}')$$, '22023', null,
  'a text that is too long is refused');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 2, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.') || '{}'::jsonb, array['nonsense'])$$, '22023', null,
  'an unknown term is refused');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 2, jsonb_build_object('name', 'Picker Arm', 'summary', ' Picks   parts. ', 'description', E'One.\r\nTwo.', 'stage', 'pilot', 'product_version', '0.9', 'website_url', 'https://example.test/arm', 'video_url', 'https://video.example.test/v?id=1', 'problem', 'Parts are picked by hand.', 'current_process', 'People pick.', 'how_it_solves', 'It picks.', 'applications', 'Kitting', 'business_value', 'Fewer breaks in work.', 'limitations', 'Not for wet parts.') || '{}'::jsonb, array['payload'])$$, '22023', null,
  'a measure is not an industry');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 2, '[]', '{}')$$, '22023', null,
  'and something that is not a form');

-- Capabilities: stated, not disclosed, not applicable, or not answered
select is(public.update_solution_capabilities((select v from t where k = 'arm'), 2, '{"autonomy": {"answer": "stated", "detail": "Picks alone."}, "ai": {"answer": "not_disclosed", "detail": "ignored"}, "navigation": {"answer": "not_applicable", "detail": "It does not move."}}'), 3,
  'answers are saved');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'capabilities' -> 2, '{"topic": "ai", "name": "Use of AI", "answer": "not_disclosed", "detail": null}'::jsonb,
  'not disclosed carries no text');
select ok(public.solution_workspace((select v from t where k = 'arm')) -> 'gaps' ? 'capabilities',
  'topics without an answer still count as missing');
select throws_ok($$select public.update_solution_capabilities((select v from t where k = 'arm'), 3, '{"autonomy": {"answer": "stated"}}')$$, '22023', null,
  'a stated capability needs a description');
select throws_ok($$select public.update_solution_capabilities((select v from t where k = 'arm'), 3, '{"navigation": {"answer": "not_applicable", "detail": " "}}')$$, '22023', null,
  'not applicable needs a reason');
select throws_ok($$select public.update_solution_capabilities((select v from t where k = 'arm'), 3, '{"autonomy": {"answer": "yes", "detail": "x"}}')$$, '22023', null,
  'an unknown answer is refused');
select throws_ok($$select public.update_solution_capabilities((select v from t where k = 'arm'), 3, '{"payload": {"answer": "stated", "detail": "x"}}')$$, '22023', null,
  'a measure is not a topic');
select throws_ok($$select public.update_solution_capabilities((select v from t where k = 'arm'), 3, '{"autonomy": "stated"}')$$, '22023', null,
  'an answer has two parts');
select is(jsonb_array_length(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'capabilities'), 3,
  'and a refused form changes nothing');
select is(public.update_solution_capabilities((select v from t where k = 'arm'), 3, (select jsonb_object_agg(x ->> 'code', '{"answer": "not_disclosed"}'::jsonb) from jsonb_array_elements(public.solution_workspace((select v from t where k = 'arm')) -> 'options') x where x ->> 'kind' = 'capability')), 4,
  'every topic can be answered');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'gaps', '["image"]'::jsonb,
  'then only an image is missing');

-- Specifications
select is(public.update_solution_specifications((select v from t where k = 'arm'), 4, '[{"measure": "payload", "value": "5.50", "conditions": "At full reach", "basis": "measured"}, {"name": "Picks an hour", "unit": "picks", "value": "600", "basis": "target"}]'), 5,
  'specifications are saved');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'specifications', '[{"measure": "payload", "name": "Payload", "value": 5.5, "unit": "kg", "conditions": "At full reach", "basis": "measured"}, {"measure": null, "name": "Picks an hour", "value": 600, "unit": "picks", "conditions": null, "basis": "target"}]'::jsonb,
  'with the fixed unit, and target kept apart from measured');
select throws_ok($$select public.update_solution_specifications((select v from t where k = 'arm'), 5, '[{"measure": "payload", "value": "heavy", "basis": "measured"}]')$$, '22023', null,
  'a value is a number');
select throws_ok($$select public.update_solution_specifications((select v from t where k = 'arm'), 5, '[{"measure": "payload", "value": "5"}]')$$, '22023', null,
  'it says whether it was measured');
select throws_ok($$select public.update_solution_specifications((select v from t where k = 'arm'), 5, '[{"value": "5", "basis": "measured"}]')$$, '22023', null,
  'it needs a name');
select throws_ok($$select public.update_solution_specifications((select v from t where k = 'arm'), 5, '[{"measure": "autonomy", "value": "5", "basis": "measured"}]')$$, '22023', null,
  'a topic is not a measure');
select throws_ok($$select public.update_solution_specifications((select v from t where k = 'arm'), 5, '{"a": 1}')$$, '22023', null,
  'it is a list');
select throws_ok($$select public.update_solution_specifications((select v from t where k = 'arm'), 5, (select jsonb_agg(jsonb_build_object('measure', 'payload', 'value', n::text, 'basis', 'target')) from generate_series(1, 41) n))$$, 'P0001', null,
  'forty is the most');
select is(jsonb_array_length(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'specifications'), 2,
  'and refusals change nothing');

-- Images
reset role;
-- The database job runs without the image store. A stand-in for its list of files is made where that is
-- allowed; the integration job runs this file with the real one.
-- Its access rules are tested in apps/web/e2e-integration/marketplace.spec.ts.
do $$
begin
  if pg_catalog.to_regclass('storage.objects') is null then
    create schema if not exists storage;
    create table storage.objects (bucket_id text, name text, created_at timestamptz default now());
  end if;
exception when insufficient_privilege then
  raise notice '049: no list of files here, two tests are skipped';
end
$$;
do $$
begin
  if pg_catalog.to_regclass('storage.objects') is not null then
    execute $q$insert into storage.objects (bucket_id, name, created_at)
      select 'marketplace-media', '00000000-0000-4000-8000-000000004951/' || repeat(c, 64) || '.png', now() - interval '2 days'
        from unnest(array['a', 'b', 'c']) c
      union all select 'marketplace-media', '00000000-0000-4000-8000-000000004951/' || repeat('e', 64) || '.png', now()$q$;
    insert into t values ('store', null);
  end if;
end
$$;
select pg_temp.act_as('00000000-0000-4000-8000-000000004903', 'aal1');
set local role authenticated;
select throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'Arm', true)$$, '22023', null,
  'an image needs a description');
select throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', false)$$, '22023', null,
  'and the right to publish it');
select throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', null)$$, '22023', null,
  'which cannot be left open');
select throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004952/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', true)$$, '22023', null,
  'a file of another company is refused');
select throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.svg', 'A white arm above a tray', true)$$, '22023', null,
  'and another kind of file');
select lives_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', true)$$, 'a contributor adds an image');
select throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', true)$$, 'P0001', null,
  'not the same one twice');
select case when exists (select 1 from t where k = 'store') then throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff.png', 'A white arm above a tray', true)$$, 'P0002', null, 'a file that is not in the store is refused')
  else skip('no list of files here', 1) end;
select lives_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.png', 'A white arm above a tray', true)$$, 'and a second one');
select is((select string_agg((x ->> 'main') || substr(x ->> 'path', 38, 1), ',') from jsonb_array_elements(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'images') x), 'truea,falseb',
  'the first is the main image');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'gaps', '[]'::jsonb,
  'nothing is missing any more');
select is(public.solution_workspace((select v from t where k = 'arm')) ->> 'revision', '5',
  'adding images does not make an open form out of date');
reset role;
insert into t select 'img_' || substr(storage_path, 38, 1), id from marketplace.solution_media;
select pg_temp.act_as('00000000-0000-4000-8000-000000004903', 'aal1');
set local role authenticated;
select ok(public.set_main_solution_image((select v from t where k = 'img_b')),
  'another image becomes the main one');
select is(public.remove_solution_image((select v from t where k = 'img_b')), '00000000-0000-4000-8000-000000004951/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.png',
  'removing one returns the file that nothing uses');
select is(public.solution_workspace((select v from t where k = 'arm')) -> 'document' -> 'images' -> 0 ->> 'main', 'true',
  'and the next becomes the main one');
select throws_ok($$select public.remove_solution_image((select v from t where k = 'img_b'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'it cannot be removed twice');
select ok(util.can_use_company_media('00000000-0000-4000-8000-000000004951/cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.png') and util.can_add_company_media('00000000-0000-4000-8000-000000004951/cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.png') and not util.can_use_company_media('00000000-0000-4000-8000-000000004952/cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.png') and not util.can_use_company_media('00000000-0000-4000-8000-000000004951/arm.png') and not util.can_use_company_media('../00000000-0000-4000-8000-000000004951/cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.png'),
  'the store lets a member use their own companys folder and hashed names only');
reset role;

-- Another company, staff, and people without the right role
select pg_temp.act_as('00000000-0000-4000-8000-000000004904', 'aal1');
set local role authenticated;
select throws_ok($$select public.company_solutions('00000000-0000-4000-8000-000000004951')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'another company cannot list them');
select throws_ok($$select public.create_solution('00000000-0000-4000-8000-000000004951', 'Trojan')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or add one');
select throws_ok($$select public.solution_workspace((select v from t where k = 'arm'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or read one');
select throws_ok($$select public.update_solution((select v from t where k = 'arm'), 5, '{"name": "Taken"}', '{}')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or change one');
select throws_ok($$select public.update_solution_capabilities((select v from t where k = 'arm'), 5, '{}')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or answer for one');
select throws_ok($$select public.update_solution_specifications((select v from t where k = 'arm'), 5, '[]')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or specify one');
select throws_ok($$select public.add_solution_image((select v from t where k = 'arm'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', true)$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or add an image to one');
select throws_ok($$select public.set_main_solution_image((select v from t where k = 'img_a'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or choose an image of one');
select throws_ok($$select public.remove_solution_image((select v from t where k = 'img_a'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or remove an image from one');
select throws_ok($$select public.delete_solution((select v from t where k = 'arm'), 'Picker Arm')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or delete one');
select throws_ok($$select public.solution_workspace('00000000-0000-4000-8000-000000004999')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'one that does not exist gives the same answer');
select ok(not util.can_use_company_media('00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png') and not util.can_add_company_media('00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'),
  'the store refuses them the files');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004905', 'aal2');
set local role authenticated;
select throws_ok($$select public.solution_workspace((select v from t where k = 'arm'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'a moderator cannot read a draft');
select ok(not util.can_use_company_media('00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'),
  'or its images');
select throws_ok($$select public.admin_unused_media()$$, '42501', null,
  'or list unused files');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004906', 'aal2');
set local role authenticated;
select throws_ok($$select public.solution_workspace((select v from t where k = 'arm'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'neither can a staff admin');
select case when exists (select 1 from t where k = 'store') then is((select array_agg(x order by x) from unnest(public.admin_unused_media()) x), array['00000000-0000-4000-8000-000000004951/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.png', '00000000-0000-4000-8000-000000004951/cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.png'],
  'who sees the files that nothing has used for a day, not one in use or a new one')
  else skip('no list of files here', 1) end;
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004906', 'aal1');
set local role authenticated;
select throws_ok($$select public.admin_unused_media()$$, '42501', null,
  'and needs the authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000004903', 'aal1');
set local role authenticated;
select throws_ok($$select public.delete_solution((select v from t where k = 'arm'), 'Picker Arm')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'a contributor cannot delete a solution');
reset role;

-- The same file in two solutions; deleting; the log
select pg_temp.act_as('00000000-0000-4000-8000-000000004902', 'aal1');
set local role authenticated;
select lives_ok($$select public.create_solution('00000000-0000-4000-8000-000000004951', 'Second Arm')$$, 'an admin adds another');
reset role;
insert into t select 'arm2', id from marketplace.solutions where name = 'Second Arm';
select pg_temp.act_as('00000000-0000-4000-8000-000000004902', 'aal1');
set local role authenticated;
select public.add_solution_image((select v from t where k = 'arm2'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', true);
select is(public.remove_solution_image((select (public.solution_workspace((select v from t where k = 'arm2')) -> 'document' -> 'images' -> 0 ->> 'id')::uuid)), null::text,
  'a file that another solution uses is not handed over for deletion');
select public.add_solution_image((select v from t where k = 'arm2'), '00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png', 'A white arm above a tray', true);
select is(public.delete_solution((select v from t where k = 'arm2'), 'Second Arm'), '{}'::text[],
  'nor when the solution goes');
select throws_ok($$select public.delete_solution((select v from t where k = 'arm'), 'Picker')$$, '22023', null,
  'deleting needs the exact name');
select is(public.delete_solution((select v from t where k = 'arm'), 'Picker Arm'), array['00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'],
  'an admin deletes a solution and gets its files to delete');
select is(public.company_solutions('00000000-0000-4000-8000-000000004951'), '[]'::jsonb,
  'and it is gone');
select throws_ok($$select public.solution_workspace((select v from t where k = 'arm'))$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'for good');
select is((select string_agg(distinct event || coalesce('/' || to_code, ''), ',' order by event || coalesce('/' || to_code, '')) from marketplace.audit_events where solution_id = (select v from t where k = 'arm')), 'solution_created,solution_deleted,solution_image_added,solution_image_removed,solution_updated/capabilities,solution_updated/details,solution_updated/main_image,solution_updated/specifications',
  'the companys log says what happened to it');
reset role;
select ok(not exists (select 1 from marketplace.audit_events e where to_jsonb(e)::text ~ 'Arm|https') and not exists (select 1 from editorial.change_events e where to_jsonb(e)::text ~ 'Picker'),
  'and holds none of its text');
select is((select count(*) from marketplace.solution_terms) + (select count(*) from marketplace.solution_capabilities) + (select count(*) from marketplace.solution_specifications) + (select count(*) from marketplace.solution_media), 0::bigint,
  'nothing is left in the other tables');

-- Limits, the switch, and deleting the company
insert into marketplace.solutions (company_id, name) select '00000000-0000-4000-8000-000000004951', 'Bulk ' || n from generate_series(1, 50) n;
select pg_temp.act_as('00000000-0000-4000-8000-000000004901', 'aal1');
set local role authenticated;
select throws_ok($$select public.create_solution('00000000-0000-4000-8000-000000004951', 'One more')$$, 'P0001', null,
  'fifty is the most');
reset role;
insert into t select 'bulk', id from marketplace.solutions where name = 'Bulk 1';
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000004901', 'aal2');
set local role authenticated;
select throws_ok($$select public.company_solutions('00000000-0000-4000-8000-000000004951')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'switched off, nobody can list them');
select throws_ok($$select public.update_solution((select v from t where k = 'bulk'), 1, '{"name": "Changed"}', '{}')$$, '42501', $m$not_authorised: you cannot do this for that company$m$,
  'or change one');
select ok(not util.can_use_company_media('00000000-0000-4000-8000-000000004951/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png'),
  'or use the store');
reset role;
select is((select count(*) from marketplace.solutions where company_id = '00000000-0000-4000-8000-000000004951'), 50::bigint,
  'and nothing is lost');
delete from marketplace.companies where id = '00000000-0000-4000-8000-000000004951';
select is((select count(*) from marketplace.solutions), 0::bigint,
  'deleting the company deletes them');

select * from finish();
rollback;
