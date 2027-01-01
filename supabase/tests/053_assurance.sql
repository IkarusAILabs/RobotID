-- Assurance (ADR-020, ADR-025): what a company may state and must explain, documents and who reads them,
-- that only reviewers reach the upper levels and two have to agree, what ends a review, that nothing
-- expired looks current, and that there is no total anywhere.
-- Company A ...5351: owner ...5301, admin ...5302, contributor ...5303. Company B ...5352: owner ...5304.
-- Reviewers ...5305, ...5306 and ...5307, who belongs to company A. Moderator ...5308. Admin ...5309
begin;
create extension if not exists pgtap with schema extensions;

select plan(168);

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

-- The label of a statement, by the code or name of what it is about
create or replace function pg_temp.label(p_part jsonb, p_claims jsonb, p_about text)
returns text
language sql
as $$
  select a ->> 'label' from jsonb_array_elements(p_part) a, jsonb_array_elements(p_claims) c
   where a ->> 'claim' = c ->> 'id' and p_about in (c ->> 'code', c ->> 'name');
$$;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"public"' where key = 'registration_mode';
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';
select pg_temp.sign_up('00000000-0000-4000-8000-000000005301', 'owner@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005302', 'admin@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005303', 'contrib@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005304', 'rival@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005305', 'first@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005306', 'second@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005307', 'both@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005308', 'moderator@assurance.test');
select pg_temp.sign_up('00000000-0000-4000-8000-000000005309', 'staff@assurance.test');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000005309', 'admin', '{}', '00000000-0000-4000-8000-000000005309'),
  ('00000000-0000-4000-8000-000000005305', 'editor', '{evidence_review}', '00000000-0000-4000-8000-000000005309'),
  ('00000000-0000-4000-8000-000000005306', 'editor', '{evidence_review}', '00000000-0000-4000-8000-000000005309'),
  ('00000000-0000-4000-8000-000000005307', 'editor', '{evidence_review}', '00000000-0000-4000-8000-000000005309'),
  ('00000000-0000-4000-8000-000000005308', 'editor', '{marketplace_moderation}', '00000000-0000-4000-8000-000000005309');
insert into marketplace.companies (id, name, legal_name, summary, country_code) values
  ('00000000-0000-4000-8000-000000005351', 'Arms Ltd', 'Arms Limited', 'Arms for workshops.', 'GB'), ('00000000-0000-4000-8000-000000005352', 'Company B', null, null, 'GB');
insert into marketplace.company_members (company_id, user_id, role) values
  ('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005301', 'owner'), ('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005302', 'admin'), ('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005303', 'contributor'), ('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005307', 'contributor'),
  ('00000000-0000-4000-8000-000000005352', '00000000-0000-4000-8000-000000005304', 'owner');
insert into marketplace.solutions (id, company_id, name) values ('00000000-0000-4000-8000-000000005361', '00000000-0000-4000-8000-000000005351', 'Bench Arm'), ('00000000-0000-4000-8000-000000005362', '00000000-0000-4000-8000-000000005351', 'Tray'), ('00000000-0000-4000-8000-000000005364', '00000000-0000-4000-8000-000000005352', 'Cart');
create temp table t (k text primary key, v uuid) on commit drop;
grant select, insert on t to anon, authenticated;

-- Who can reach what
select is((select count(*) from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'marketplace' and c.relname in ('frameworks', 'claims', 'evidence_documents', 'claim_evidence', 'evidence_reviews')
              and c.relrowsecurity and c.relforcerowsecurity
              and not pg_catalog.has_any_column_privilege('anon', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_any_column_privilege('authenticated', c.oid, 'select, insert, update, references')
              and not pg_catalog.has_table_privilege('authenticated', c.oid, 'delete, truncate, trigger')), 5::bigint, 'the five tables have row-level security and no rights for anyone signed in or out');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'marketplace' and (pg_catalog.has_function_privilege('anon', p.oid, 'execute')
              or pg_catalog.has_function_privilege('authenticated', p.oid, 'execute'))), 0::bigint, 'nobody can call the inner functions');
select is((select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('marketplace_frameworks', 'company_assurance', 'save_framework_claim',
              'remove_framework_claim', 'update_solution_security', 'add_evidence', 'set_claim_evidence', 'withdraw_evidence',
              'studio_evidence', 'studio_evidence_item', 'studio_review_evidence', 'evidence_file', 'admin_unused_evidence')
              and pg_catalog.has_function_privilege('authenticated', p.oid, 'execute')
              and not pg_catalog.has_function_privilege('anon', p.oid, 'execute')), 13::bigint, 'a visitor who is not signed in can call none of the thirteen functions');
select ok(not exists (select 1 from information_schema.columns c where c.table_schema = 'marketplace'
              and c.table_name in ('frameworks', 'claims', 'evidence_documents', 'claim_evidence', 'evidence_reviews')
              and c.column_name ~ 'score|grade|rating|percent|total|badge|certified'), 'there is no column for a score, a grade or a badge');
select is((select applies_to from marketplace.frameworks where code = 'iso_27001'), 'organisation', 'information security management is about an organisation');
select is((select count(*) from marketplace.taxonomy_terms where kind = 'security'), 16::bigint, 'there are sixteen cybersecurity topics');

