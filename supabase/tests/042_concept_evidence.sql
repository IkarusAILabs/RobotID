-- DNM-13: a published concept is due for review when the evidence behind it changes.
-- Staff:  E ...4201 editor (writes)   R ...4202 editor + creation_approval   S ...4203 senior_editor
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

create or replace function pg_temp.as_user(p_n int)
returns void language sql as $$ select pg_temp.act_as(('00000000-0000-4000-8000-00000000420' || p_n)::uuid); $$;
create or replace function pg_temp.copy_of(p_text text)
returns uuid language sql as $$
  select public.studio_add_source_snapshot('https://example.test/tent-042', 'Test Press', 'Tent study', 'T2', null, p_text, 'full');
$$;
create or replace function pg_temp.review_of()
returns jsonb language sql as $$ select public.studio_concept_review(current_setting('t.concept')::uuid); $$;
create or replace function pg_temp.open_flags()
returns int language sql as $$
  select count(*)::int from jsonb_array_elements(pg_temp.review_of() -> 'evidence') f where f ->> 'resolved_on' is null;
$$;
create or replace function pg_temp.settle(p_note text default 'Read again: the concept still holds.')
returns void language sql as $$
  select public.studio_settle_concept_evidence((pg_temp.review_of() #>> '{evidence,0,id}')::uuid, p_note);
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004201', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004202', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004203', 'senior_editor');
update editorial.staff_roles set capabilities = '{creation_approval}'
 where user_id = '00000000-0000-4000-8000-000000004202';

-- a concept with one quote
select pg_temp.as_user(1);
select set_config('t.concept', public.studio_propose_concept(jsonb_build_object('code_name', 'Test Tent', 'hazard', 'standard',
  'premise', 'FICTIONAL. A small robot that opens a tent.', 'rationale', 'It shows how evidence can change.'))::text, true);
select pg_temp.as_user(2);
select public.studio_decide_concept('accept', 'standard', current_setting('t.concept')::uuid, 'A reason that is long enough.',
  (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
    where c ->> 'id' = current_setting('t.concept')));
select pg_temp.as_user(1);
select set_config('t.first', pg_temp.copy_of('Tent study. The tent opened by itself. It took a while.')::text, true);
select public.studio_save_concept_element(current_setting('t.concept')::uuid, jsonb_build_object('type', 'component',
  'body', 'A tent that opens by itself.', 'tier_code', 'real_technology_foundation', 'trl_band', 'trl_8_9',
  'snapshot_id', current_setting('t.first'), 'quote', 'The tent opened by itself.'));

select ok(not has_function_privilege('anon', 'public.studio_settle_concept_evidence(uuid, text)', 'execute')
          and not has_function_privilege('authenticated', 'editorial.flag_concept_evidence(uuid[], uuid, uuid)', 'execute'),
  'visitors cannot settle, and nobody raises a flag by hand');
select pg_temp.copy_of('Tent study. Only the weather was described on this day.');
select is(pg_temp.open_flags(), 0, 'a draft is left alone: its quotes are still being chosen');

-- published, without the reviews that 040 tests
select set_config('request.jwt.claims', '', true);
with v as (
  insert into editorial.profile_versions (content_kind, content_id, version_no, snapshot_json, snapshot_sha256)
  select 'speculative_concept', current_setting('t.concept')::uuid, 1, s, encode(sha256(convert_to(s::text, 'UTF8')), 'hex')
    from (select editorial.build_concept_snapshot(current_setting('t.concept')::uuid) as s) x
  returning id)
update content.speculative_concepts c set status = 'published', published_version_id = v.id
  from v where c.id = current_setting('t.concept')::uuid;

-- a newer copy of the source
select pg_temp.as_user(3);
select pg_temp.copy_of('Tent study, second edition. The tent opened by itself. It was fast.');
select is(pg_temp.review_of() ->> 'status', 'published', 'a copy that still has the quote changes nothing');
select pg_temp.copy_of('Tent study, third edition. The tent stayed closed.');
select is(pg_temp.review_of() ->> 'status', 'due_for_review', 'a copy without the quote makes the concept due for review');
select is(pg_temp.review_of() #>> '{evidence,0,elements,0,quote}', 'The tent opened by itself.', 'the Studio shows which quote');
select pg_temp.copy_of('Tent study, fourth edition. The tent stayed closed again.');
select is(pg_temp.open_flags(), 1, 'the same change is listed once');
select is((select (c ->> 'evidence_open')::int from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
            where c ->> 'id' = current_setting('t.concept')), 1, 'the list of concepts counts it');
select isnt(public.published_concept('test-tent'), null, 'readers keep the published copy');
select is(public.published_concept('test-tent') -> 'under_review', '["https://example.test/tent-042"]'::jsonb,
  'which names the source under review');

-- settling it
select pg_temp.as_user(1);
select throws_like($$select pg_temp.settle()$$, 'concept_own_evidence%', 'the writer does not judge it');
select pg_temp.as_user(3);
select throws_like($$select pg_temp.settle('no')$$, 'concept_reason_required%', 'the answer needs a reason');
select pg_temp.settle();
select is(pg_temp.review_of() ->> 'status', 'published', 'the last answer puts it back to published');
select is(public.published_concept('test-tent') -> 'under_review', '[]'::jsonb, 'and readers see no source under review');
select throws_like($$select pg_temp.settle()$$, 'concept_evidence_settled%', 'a flag is settled once');

-- a robot's claim that rests on the same source is retired
select set_config('request.jwt.claims', '', true);
select set_config('app.workflow_txn', 'on', true);
insert into content.entities (id, kind, canonical_name, slug, model, deployment_status_code, maturity_label_code,
                              non_affiliation_name, status) values
  ('00000000-0000-4000-8000-000000004220', 'robot', 'Test Tent Bot', 'test-tent-bot-042', 'ttb042',
   'commercially_available', 'existing', 'Test Maker', 'draft');
insert into content.claims (id, entity_id, property, value_json, unit, value_raw_text, rank, evidence_class, confidence,
                            status, last_verified_at) values
  ('00000000-0000-4000-8000-000000004230', '00000000-0000-4000-8000-000000004220', 'payload_kg',
   '{"value": 10}', 'kg', '10 kg', 'preferred', 'MD', 0.8, 'approved', now());
insert into content.claim_references (claim_id, snapshot_id, quote_verbatim, quote_char_start, quote_char_end)
values ('00000000-0000-4000-8000-000000004230', current_setting('t.first')::uuid, 'Tent study.', 0, 11);
update content.claims set status = 'published' where id = '00000000-0000-4000-8000-000000004230';
update content.claims set rank = 'deprecated', deprecation_reason = 'The study was wrong.'
 where id = '00000000-0000-4000-8000-000000004230';
select pg_temp.as_user(3);
select is(pg_temp.open_flags(), 0, 'a claim that will be retired is still published');
select set_config('request.jwt.claims', '', true);
update content.claims set status = 'superseded' where id = '00000000-0000-4000-8000-000000004230';
select set_config('app.workflow_txn', 'off', true);
select pg_temp.as_user(3);
select is(concat_ws('|', pg_temp.review_of() ->> 'status', pg_temp.review_of() #>> '{evidence,0,claim,robot}',
                         pg_temp.review_of() #>> '{evidence,0,claim,reason}'),
  'due_for_review|Test Tent Bot|The study was wrong.', 'a retired claim makes the concept due for review, and says why');

-- nothing is published over it
select set_config('request.jwt.claims', '', true);
select throws_like($$update content.speculative_concepts set status = 'published' where id = current_setting('t.concept')::uuid$$,
  'concept_evidence_open%', 'a concept with an open change is not published');
select pg_temp.as_user(1);
select public.studio_reopen_concept(current_setting('t.concept')::uuid, 'The quote needs another source.');
select is(pg_temp.review_of() ->> 'status', 'draft', 'it can go back to draft');
select pg_temp.as_user(3);
select pg_temp.settle();
select is(pg_temp.review_of() ->> 'status', 'draft', 'settling it then does not publish the draft');
select is(jsonb_array_length(pg_temp.review_of() -> 'evidence'), 2, 'the settled changes stay in the record');

select * from finish();
rollback;
