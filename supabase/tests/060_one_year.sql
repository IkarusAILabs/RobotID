-- One year for what the marketplace keeps (ADR-031): what each new kind removes and keeps, that a review
-- which still counts never goes, that no label changes because of it, and that it is off until approved.
-- Company A ...6051: solutions ...6061 (published), ...6062 (taken back 13 months ago), ...6063 (11 months ago).
-- Company B ...6052, suspended: solution ...6064 (published)
begin;
create extension if not exists pgtap with schema extensions;

select plan(28);

select set_config('request.jwt.claims', '', true);
insert into marketplace.companies (id, name, legal_name, country_code, status) values
  ('00000000-0000-4000-8000-000000006051', 'Year Arms', 'Year Arms Limited', 'GB', 'active'), ('00000000-0000-4000-8000-000000006052', 'Year Carts', null, 'GB', 'suspended');
insert into marketplace.solutions (id, company_id, name, slug) values
  ('00000000-0000-4000-8000-000000006061', '00000000-0000-4000-8000-000000006051', 'Arm', 'year-arm'), ('00000000-0000-4000-8000-000000006062', '00000000-0000-4000-8000-000000006051', 'Tray', 'year-tray'),
  ('00000000-0000-4000-8000-000000006063', '00000000-0000-4000-8000-000000006051', 'Gripper', 'year-gripper'), ('00000000-0000-4000-8000-000000006064', '00000000-0000-4000-8000-000000006052', 'Cart', 'year-cart');

-- 71 in use; 72 to 76 withdrawn; 77 not withdrawn, named by copies that are no longer published; 78 of company B
insert into marketplace.evidence_documents (id, company_id, file_hash, file_type, file_size, document_type, title, issuer, scope, issued_on, uploaded_at, withdrawn_at)
  select ('00000000-0000-4000-8000-0000000060' || x.n)::uuid, x.company::uuid, repeat(right(x.n, 1), 64), 'pdf', 1000, 'certificate',
         'Document ' || x.n, 'Test Body', 'The product as it was tested', current_date - 900, now() - interval '30 months', now() - x.withdrawn::interval
    from (values ('71', '00000000-0000-4000-8000-000000006051', null), ('72', '00000000-0000-4000-8000-000000006051', '13 months'), ('73', '00000000-0000-4000-8000-000000006051', '13 months'), ('74', '00000000-0000-4000-8000-000000006051', '13 months'),
                 ('75', '00000000-0000-4000-8000-000000006051', '13 months'), ('76', '00000000-0000-4000-8000-000000006051', '11 months'), ('77', '00000000-0000-4000-8000-000000006051', null), ('78', '00000000-0000-4000-8000-000000006052', null)) as x(n, company, withdrawn);

create function pg_temp.part(p_name text, p_documents text[])
returns jsonb
language sql
as $$
  select jsonb_build_object('format', 3, 'name', p_name, 'product_version', '1', 'claims', jsonb_build_array(jsonb_build_object(
    'id', md5(p_name)::uuid, 'subject', 'framework', 'name', p_name || ' rules', 'answer', 'declared', 'basis', 'third_party', 'detail', 'Covered.',
    'documents', (select jsonb_agg(jsonb_build_object('id', '00000000-0000-4000-8000-0000000060' || d)) from unnest(p_documents) d))));
$$;
insert into marketplace.solution_versions (id, solution_id, version_no, solution, company, content_hash, image_paths, state, statement, decided_at, ended_at) values
  ('00000000-0000-4000-8000-000000006081', '00000000-0000-4000-8000-000000006061', 1, pg_temp.part('Arm', '{71,72}'), pg_temp.part('Year Arms', '{71}'), repeat('a', 64), '{}', 'published', 'submission-1', now() - interval '30 months', null),
  ('00000000-0000-4000-8000-000000006082', '00000000-0000-4000-8000-000000006062', 1, pg_temp.part('Tray', '{73,77}'), '{}', repeat('b', 64), '{}', 'withdrawn', 'submission-1', now() - interval '30 months', now() - interval '13 months'),
  ('00000000-0000-4000-8000-000000006083', '00000000-0000-4000-8000-000000006063', 1, pg_temp.part('Gripper', '{74,77}'), '{}', repeat('c', 64), '{}', 'withdrawn', 'submission-1', now() - interval '30 months', now() - interval '11 months'),
  ('00000000-0000-4000-8000-000000006084', '00000000-0000-4000-8000-000000006064', 1, pg_temp.part('Cart', '{78}'), '{}', repeat('d', 64), '{}', 'published', 'submission-1', now() - interval '30 months', null);