-- Standards and laws: what a company states, and why
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_10218_1", "answer": "declared", "basis": "followed", "edition": "2025", "detail": ""}')$$, '22023', 'reason_required: say why it matters for this, or why it does not apply', 'a statement says why the standard matters here');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_13482", "answer": "not_applicable", "basis": "", "edition": "2025", "detail": ""}')$$, '22023', 'reason_required: say why it matters for this, or why it does not apply', 'and "not applicable" says why not');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_10218_1", "answer": "declared", "basis": "certified", "edition": "2025", "detail": "We did it."}')$$, '22023', null, 'what was done comes from a list');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_10218_1", "answer": "verified", "basis": "followed", "edition": "2025", "detail": "We did it."}')$$, '22023', null, 'a company cannot answer that it is verified');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_27001", "answer": "declared", "basis": "third_party", "edition": "2025", "detail": "Our office."}')$$, '22023', 'framework_scope: this one is not about a product', 'a standard for organisations cannot be stated of a robot');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_99999", "answer": "declared", "basis": "followed", "edition": "2025", "detail": "We did it."}')$$, '22023', null, 'a code that is not on the list is refused');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "", "answer": "declared", "basis": "followed", "edition": "2025", "detail": "We did it."}')$$, '22023', null, 'and something else needs a name');
insert into t select 'c1', public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_10218_1", "answer": "declared", "basis": "third_party", "edition": "2025", "detail": "The arm is used beside people."}');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_10218_1", "answer": "declared", "basis": "followed", "edition": "2025", "detail": "Again."}')$$, 'P0001', 'claim_exists: there is a statement about this already', 'one statement about one standard');
select lives_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_13482", "answer": "not_applicable", "basis": "", "edition": "2025", "detail": "It is not for personal care."}')$$, 'one that does not apply is stated with the reason');
select lives_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"name": "Farm rule 12", "answer": "not_disclosed", "detail": "ignored"}')$$, 'a rule we do not list is named by the company');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"name": "FARM RULE 12", "answer": "not_disclosed"}')$$, 'P0001', null, 'once');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"name": "ISO 27001:2022", "answer": "declared", "basis": "third_party", "detail": "Our office."}')$$, '22023', 'framework_listed: choose ISO/IEC 27001 from the list', 'a typed name does not get past what the list says');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, 1, '{"framework": "iso_12100", "answer": "declared", "basis": "followed", "edition": "2025", "detail": "All of it."}')$$, 'P0001', null, 'an older page does not overwrite a newer one');
select throws_ok($$select public.save_framework_claim('00000000-0000-4000-8000-000000005351', null, null, (public.company_assurance('00000000-0000-4000-8000-000000005351') ->> 'revision')::int, '{"framework": "iso_9001", "answer": "declared", "basis": "third_party", "edition": "2025", "detail": "Our workshop."}')$$, '42501', 'not_authorised: you cannot do this for that company', 'a contributor cannot speak for the company itself');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'supplier_declared', 'what is stated without a document is labelled as stated');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_13482') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'not_applicable', 'not applicable has its own label');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'Farm rule 12') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'not_disclosed', 'and so has not disclosed');
select ok((public.solution_workspace('00000000-0000-4000-8000-000000005361') -> 'gaps') ? 'product_version', 'a statement needs to say which version of the product it is about');
select ok(not (public.solution_workspace('00000000-0000-4000-8000-000000005362') -> 'gaps') ? 'product_version', 'a solution without one does not');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', null, 1, '{"framework": "iso_12100", "answer": "declared", "basis": "followed", "edition": "2025", "detail": "All."}')$$, '42501', 'not_authorised: you cannot do this for that company', 'another company cannot state anything about it');
select throws_ok($$select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005364', (select v from t where k = 'c1'), 1, '{"framework": "iso_12100", "answer": "declared", "basis": "followed", "edition": "2025", "detail": "All."}')$$, 'P0002', null, 'or change a statement by naming its own solution');
select throws_ok($$select public.remove_framework_claim((select v from t where k = 'c1'), 1)$$, '42501', 'not_authorised: you cannot do this for that company', 'or remove one');
select throws_ok($$select public.remove_framework_claim('00000000-0000-4000-8000-000000005399', 1)$$, '42501', 'not_authorised: you cannot do this for that company', 'one that does not exist gives the same answer');
select throws_ok($$select public.company_assurance('00000000-0000-4000-8000-000000005351')$$, '42501', 'not_authorised: you cannot do this for that company', 'or read what the company works with');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select throws_ok($$select public.save_framework_claim('00000000-0000-4000-8000-000000005351', null, null, (public.company_assurance('00000000-0000-4000-8000-000000005351') ->> 'revision')::int, '{"framework": "iso_12100", "answer": "declared", "basis": "followed", "edition": "2025", "detail": "All."}')$$, '22023', 'framework_scope: this one is not about an organisation', 'a product standard cannot be stated of a company');
insert into t select 'co', public.save_framework_claim('00000000-0000-4000-8000-000000005351', null, null, (public.company_assurance('00000000-0000-4000-8000-000000005351') ->> 'revision')::int, '{"framework": "iso_9001", "answer": "declared", "basis": "third_party", "edition": "2025", "detail": "Our workshop in Leeds."}');
select is((select pg_temp.label(w -> 'assurance', w -> 'claims', 'iso_9001') from public.company_assurance('00000000-0000-4000-8000-000000005351') w), 'supplier_declared', 'an admin states something about the company');
select is(public.solution_workspace('00000000-0000-4000-8000-000000005361') #>> '{listing,company,claims,0,code}', 'iso_9001', 'it is part of what a listing says about the company');

-- Cybersecurity
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select throws_ok($$select public.update_solution_security('00000000-0000-4000-8000-000000005361', (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"secure_boot": {"answer": "implemented"}}')$$, '22023', null, 'a safeguard says how it works');
select throws_ok($$select public.update_solution_security('00000000-0000-4000-8000-000000005361', (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"secure_boot": {"answer": "not_applicable", "detail": " "}}')$$, '22023', null, 'and not applicable says why');
select throws_ok($$select public.update_solution_security('00000000-0000-4000-8000-000000005361', (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"autonomy": {"answer": "implemented", "detail": "Yes."}}')$$, '22023', null, 'only our topics');
select throws_ok($$select public.update_solution_security('00000000-0000-4000-8000-000000005361', (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"secure_boot": {"answer": "secure", "detail": "Yes."}}')$$, '22023', null, 'and only the five answers');
select lives_ok($$select public.update_solution_security('00000000-0000-4000-8000-000000005361', (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"secure_boot": {"answer": "implemented", "detail": "Signed images."}, "encryption": {"answer": "partially_implemented", "detail": "Not at rest."}, "sbom": {"answer": "not_implemented"}, "cloud_infrastructure": {"answer": "not_applicable", "detail": "It has none."}, "incident_response": {"answer": "not_disclosed"}}')$$, 'all five answers can be given');
select is((select string_agg(c ->> 'code' || ':' || coalesce(c ->> 'control', c ->> 'answer'), ',' order by c ->> 'code') from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005361') #> '{document,claims}') c where c ->> 'subject' = 'security'), 'cloud_infrastructure:not_applicable,encryption:partially_implemented,incident_response:not_disclosed,sbom:not_implemented,secure_boot:implemented', 'and are kept as they were given');
select ok(public.solution_workspace('00000000-0000-4000-8000-000000005361')::text !~* 'score|percent|grade', 'with no score anywhere');
reset role;
select set_config('request.jwt.claims', '', true);
insert into t select 'boot', id from marketplace.claims where solution_id = '00000000-0000-4000-8000-000000005361' and topic_code = 'secure_boot';
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select public.update_solution_security('00000000-0000-4000-8000-000000005361', (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"secure_boot": {"answer": "implemented", "detail": "Signed images only."}, "incident_response": {"answer": "not_disclosed"}}');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select string_agg(topic_code || ':' || (id = (select v from t where k = 'boot')), ',' order by topic_code) from marketplace.claims where solution_id = '00000000-0000-4000-8000-000000005361' and topic_code is not null), 'incident_response:false,secure_boot:true', 'a topic left out has no answer again, and one that is kept stays the same statement');
select is((select string_agg(coalesce(marketplace.listed_framework(n), '-'), ',' order by o) from unnest(array['iso9001', 'Machinery Directive 2006/42/EC', 'CE', 'EN ISO 13849-1:2023', 'ISO 13849-2', 'EN 1525']) with ordinality x(n, o)), 'ISO 9001,EU Machinery Directive,CE marking,ISO 13849-1,-,-', 'it is known by name, title or number, and a neighbour is not');

-- Documents. A plain Postgres has no list of stored files, so a stand-in is made there, as in 049.
do $$
begin
  if pg_catalog.to_regclass('storage.objects') is null then
    create schema if not exists storage;
    create table storage.objects (bucket_id text, name text, created_at timestamptz default now());
  end if;
  execute $q$insert into storage.objects (bucket_id, name, created_at)
    select 'marketplace-evidence', co || '/' || repeat(c, 64) || '.pdf', now() - interval '2 days'
      from unnest(array['00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005352']) co,
           unnest(array['a', 'b', 'c', 'd', 'f']) c$q$;
end
$$;
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('e', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, 'P0002', 'file_not_stored: the file is not there', 'a document needs its file');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', false)$$, '22023', 'rights_required: confirm that you may give us the document', 'a document needs permission');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005352', '00000000-0000-4000-8000-000000005352' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, '42501', 'not_authorised: you cannot do this for that company', 'it goes to a company the person belongs to');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005352' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, '22023', null, 'and its file to the same one');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.exe', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, '22023', null, 'programs are refused');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 9000000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, '22023', null, 'and files over 8 MB');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "seal", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, '22023', null, 'a kind comes from the list');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "x", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, '22023', 'incomplete_document: say what it is, who issued it and what it covers', 'its title, issuer and scope are needed');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "", "expires_on": ""}', true)$$, '22023', null, 'and the day it was issued');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-02-30", "expires_on": ""}', true)$$, '22023', 'invalid_dates: enter real dates', 'which has to exist');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2999-01-01", "expires_on": ""}', true)$$, '22023', null, 'and not lie in the future');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": "2025-01-01"}', true)$$, '22023', null, 'it cannot expire before it was issued');
insert into t select 'd1', public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": "2999-01-01"}', true);
insert into t select 'd2', public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('b', 64) || '.pdf', 2000, '{"type": "declaration", "title": "Declaration of the maker", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true);
insert into t select 'old', public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('c', 64) || '.pdf', 2000, '{"type": "test_report", "title": "Old test report", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2023-06-01", "expires_on": "2024-06-01"}', true);
insert into t select 'spare', public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('d', 64) || '.pdf', 2000, '{"type": "other", "title": "A file by mistake", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true);
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, 'P0001', 'document_exists: you have added this file before', 'the same file is not added twice');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
insert into t select 'db', public.add_evidence('00000000-0000-4000-8000-000000005352', '00000000-0000-4000-8000-000000005352' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true);
select throws_ok($$select public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'db')]::uuid[])$$, '42501', 'not_authorised: you cannot do this for that company', 'another company cannot attach a document');
select throws_ok($$select public.evidence_file((select v from t where k = 'd1'))$$, '42501', 'not_authorised: you cannot open this', 'or open one');
select ok(not util.can_use_company_evidence('00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf'), 'or reach the file in the store');
select throws_ok($$select public.withdraw_evidence((select v from t where k = 'd1'))$$, '42501', 'not_authorised: you cannot do this for that company', 'or withdraw it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select throws_ok($$select public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'db')]::uuid[])$$, 'P0002', 'document_not_found: that document is gone', 'a document of another company cannot be attached');
select throws_ok($$select public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'd1'), (select v from t where k = 'db')]::uuid[])$$, 'P0002', null, 'not even beside one of its own');
select ok(public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'd1')]::uuid[]), 'its own can');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'document_supplied', 'and the label says that a document was supplied');
select ok(public.set_claim_evidence((select v from t where k = 'boot'), array[(select v from t where k = 'd2')]::uuid[]), 'a document can support a safeguard');
select throws_ok($$select public.set_claim_evidence((select v from t where k = 'co'), array[(select v from t where k = 'd1')]::uuid[])$$, '42501', 'not_authorised: you cannot do this for that company', 'but a contributor does not change what the company states about itself');
select is(public.evidence_file((select v from t where k = 'd1')) ->> 'name', 'certificate-of-the-arm.pdf', 'a member can open a document');
select ok(public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'old')]::uuid[]), 'an expired document can be attached');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'expired', 'but never looks current');
select ok(public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'd1'), (select v from t where k = 'old')]::uuid[]), 'next to a current one');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'document_supplied', 'the current one counts');
select is((select string_agg(d ->> 'label', ',' order by d ->> 'label') from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005361') -> 'assurance') a, jsonb_array_elements(a -> 'documents') d where a ->> 'claim' = (select v from t where k = 'c1')::text), 'document_supplied,expired', 'and the other still says that it has expired');
select public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'd1')]::uuid[]);
select is(public.withdraw_evidence((select v from t where k = 'spare')), '00000000-0000-4000-8000-000000005351' || '/' || repeat('d', 64) || '.pdf', 'a contributor takes back a file that nothing ever named, and the website deletes it');
reset role;
select set_config('request.jwt.claims', '', true);
select ok(not exists (select 1 from marketplace.evidence_documents where id = (select v from t where k = 'spare')), 'nothing of it is kept');
select throws_ok($$update marketplace.evidence_documents set title = 'Better' where id = (select v from t where k = 'd1')$$, 'P0001', null, 'what is known about a document cannot be changed by anyone');

