-- Studio profile import (one transaction; same rules as the Studio forms).
-- Staff: E ...2401 editor (importer)  S ...2402 senior_editor   Learner: L ...2409
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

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

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002401', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000002402', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002409');

-- A valid file; tests below change one part of it.
select set_config('t.doc', jsonb_build_object(
  'editor_confirmed_read', true,
  'entity', jsonb_build_object('canonical_name', 'Import Bot', 'slug', 'import-bot-024',
    'deployment_status_code', 'commercially_available', 'deployment_status_evidenced_on', '2026-12-20',
    'summary', 'A test robot.', 'non_affiliation_name', 'Example Maker'),
  'sources', jsonb_build_array(jsonb_build_object('key', 'sheet', 'url', 'https://example.test/import-bot',
    'publisher', 'Example Maker', 'title', 'Import Bot data sheet', 'tier', 'T2', 'fetch_mode', 'full', 'capture', 'server_copy',
    'text', 'Import Bot data sheet. Payload: 12 kg. Weight: 30 kg with battery.')),
  'claims', jsonb_build_array(
    jsonb_build_object('property', 'payload_kg', 'value_raw_text', '12 kg', 'unit', 'kg', 'evidence_class', 'MD',
      'confidence', 0.6, 'quotes', jsonb_build_array(jsonb_build_object('source', 'sheet', 'quote', 'Payload: 12 kg'))),
    jsonb_build_object('property', 'mass_kg', 'value_raw_text', '30 kg with battery', 'unit', 'kg', 'evidence_class', 'MD',
      'confidence', 0.6, 'quotes', jsonb_build_array(jsonb_build_object('source', 'sheet', 'quote', 'Weight: 30 kg with battery'))))
)::text, true);

-- 1-2: only editors import
select pg_temp.act_as(null);
set local role anon;
select throws_like($$select public.studio_import_entity_draft(current_setting('t.doc')::jsonb)$$, '%permission denied%',
  'visitors cannot import');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002409');
set local role authenticated;
select throws_like($$select public.studio_import_entity_draft(current_setting('t.doc')::jsonb)$$, '%not_authorised%',
  'signed-in readers cannot import');
reset role;

select pg_temp.act_as('00000000-0000-4000-8000-000000002401');
set local role authenticated;

-- 3-4: a quote that is not word for word fails the whole import, naming the claim
select throws_like($$select public.studio_import_entity_draft(jsonb_set(current_setting('t.doc')::jsonb,
    '{claims,1,quotes,0,quote}', '"Weight: 31 kg"'))$$,
  'import_failed: claim 2 (mass_kg) quote 1 — quote_not_found%', 'a quote missing from the source text fails and names the claim');
reset role;
select is((select count(*) from content.entities where slug = 'import-bot-024'), 0::bigint,
  'nothing is saved when one quote fails');
set local role authenticated;

-- 5-6: claims need quotes from a source in the file
select throws_like($$select public.studio_import_entity_draft(jsonb_set(current_setting('t.doc')::jsonb,
    '{claims,0,quotes,0,source}', '"elsewhere"'))$$,
  '%claim 1 (payload_kg) quote 1 — names a source the file does not have%', 'a quote must name a source in the file');
select throws_like($$select public.studio_import_entity_draft(jsonb_set(current_setting('t.doc')::jsonb,
    '{claims,0,quotes}', '[]'))$$,
  '%every claim needs 1 to 5 quotes%', 'a claim without a quote is refused');

-- 7a: the editor must confirm reading the sources
select throws_like($$select public.studio_import_entity_draft(current_setting('t.doc')::jsonb - 'editor_confirmed_read')$$,
  'read_confirmation_required%', 'an import without the read confirmation is refused');

-- 7-9: a valid file creates a draft with proposed claims and checked quotes
select set_config('t.entity', public.studio_import_entity_draft(current_setting('t.doc')::jsonb)::text, true);
reset role;
select is((select status::text from content.entities where id = current_setting('t.entity')::uuid), 'draft',
  'the profile is created as a draft');
select is((select count(*) from content.claims where entity_id = current_setting('t.entity')::uuid and status = 'proposed'),
  2::bigint, 'every claim starts as proposed');
select is((select count(*) from content.claim_references r join content.claims c on c.id = r.claim_id
            where c.entity_id = current_setting('t.entity')::uuid and r.quote_verified), 2::bigint,
  'every quote is verified against the stored source text');
select is((select capture || ':' || (confirmed_by = '00000000-0000-4000-8000-000000002401')::text
             from editorial.source_read_confirmations where entity_id = current_setting('t.entity')::uuid),
  'server_copy:true', 'the read confirmation is recorded with the editor and how the text was captured');
select throws_like($$update editorial.source_read_confirmations set capture = 'editor_paste'
                     where entity_id = current_setting('t.entity')::uuid$$,
  'append_only%', 'a read confirmation cannot be changed');
select set_config('t.claim', (select id from content.claims where entity_id = current_setting('t.entity')::uuid
  and property = 'payload_kg')::text, true);
set local role authenticated;

-- 10: the same web address cannot be imported twice
select throws_like($$select public.studio_import_entity_draft(current_setting('t.doc')::jsonb)$$,
  'import_failed: profile — %', 'a second profile with the same address is refused');

-- 11-12: robots without maker or model do not clash; the same model still does
reset role;
select lives_ok($$insert into content.entities (kind, canonical_name, slug) values ('robot', 'Second Bot', 'second-bot-024')$$,
  'a second robot without maker, model or variant can be created');
insert into content.entities (kind, canonical_name, slug, model) values ('robot', 'Model Bot', 'model-bot-024', 'MB-1');
select throws_like($$insert into content.entities (kind, canonical_name, slug, model) values ('robot', 'Model Bot 2', 'model-bot-2-024', 'mb-1')$$,
  '%uq_entities__resolution_key%', 'two robots with the same maker, model and variant still clash');
set local role authenticated;

select ok((select c.relrowsecurity and c.relforcerowsecurity from pg_catalog.pg_class c
           where c.oid = 'editorial.source_read_confirmations'::regclass),
  'read confirmations have forced row-level security');

-- 13-14: four eyes: the importer is the author; another editor reviews
select throws_like($$select public.record_review('claim',
    current_setting('t.claim')::uuid,
    'claim', 'accept')$$,
  '%self_review%', 'the importing editor cannot approve the imported claims');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002402');
set local role authenticated;
select lives_ok($$select public.record_review('claim',
    current_setting('t.claim')::uuid,
    'claim', 'accept')$$,
  'another editor can approve them');
reset role;

select * from finish();
rollback;