-- The review of a statement in a copy. The note says which one it is.
create function pg_temp.review(p_note text, p_version text, p_about_company boolean, p_document text, p_age text, p_level text default 'document_verified', p_hash text default null)
returns void
language sql
as $$
  insert into marketplace.evidence_reviews (company_id, solution_id, document_id, review_hash, subject, opinion, level, checks, note, reviewed_at)
  select s.company_id, case when not p_about_company then s.id end, d.id, coalesce(p_hash, marketplace.hash_of(j.subject)), j.subject,
         case when p_level = 'document_supplied' then 'not_accepted' else 'independently_assessed' end, p_level, '{}'::text[], p_note || ' of the test', now() - p_age::interval
    from marketplace.solution_versions v
    join marketplace.solutions s on s.id = v.solution_id
    join marketplace.evidence_documents d on d.id = ('00000000-0000-4000-8000-0000000060' || p_document)::uuid
   cross join lateral (select marketplace.review_subject(s.company_id, case when not p_about_company then s.id end, v.solution, v.company,
                                case when p_about_company then v.company else v.solution end #> '{claims,0}', d.id) as subject) j
   where v.id = ('00000000-0000-4000-8000-0000000060' || p_version)::uuid;
$$;
select pg_temp.review('01 replaced long ago', '81', false, '71', '20 months', 'document_supplied');
select pg_temp.review('02 first of a pair', '81', false, '71', '14 months');
select pg_temp.review('03 second of a pair, the last', '81', false, '71', '13 months', 'independently_assessed');
select pg_temp.review('04 first of a pair', '81', true, '71', '14 months');
select pg_temp.review('05 second of a pair, recent', '81', true, '71', '2 months', 'independently_assessed');
select pg_temp.review('06 other wording, old', '81', false, '71', '13 months', 'document_supplied', repeat('e', 64));
select pg_temp.review('07 other wording, first', '81', false, '71', '13 months', 'document_verified', repeat('f', 64));
select pg_temp.review('08 other wording, recent', '81', false, '71', '2 months', 'independently_assessed', repeat('f', 64));
select pg_temp.review('09 copy that goes', '82', false, '77', '13 months');
select pg_temp.review('10 copy that stays', '83', false, '77', '13 months');
select pg_temp.review('11 document that goes', '82', false, '73', '2 months');
select pg_temp.review('12 suspended company', '84', false, '78', '13 months');

insert into marketplace.commercial_offers (solution_id, price_answer, created_at) values
  ('00000000-0000-4000-8000-000000006061', 'not_disclosed', now() - interval '20 months'), ('00000000-0000-4000-8000-000000006061', 'on_request', now() - interval '13 months'),
  ('00000000-0000-4000-8000-000000006061', null, now() - interval '11 months'), ('00000000-0000-4000-8000-000000006062', 'on_request', now() - interval '30 months');
insert into marketplace.production_declarations (solution_id, kind, answer, units, per, on_date, created_at) values
  ('00000000-0000-4000-8000-000000006061', 'current', 'stated', 10, 'month', null, now() - interval '20 months'),
  ('00000000-0000-4000-8000-000000006061', 'planned', 'stated', 30, 'month', current_date, now() - interval '30 months'),
  ('00000000-0000-4000-8000-000000006061', 'current', 'stated', 20, 'month', null, now() - interval '13 months');

create function pg_temp.labels(p_version uuid)
returns jsonb
language sql
as $$
  select marketplace.assurance(s.company_id, s.id, v.solution, v.company)
    from marketplace.solution_versions v join marketplace.solutions s on s.id = v.solution_id where v.id = p_version;
$$;
create temp table labels_before on commit drop as
  select v.id, pg_temp.labels(v.id) as labels from marketplace.solution_versions v where v.id in ('00000000-0000-4000-8000-000000006081', '00000000-0000-4000-8000-000000006083', '00000000-0000-4000-8000-000000006084');

-- Off, and one year
select is(ops.retention_setting() -> 'enabled', 'false'::jsonb, 'the clean-up is off');
select is(ops.retention_setting() ->> 'approved_by', null, 'nobody has approved the new periods');
select is((select count(*) from ops.retention_kinds() k where k.kind like 'marketplace%' and ops.retention_setting() -> 'periods' ->> k.kind is distinct from '12'), 0::bigint,
  'every marketplace period is twelve months');
select is(ops.purge_expired(), 0, 'while it is off, nothing goes');
select is((select count(*) from marketplace.evidence_reviews where note like '%of the test'), 12::bigint, 'no review');
select ok(not has_function_privilege('authenticated', 'marketplace.review_in_copies(uuid, uuid, text)', 'execute')
      and not has_function_privilege('anon', 'marketplace.review_in_copies(uuid, uuid, text)', 'execute')
      and not has_function_privilege('authenticated', 'ops.number_as_id(bigint)', 'execute'), 'the helpers are not for users');
select is((select count(distinct ops.number_as_id(n)) from unnest(array[1, 16, 255, 9223372036854775807]::bigint[]) n), 4::bigint, 'each number has its own ID');

-- What an admin is told would go
select is(ops.expired_count('marketplace_document'), 1, 'a withdrawn document that no copy names');
select is(ops.expired_count('marketplace_review'), 3, 'reviews that were replaced, or are about something no copy says');
select is(ops.expired_count('marketplace_offer'), 1, 'a price that was replaced more than a year ago');
select is(ops.expired_count('marketplace_output'), 1, 'and such an output');

-- A review counts for a year, so its period cannot be shorter
update editorial.policy_parameters set value_json = jsonb_set(value_json, '{periods,marketplace_review}', '11') where key = 'retention';
select throws_like($$select ops.retention_cutoff('marketplace_review')$$, '%invalid_retention_period%', 'reviews are kept for a year at least');
update editorial.policy_parameters set value_json = jsonb_set(value_json, '{periods,marketplace_review}', '12') where key = 'retention';

-- Switched on
update editorial.policy_parameters set value_json = value_json || '{"enabled": true, "approved_by": "Test", "approved_on": "2027-01-02"}' where key = 'retention';
select ok(ops.purge_expired() >= 8, 'switched on, it removes what is past its period');
select is((select error_text from ops.job_runs where job_name = 'purge_expired' order by started_at desc limit 1), null, 'and nothing failed');
select is((select string_agg(right(id::text, 2), ',' order by id) from marketplace.solution_versions where id::text like '%000060__'), '81,83,84',
  'a copy that ended more than a year ago goes; a published one stays however old');
select is((select string_agg(right(id::text, 2), ',' order by id) from marketplace.evidence_documents where id::text like '%000060__'), '71,72,74,76,77,78',
  'so do withdrawn documents, also one that only that copy named. One that a remaining copy names stays, and a recent one');
select is((select string_agg(left(note, 2), ',' order by note) from marketplace.evidence_reviews where note like '%of the test'), '03,04,05,07,08,10,12',
  'reviews that were replaced or that nothing uses go; the last one stays while a copy says it, and both halves of a pair whose later half is recent');
select is((select count(*) from marketplace.evidence_reviews where note like '12%'), 1::bigint, 'also for a suspended company, which may come back');
select is((select string_agg(coalesce(price_answer, 'empty'), ',' order by id) from marketplace.commercial_offers where solution_id = '00000000-0000-4000-8000-000000006061'), 'on_request,empty',
  'a price stays for a year after it was replaced');
select is((select count(*) from marketplace.commercial_offers where solution_id = '00000000-0000-4000-8000-000000006062'), 1::bigint, 'the last one stays however old');
select is((select string_agg(kind || ' ' || units, ',' order by kind) from marketplace.production_declarations where solution_id = '00000000-0000-4000-8000-000000006061'), 'current 20,planned 30',
  'the last output of each kind stays');
select is(pg_temp.labels('00000000-0000-4000-8000-000000006081'), (select labels from labels_before where id = '00000000-0000-4000-8000-000000006081'), 'no label of a published listing has changed');
select is(pg_temp.labels('00000000-0000-4000-8000-000000006083'), (select labels from labels_before where id = '00000000-0000-4000-8000-000000006083'), 'nor of an earlier copy');
select is(pg_temp.labels('00000000-0000-4000-8000-000000006084'), (select labels from labels_before where id = '00000000-0000-4000-8000-000000006084'), 'nor of a suspended company');
select is((select string_agg(a ->> 'label', ',' order by n) from jsonb_array_elements(pg_temp.labels('00000000-0000-4000-8000-000000006081')) with ordinality as x(a, n)), 'review_required,review_required',
  'a check that is over still says so, rather than that nobody has looked');
select ok((select c.diff_summary ~ '2 marketplace_document' and c.diff_summary ~ 'marketplace_review' and to_jsonb(c)::text !~ 'Year|of the test'
             from editorial.change_events c where c.schema_name = 'ops' and c.table_name = 'retention' order by c.id desc limit 1),
  'the log has the numbers, and nothing about whose they were');
select is(ops.purge_expired(), 0, 'a second run finds nothing more');
select is(ops.expired_count('marketplace_review'), 0, 'and nothing is waiting');

select * from finish();
rollback;