-- Nobody reviews a draft
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal2');
set local role authenticated;
select is(public.studio_evidence(), '[]'::jsonb, 'reviewers do not see documents of a draft');
select ok(not util.can_review_evidence_file('00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf'), 'or open their files');
select throws_ok($$select public.evidence_file((select v from t where k = 'd1'))$$, '42501', null, 'by any way');

-- Submitting: a copy with the statements in it
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.solutions set summary = 'Sorts parts.', description = 'An arm.', stage = 'pilot', problem = 'By hand.',
  how_it_solves = 'It picks.', limitations = 'Dry parts.', slug = 'arms-ltd-bench-arm', product_version = '2' where id = '00000000-0000-4000-8000-000000005361';
insert into marketplace.solution_terms values ('00000000-0000-4000-8000-000000005361', 'manufacturing'), ('00000000-0000-4000-8000-000000005361', 'assembly'), ('00000000-0000-4000-8000-000000005361', 'robot_arm');
insert into marketplace.solution_capabilities select '00000000-0000-4000-8000-000000005361'::uuid, code, 'not_disclosed'::marketplace.capability_answer from marketplace.taxonomy_terms where kind = 'capability';
insert into marketplace.solution_media (solution_id, storage_path, alt_text, is_main) values ('00000000-0000-4000-8000-000000005361', '00000000-0000-4000-8000-000000005351' || '/' || repeat('e', 64) || '.png', 'The arm on a bench.', true);
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select public.set_claim_evidence((select v from t where k = 'co'), array[(select v from t where k = 'd2')]);
insert into t select 'v1', public.submit_solution('00000000-0000-4000-8000-000000005361', public.solution_workspace('00000000-0000-4000-8000-000000005361') #>> '{listing,content_hash}', true);
select is((select count(*) from jsonb_array_elements(public.solution_workspace('00000000-0000-4000-8000-000000005361') #> '{document,claims}') c), 5::bigint, 'five statements are in the draft');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select solution #>> '{claims,0,documents,0,title}' from marketplace.solution_versions where id = (select v from t where k = 'v1')), 'Certificate of the arm', 'the copy names the documents');
select ok((select solution::text || company::text from marketplace.solution_versions where id = (select v from t where k = 'v1')) !~ repeat('a', 64), 'without the hash, which is the address of the file');

-- Reviewing
select pg_temp.act_as('00000000-0000-4000-8000-000000005301', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_evidence()$$, '42501', null, 'the list is not for companies');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal1');
set local role authenticated;
select throws_ok($$select public.studio_evidence()$$, '42501', null, 'nor for a reviewer without the authenticator app');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005308', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_evidence()$$, '42501', null, 'nor for a moderator');
select ok(not util.can_review_evidence_file('00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf'), 'who cannot open the files either');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005307', 'aal2');
set local role authenticated;
select is(public.studio_evidence(), '[]'::jsonb, 'a reviewer does not see those of their own company');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal2');
set local role authenticated;
select is((select string_agg((e ->> 'about') || ':' || (e ->> 'state'), ',' order by e ->> 'about') from jsonb_array_elements(public.studio_evidence()) e), 'ISO 10218-1:new,ISO 9001:new,Secure start-up (secure boot):new', 'another one sees each document with its statement');
select ok(util.can_review_evidence_file('00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf'), 'and can open the file');
select ok(public.studio_evidence()::text !~ 'assurance.test|0000000053[0]', 'but does not see who supplied it');
select is(public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'product_version', '2', 'they see which version it is about');
select is(public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) #>> '{document,file_hash}', repeat('a', 64), 'and the hash of the file');
select throws_ok($$select public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd2'))$$, 'P0002', null, 'a document that the copy does not name for that statement is not found');
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'review_hash'), 'document_verified', '{identity,complete}', null)$$, '22023', 'checks_required: confirm each thing you checked', 'all four checks are needed');
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'review_hash'), 'independently_assessed', '{identity,complete,dates,scope}', null)$$, '22023', null, 'and two more for an independent assessment');
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'review_hash'), 'certified', '{identity,complete,dates,scope}', null)$$, '22023', null, 'nobody can certify');
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'review_hash'), 'not_accepted', '{identity,complete,dates,scope}', null)$$, '22023', null, 'a refusal needs a message');
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), repeat('0', 64), 'document_verified', '{identity,complete,dates,scope}', null)$$, 'P0001', 'changed_since: this is not what you read', 'the review is about what was read');
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'boot'), (select v from t where k = 'd2'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'boot'), (select v from t where k = 'd2')) ->> 'review_hash'), 'independently_assessed', '{identity,complete,dates,scope,independent,names_product}', null)$$, '22023', 'not_independent: a document of this kind is not an independent assessment', 'the declaration of a company is not independent');
select is(public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'boot'), (select v from t where k = 'd2'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'boot'), (select v from t where k = 'd2')) ->> 'review_hash'), 'document_verified', '{identity,complete,dates,scope}', null), 'document_verified', 'they verify one document');
select is(public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'review_hash'), 'independently_assessed', '{identity,complete,dates,scope,independent,names_product}', null), 'document_verified', 'one opinion that it was independently assessed is not enough');
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'review_hash'), 'independently_assessed', '{identity,complete,dates,scope,independent,names_product}', null)$$, 'P0001', 'second_reviewer: you have said so; another reviewer has to agree', 'and the same person cannot agree with themselves');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'document_verified', 'until then the label is "document verified"');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005307', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), repeat('0', 64), 'document_verified', '{identity,complete,dates,scope}', null)$$, '42501', null, 'a reviewer cannot decide about their own company');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005306', 'aal2');
set local role authenticated;
select is((select e ->> 'state' from jsonb_array_elements(public.studio_evidence()) e where e ->> 'about' = 'ISO 10218-1'), 'second', 'a second reviewer sees that they have to agree');
select is(public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'review_hash'), 'independently_assessed', '{identity,complete,dates,scope,independent,names_product}', null), 'independently_assessed', 'and when they do, the level is reached');
select is(public.studio_review_evidence((select v from t where k = 'v1'), (select v from t where k = 'co'), (select v from t where k = 'd2'), (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'co'), (select v from t where k = 'd2')) ->> 'review_hash'), 'not_accepted', '{}', 'The declaration is about the product, not the workshop.'), 'document_supplied', 'a document that does not fit is not accepted');
select is((select string_agg((e ->> 'about') || ':' || (e ->> 'state'), ',' order by e ->> 'about') from jsonb_array_elements(public.studio_evidence()) e), 'ISO 10218-1:done,ISO 9001:refused,Secure start-up (secure boot):done', 'nothing is left to do, and what was decided can still be put right');
reset role;
select set_config('request.jwt.claims', '', true);
grant usage on schema marketplace to authenticated; grant select on marketplace.audit_events to authenticated;
select pg_temp.act_as('00000000-0000-4000-8000-000000005308', 'aal2');
set local role authenticated;
select is((select count(*) from marketplace.audit_events where company_id = '00000000-0000-4000-8000-000000005351' and event like 'evidence%'), 0::bigint, 'a moderator does not read who supplied or reviewed a document');
select ok((select count(*) from marketplace.audit_events where company_id = '00000000-0000-4000-8000-000000005351') > 0, 'only what concerns listings');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'independently_assessed', 'the company sees the label');
select is((select string_agg(a ->> 'note', ',') from jsonb_array_elements(public.company_assurance('00000000-0000-4000-8000-000000005351') -> 'answers') a where a ->> 'note' is not null), 'The declaration is about the product, not the workshop.', 'and what we wrote');
select ok(public.company_assurance('00000000-0000-4000-8000-000000005351')::text !~ 'assurance.test|00000000530', 'not who reviewed');
select is((select count(*) from jsonb_array_elements(public.company_workspace('00000000-0000-4000-8000-000000005351') -> 'history') h where h ->> 'event' = 'evidence_reviewed' and h ->> 'actor' is null), 4::bigint, 'the history says that it happened, and does not name us');
reset role;
select set_config('request.jwt.claims', '', true);
select throws_ok($$update marketplace.evidence_reviews set level = 'independently_assessed', opinion = 'independently_assessed'$$, 'P0001', null, 'a review cannot be changed by anyone');

