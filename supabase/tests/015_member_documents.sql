-- Early-access content for signed-in readers: who can read, notes stripped, who can import.
-- Staff: E ...1501 editor; S ...1503 senior editor; L ...1502 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);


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

create or replace function pg_temp.mk_staff(p_id uuid, p_role text)
returns void
language plpgsql
as $$
begin
  perform pg_temp.mk_user(p_id);
  insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
  values (p_id, p_role::editorial.staff_role, '{}', p_id);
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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001501', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001503', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000001502');

create temp table docs (v jsonb) on commit drop;
grant select on docs to authenticated, anon;
insert into docs values ($j${"documents": [
  {"slug": "test-page-015", "kind": "page", "area": "home", "title": "Test page", "sort_order": 1,
   "body": {"summary": "A page", "sections": [{"id": "a", "heading": "A",
     "blocks": [{"kind": "p", "content": ["Visible text"]}, {"kind": "note", "text": "Secret reviewer note"}]}]}},
  {"slug": "test-case-015", "kind": "case", "area": "conflict", "title": "Test case", "sort_order": 2,
   "body": {"summary": "A case", "minutes": 5, "steps": []}}
]}$j$);

-- 1-3: nobody reads the table directly
select pg_temp.act_as(null);
set local role anon;
select throws_ok($$select count(*) from editorial.member_documents$$, '42501', null, 'anon cannot read the table');
select throws_ok($$select public.member_documents()$$, '42501', null, 'anon cannot call the reader list');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001502');
set local role authenticated;
select throws_ok($$select count(*) from editorial.member_documents$$, '42501', null, 'a signed-in reader cannot read the table directly');

-- 4-6: only a senior editor imports
select throws_ok($$select public.studio_import_member_documents((select v from docs))$$, '42501', null,
  'a reader cannot import');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001501');
set local role authenticated;
select throws_ok($$select public.studio_import_member_documents((select v from docs))$$, '42501', null,
  'an editor cannot import');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001503');
set local role authenticated;
select is(public.studio_import_member_documents((select v from docs)), 2, 'a senior editor imports two documents');

-- 7-9: bad imports are refused, all or nothing
select throws_ok($$select public.studio_import_member_documents('{"documents": []}')$$, '22023', null, 'an empty import is refused');
select throws_ok($$select public.studio_import_member_documents('{"documents": [{"slug": "Bad Slug", "kind": "page", "area": "home", "title": "Bad", "body": {}}]}')$$,
  '22023', null, 'an invalid slug is refused');
select throws_ok($$select public.studio_import_member_documents('{"documents": [{"slug": "ok-doc-015", "kind": "page", "area": "home", "title": "Ok", "body": {}}, {"slug": "x"}]}')$$,
  '22023', null, 'a document without required fields is refused');
reset role;
select is((select count(*) from editorial.member_documents where slug = 'ok-doc-015'), 0::bigint,
  'a refused import changes nothing');

-- 11-13: a signed-in reader sees documents without notes
select pg_temp.act_as('00000000-0000-4000-8000-000000001502');
set local role authenticated;
select is((select count(*) from pg_catalog.jsonb_array_elements(public.member_documents()) x
            where x ->> 'slug' in ('test-page-015', 'test-case-015')), 2::bigint, 'a reader lists both imported documents');
select ok(public.member_document('test-page-015')::text like '%Visible text%', 'a reader sees the page text');
select ok(public.member_document('test-page-015')::text not like '%Secret reviewer note%', 'reviewers'' notes are removed for readers');
select is(public.member_document('no-such-doc'), null::jsonb, 'an unknown slug returns null');

-- 15-17: editors see notes; re-import replaces; delete needs a senior editor
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001501');
set local role authenticated;
select ok(public.studio_member_documents()::text like '%Secret reviewer note%', 'editors see reviewers'' notes');
select throws_ok($$select public.studio_delete_member_document('test-case-015')$$, '42501', null, 'an editor cannot remove a document');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001503');
set local role authenticated;
select ok(public.studio_delete_member_document('test-case-015'), 'a senior editor removes a document');
reset role;

select * from finish();
rollback;
