-- DNX-01: a prepared concept draft is imported whole, or not at all.
-- Staff:  E ...4101 editor   L ...4102 senior_editor + creation_approval   U ...4103 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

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

-- The file: a real part, a research result, a projection from it (listed first), fiction, texts, a safeguard, a panel.
create or replace function pg_temp.doc(p_over jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object(
    'code_name', 'TEST TENT',
    'sources', jsonb_build_array(jsonb_build_object('key', 'study', 'url', 'https://example.test/tent-study',
      'publisher', 'Test Lab', 'title', 'Tent study', 'tier', 'T1',
      'text', 'Tent study. The tent opened by itself in 4 minutes. Tents are sold today.')),
    'elements', jsonb_build_array(
      jsonb_build_object('key', 'far', 'type', 'capability_claim', 'body', 'It opens in a storm.',
        'tier_code', 'hypothetical_extrapolation', 'source', 'study', 'quote', 'The tent opened by itself', 'basis', jsonb_build_array('opens')),
      jsonb_build_object('key', 'sold', 'type', 'component', 'body', 'Tents are sold today.',
        'tier_code', 'real_technology_foundation', 'source', 'study', 'quote', 'Tents are sold today.'),
      jsonb_build_object('key', 'opens', 'type', 'capability_claim', 'body', 'A tent opened by itself.',
        'tier_code', 'research_demonstrated', 'trl_band', 'trl_3_4', 'source', 'study', 'quote', 'opened by itself in 4 minutes'),
      jsonb_build_object('key', 'made-up', 'type', 'scenario_element', 'body', 'The made-up Tent Club.', 'tier_code', 'fictional')),
    'perspectives', jsonb_build_object(
      'dream', jsonb_build_object('sections', jsonb_build_object('human_benefits', 'People stay dry.'), 'companion', 'Not everyone has one.'),
      'nightmare', jsonb_build_object('content_note', 'A tent falls down.')),
    'safeguards', jsonb_build_array(
      jsonb_build_object('type', 'engineering', 'response', 'It stops when it is stuck.', 'actor', 'Tent Club', 'exists_today', false),
      jsonb_build_object('type', 'regulatory', 'response', 'Tents are checked.', 'actor', 'A regulator', 'reference', 'Test Rule 1', 'exists_today', true)),
    'panels', jsonb_build_array(jsonb_build_object('topic', 'Why tents are slow', 'body', 'Opening takes time and energy.',
      'would_need', 'It would need more energy.', 'elements', jsonb_build_array('opens', 'far')))) || p_over;
$$;
create or replace function pg_temp.import(p_over jsonb default '{}')
returns void language sql as $$
  select public.studio_import_concept_draft(pg_temp.doc(p_over), current_setting('t.concept')::uuid);
$$;
create or replace function pg_temp.concept()
returns jsonb language sql as $$ select public.studio_concept(current_setting('t.concept')::uuid); $$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004101', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004102', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000004103');
update editorial.staff_roles set capabilities = '{creation_approval}'
 where user_id = '00000000-0000-4000-8000-000000004102';
select pg_temp.act_as('00000000-0000-4000-8000-000000004101');
select set_config('t.concept', public.studio_propose_concept(jsonb_build_object(
  'code_name', 'Test Tent', 'hazard', 'standard', 'premise', 'FICTIONAL. A tent that opens by itself.',
  'rationale', 'It shows how a draft is imported.'))::text, true);

-- who and when
select ok(not has_function_privilege('anon', 'public.studio_import_concept_draft(jsonb, uuid)', 'execute'), 'visitors cannot import');
select throws_like($$select pg_temp.import()$$, 'concept_not_draft%', 'a proposal must be approved first');
select pg_temp.act_as('00000000-0000-4000-8000-000000004102');
select public.studio_decide_concept('accept', 'standard', current_setting('t.concept')::uuid, 'A reason that is long enough.',
  (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
    where c ->> 'id' = current_setting('t.concept')));
select pg_temp.act_as('00000000-0000-4000-8000-000000004103');
select throws_ok($$select pg_temp.import()$$, '42501', null, 'a learner cannot import');

-- a problem anywhere saves nothing, and is named
select pg_temp.act_as('00000000-0000-4000-8000-000000004101');
select throws_like($$select pg_temp.import('{"code_name": "TEST BOAT"}')$$, 'concept_name_mismatch%', 'the file must be for this concept');
select throws_like($$select pg_temp.import('{"elements": []}')$$, 'concept_import_empty%', 'a file without elements is refused');
select throws_like($$select pg_temp.import('{"sources": []}')$$, 'import_failed: element “sold” — import_unknown_key%', 'an element names a source of the file');
select throws_like($$select pg_temp.import(jsonb_build_object('sources', jsonb_build_array(
    pg_temp.doc() #> '{sources,0}' || '{"text": "Tent study. Tents are sold today. The page has changed since."}')))$$,
  'import_failed: element “opens” — quote_not_found%', 'every quote is checked word for word');
select throws_like($$select pg_temp.import('{"panels": [{"topic": "A panel", "body": "It rests on nothing in this file.", "would_need": "A source.", "elements": ["gone"]}]}')$$,
  'import_failed: science panel 1 — import_unknown_key%', 'a panel cites elements of the file');
select throws_like($$select pg_temp.import('{"safeguards": [{"type": "regulatory", "response": "Tents are checked.", "actor": "A regulator", "exists_today": true}]}')$$,
  'import_failed: safeguard 1 — safeguard_reference_required%', 'the rules of the forms apply');
select is(jsonb_array_length(pg_temp.concept() -> 'elements') + jsonb_array_length(pg_temp.concept() -> 'perspectives')
          + jsonb_array_length(pg_temp.concept() -> 'panels'), 0, 'nothing was saved by the failed imports');
select is((select count(*) from staging.sources where url like 'https://example.test/tent%')::int, 0, 'not even a source');

-- the import
select lives_ok($$select pg_temp.import()$$, 'a complete file is imported');
select is((select string_agg(e ->> 'body', ' ' order by n) from jsonb_array_elements(pg_temp.concept() -> 'elements') with ordinality as t(e, n)),
  'It opens in a storm. Tents are sold today. A tent opened by itself. The made-up Tent Club.', 'the elements keep the order of the file');
select is(pg_temp.concept() #>> '{elements,0,basis,0}', pg_temp.concept() #>> '{elements,2,id}', 'a projection points at its basis');
select is(pg_temp.concept() -> 'gaps', '[{"code": "too_few_elements", "element_id": null}]'::jsonb, 'every quote is verified, from a source read in full');
select is(pg_temp.concept() #>> '{perspectives,0,sections,human_benefits}', 'People stay dry.', 'the texts are there');
select is((select string_agg(m ->> 'response', ' ' order by n) from jsonb_array_elements(pg_temp.concept() -> 'safeguards') with ordinality as t(m, n)),
  'It stops when it is stuck. Tents are checked.', 'so are the safeguards, in order');
select is(jsonb_array_length(pg_temp.concept() #> '{panels,0,elements}'), 2, 'and the panel with what it cites');
select is((select count(*) from content.concept_elements e where e.concept_id = current_setting('t.concept')::uuid
            and e.created_by = '00000000-0000-4000-8000-000000004101')::int, 4, 'the importing editor is the author');
select throws_like($$select pg_temp.import()$$, 'concept_not_empty%', 'a second import does not overwrite anything');

select * from finish();
rollback;