-- The published page
update marketplace.solution_versions set state = 'published', decided_at = now() where id = (select v from t where k = 'v1');
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'independently_assessed', 'readers see the label');
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_9001') from public.marketplace_listing('arms-ltd-bench-arm') l), 'document_supplied', 'a refusal leaves "document supplied"');
select ok(public.marketplace_listing('arms-ltd-bench-arm')::text !~ 'not the workshop|Arms Limited', 'and is not published');
select is(jsonb_array_length(public.marketplace_listing('arms-ltd-bench-arm') -> 'security_topics'), 16, 'every topic is listed, answered or not');
select ok(public.marketplace_listing('arms-ltd-bench-arm')::text !~* 'score|percent|badge|certified', 'with no score or badge');
select throws_ok($$select public.evidence_file((select v from t where k = 'd1'))$$, '42501', null, 'readers cannot open the file');
select is(jsonb_array_length(public.marketplace_frameworks()), 22, 'they can read what the standards are about');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal2');
set local role authenticated;
select is((select string_agg((r ->> 'opinion') || ':' || (r ->> 'exact'), ',' order by r ->> 'opinion') from jsonb_array_elements(public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'boot'), (select v from t where k = 'd2')) -> 'reviews') r), 'document_verified:true,not_accepted:false', 'a reviewer also reads what was found about the same file for something else');
select ok(public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'boot'), (select v from t where k = 'd2'))::text !~ 'assurance.test|00000000530', 'without names');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005308', 'aal2');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', l #> '{solution,claims}', 'secure_boot') from public.studio_listing((select v from t where k = 'v1')) l), 'document_verified', 'a moderator sees the labels too');

-- Who supplied an earlier copy
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.solution_versions (solution_id, version_no, solution, company, content_hash, image_paths, statement, submitted_by, submitted_at)
  select v.solution_id, 2, v.solution, v.company, v.content_hash, v.image_paths, v.statement, '00000000-0000-4000-8000-000000005305', v.submitted_at - interval '1 day' from marketplace.solution_versions v where v.id = (select v from t where k = 'v1');
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal2');
set local role authenticated;
select ok((public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'own')::boolean, 'a reviewer who submitted any copy with the statement cannot review it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005306', 'aal2');
set local role authenticated;
select ok(not (public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1')) ->> 'own')::boolean, 'another one can');
reset role;
select set_config('request.jwt.claims', '', true);
delete from marketplace.solution_versions where solution_id = '00000000-0000-4000-8000-000000005361' and version_no = 2;

-- What ends a review
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', (select v from t where k = 'c1'), (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_10218_1", "answer": "declared", "basis": "third_party", "edition": "2025", "detail": "Now also with a longer reach."}');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'document_supplied', 'another wording of the statement');
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'independently_assessed', 'which does not touch the published one');
select public.save_framework_claim(null, '00000000-0000-4000-8000-000000005361', (select v from t where k = 'c1'), (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int, '{"framework": "iso_10218_1", "answer": "declared", "basis": "third_party", "edition": "2025", "detail": "The arm is used beside people."}');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'independently_assessed', 'the same wording again is the same statement');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.solutions set product_version = '3' where id = '00000000-0000-4000-8000-000000005361';
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'document_supplied', 'another version of the product');
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'secure_boot') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'document_supplied', 'for every statement about it');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.solutions set product_version = '2' where id = '00000000-0000-4000-8000-000000005361';
insert into marketplace.evidence_reviews (company_id, document_id, review_hash, subject, opinion, level, checks)
  select '00000000-0000-4000-8000-000000005351'::uuid, (select v from t where k = 'd2'), marketplace.hash_of(s.subject), s.subject, 'document_verified', 'document_verified', '{identity,complete,dates,scope}'::text[]
    from (select marketplace.review_subject('00000000-0000-4000-8000-000000005351', null, null, company, company #> '{claims,0}', (select v from t where k = 'd2')) as subject from marketplace.solution_versions where id = (select v from t where k = 'v1')) s;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_9001') from public.marketplace_listing('arms-ltd-bench-arm') l), 'document_verified', 'a statement about the company holds');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.companies set name = 'Somebody Else', legal_name = 'Somebody Else Limited' where id = '00000000-0000-4000-8000-000000005351';
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_9001') from public.marketplace_listing('arms-ltd-bench-arm') l), 'document_supplied', 'until the company becomes another one');
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'independently_assessed', 'while those about the product stay');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.evidence_reviews (company_id, document_id, review_hash, subject, opinion, level, checks)
  select '00000000-0000-4000-8000-000000005351'::uuid, (select v from t where k = 'd2'), marketplace.hash_of(s.subject), s.subject, 'document_verified', 'document_verified', '{identity,complete,dates,scope}'::text[]
    from (select marketplace.review_subject('00000000-0000-4000-8000-000000005351', null, null, d, d #> '{claims,0}', (select v from t where k = 'd2')) as subject from marketplace.company_document('00000000-0000-4000-8000-000000005351') d) s;
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select is((select pg_temp.label(w -> 'assurance', w -> 'claims', 'iso_9001') from public.company_assurance('00000000-0000-4000-8000-000000005351') w), 'document_verified', 'a check under the new name counts for the new name');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_9001') from public.marketplace_listing('arms-ltd-bench-arm') l), 'document_supplied', 'and not for a page that still shows the old one');

-- Time
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.evidence_reviews (company_id, solution_id, document_id, review_hash, subject, opinion, level, checks, reviewed_at)
  select r.company_id, r.solution_id, r.document_id, r.review_hash, r.subject, 'document_verified', 'document_verified', r.checks, now() - interval '13 months'
    from marketplace.evidence_reviews r where r.document_id = (select v from t where k = 'd2') and r.solution_id = '00000000-0000-4000-8000-000000005361';
insert into marketplace.evidence_reviews (company_id, solution_id, document_id, review_hash, subject, opinion, level, checks, reviewed_at)
  select r.company_id, r.solution_id, r.document_id, r.review_hash, r.subject, r.opinion, r.level, r.checks, now() - interval '13 months'
    from marketplace.evidence_reviews r where r.document_id = (select v from t where k = 'd1') and r.level = 'independently_assessed' order by r.id limit 1;
insert into marketplace.evidence_reviews (company_id, solution_id, document_id, review_hash, subject, opinion, level, checks, reviewed_at)
  select r.company_id, r.solution_id, r.document_id, r.review_hash, r.subject, r.opinion, r.level, r.checks, now() - interval '2 months'
    from marketplace.evidence_reviews r where r.document_id = (select v from t where k = 'd1') and r.level = 'independently_assessed' order by r.id limit 1;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'review_required', 'two opinions hold from the older one');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.evidence_reviews (company_id, solution_id, document_id, review_hash, subject, opinion, level, checks, reviewed_at)
  select r.company_id, r.solution_id, r.document_id, r.review_hash, r.subject, r.opinion, r.level, r.checks, now() - interval '1 day'
    from marketplace.evidence_reviews r where r.document_id = (select v from t where k = 'd1') and r.level = 'independently_assessed' order by r.id limit 1;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'independently_assessed', 'until both are recent again');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'secure_boot') from public.marketplace_listing('arms-ltd-bench-arm') l), 'review_required', 'a check older than a year needs another look');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal2');
set local role authenticated;
select is((select e ->> 'state' from jsonb_array_elements(public.studio_evidence()) e where e ->> 'about' like 'Secure%'), 'again', 'and is on the list of the reviewers');
reset role;
select set_config('request.jwt.claims', '', true);
insert into marketplace.evidence_reviews (company_id, solution_id, document_id, review_hash, subject, opinion, level, checks)
  select '00000000-0000-4000-8000-000000005351'::uuid, '00000000-0000-4000-8000-000000005361'::uuid, (select v from t where k = 'old'), marketplace.hash_of(s.subject), s.subject, 'document_verified', 'document_verified', '{identity,complete,dates,scope}'::text[]
    from (select marketplace.review_subject('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005361', solution, company, solution #> '{claims,0}', (select v from t where k = 'old')) as subject from marketplace.solution_versions where id = (select v from t where k = 'v1')) s;
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'old')]::uuid[]);
select is((select pg_temp.label(w -> 'assurance', w #> '{document,claims}', 'iso_10218_1') from public.solution_workspace('00000000-0000-4000-8000-000000005361') w), 'expired', 'a document that was verified and has expired is expired');
select public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'd1')]::uuid[]);
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.frameworks set replaced_on = current_date, replaced_by = 'Something newer' where code = 'iso_10218_1';
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'review_required', 'so does a statement about a standard that was replaced');
reset role;
select set_config('request.jwt.claims', '', true);
update marketplace.frameworks set replaced_on = current_date + 1 where code = 'iso_10218_1';
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'independently_assessed', 'from that day, not before');

-- Withdrawing
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select throws_ok($$select public.withdraw_evidence((select v from t where k = 'd1'))$$, '42501', 'not_authorised: you cannot do this for that company', 'a contributor cannot withdraw a document that is part of a listing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select is(public.withdraw_evidence((select v from t where k = 'd1')), '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 'an admin can, and the file goes');
select throws_ok($$select public.withdraw_evidence((select v from t where k = 'd1'))$$, 'P0002', null, 'once');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'supplier_declared', 'the published page falls back at once');
select is((select d ->> 'label' from jsonb_array_elements(public.marketplace_listing('arms-ltd-bench-arm') -> 'assurance') a, jsonb_array_elements(a -> 'documents') d where d ->> 'label' = 'withdrawn'), 'withdrawn', 'and says that the document was withdrawn');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_evidence_item((select v from t where k = 'v1'), (select v from t where k = 'c1'), (select v from t where k = 'd1'))$$, 'P0002', null, 'reviewers no longer find it');
select ok(not util.can_review_evidence_file('00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf'), 'or its file');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select throws_ok($$select public.set_claim_evidence((select v from t where k = 'c1'), array[(select v from t where k = 'd1')]::uuid[])$$, 'P0002', null, 'it cannot be attached again');
select lives_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('a', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, 'the same file can be supplied again, as a new document');
select lives_ok($$select public.remove_framework_claim((select v from t where k = 'c1'), (public.solution_workspace('00000000-0000-4000-8000-000000005361') ->> 'revision')::int)$$, 'a statement can be removed from the draft');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select is((select pg_temp.label(l -> 'assurance', (l #> '{solution,claims}') || (l #> '{company,claims}'), 'iso_10218_1') from public.marketplace_listing('arms-ltd-bench-arm') l), 'supplier_declared', 'the published copy keeps it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select is((select count(*) from jsonb_array_elements(public.company_assurance('00000000-0000-4000-8000-000000005351') -> 'answers') a where a ->> 'about' = 'ISO 10218-1'), 6::bigint, 'and the history of its reviews stays');

-- The switch
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"off"' where key = 'marketplace_mode';
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select throws_ok($$select public.company_assurance('00000000-0000-4000-8000-000000005351')$$, '42501', null, 'while the marketplace is off companies reach nothing');
select throws_ok($$select public.add_evidence('00000000-0000-4000-8000-000000005351', '00000000-0000-4000-8000-000000005351' || '/' || repeat('f', 64) || '.pdf', 2000, '{"type": "certificate", "title": "Certificate of the arm", "issuer": "Example Test House", "reference": "EX-1", "scope": "Bench Arm, version 2, all variants.", "issued_on": "2026-01-10", "expires_on": ""}', true)$$, '42501', null, 'and supply nothing');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005305', 'aal2');
set local role authenticated;
select throws_ok($$select public.studio_evidence()$$, '42501', null, 'reviewers neither');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005304', 'aal1');
set local role authenticated;
select throws_ok($$select public.marketplace_frameworks()$$, '42501', null, 'nor readers');
reset role;
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '"preview"' where key = 'marketplace_mode';

-- Admins, export and erasure
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal2');
set local role authenticated;
select throws_ok($$select public.admin_unused_evidence()$$, '42501', null, 'the list of files left behind is for admins of the site');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005309', 'aal2');
set local role authenticated;
select ok('00000000-0000-4000-8000-000000005351' || '/' || repeat('f', 64) || '.pdf' = any (public.admin_unused_evidence()), 'who see what no document uses');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005303', 'aal1');
set local role authenticated;
select is(jsonb_array_length(public.export_my_data() -> 'marketplace_evidence'), 4, 'an export names the documents a person supplied');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005302', 'aal1');
set local role authenticated;
select is((select string_agg(d ->> 'you_added_it', ',') from jsonb_array_elements(public.export_my_data() -> 'marketplace_evidence') d), 'false', 'and the one they withdrew');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000005306', 'aal2');
set local role authenticated;
select is(jsonb_array_length(public.export_my_data() -> 'marketplace_evidence_reviews'), 2, 'and the reviews a person wrote');
reset role;
select set_config('request.jwt.claims', '', true);
select ok(account.erase_account('00000000-0000-4000-8000-000000005303'), 'who supplied them is erased');
select is((select count(*) from marketplace.evidence_documents where company_id = '00000000-0000-4000-8000-000000005351' and uploaded_by is null), 4::bigint, 'the documents stay, without them');
select lives_ok($$update marketplace.evidence_reviews set reviewer_id = null where reviewer_id = '00000000-0000-4000-8000-000000005306'$$, 'a reviewer can be unlinked, which erasing an account does');
select lives_ok($$delete from marketplace.companies where id = '00000000-0000-4000-8000-000000005351'$$, 'a company can go with everything');
select is((select count(*) from marketplace.evidence_reviews)+(select count(*) from marketplace.claims), 0::bigint, 'nothing of it is left');

select * from finish();
rollback;
