-- Case evidence and content notes: links must resolve to one published claim on import, are resolved
-- again on every read, and disappear when the profile is no longer published.
-- Staff: S ...2973 senior editor
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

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

-- A three-stage case with one scored criterion on each stage; option o1 of s1 skips to s3.
create or replace function pg_temp.stage(p_id text, p_no int, p_next text, p_first text)
returns jsonb
language sql
as $$
  select jsonb_build_object('id', p_id, 'stageNo', p_no, 'stageType', 'standard_decision', 'isDecisionPoint', true,
    'title', 'Decision ' || p_no,
    'options', jsonb_build_array(
      jsonb_build_object('id', p_id || '-o1', 'text', 'One', 'consequenceText', 'Then.', 'tradeOffRevealed', null,
                         'nextStageId', p_first, 'isGatherOrEscalate', false, 'criteria', '[]'::jsonb),
      jsonb_build_object('id', p_id || '-o2', 'text', 'Two', 'consequenceText', 'Then.', 'tradeOffRevealed', null,
                         'nextStageId', p_next, 'isGatherOrEscalate', true, 'criteria', '[]'::jsonb)),
    'items', jsonb_build_array(jsonb_build_object('id', p_id || '-a', 'kind', 'reason', 'label', 'Good'),
                               jsonb_build_object('id', p_id || '-x', 'kind', 'reason', 'label', 'Weak')),
    'criteria', '["R1"]'::jsonb, 'nextStageId', null);
$$;
select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000002973');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000002973', 'senior_editor', '{}', '00000000-0000-4000-8000-000000002973');

-- A published profile with one published claim (payload_kg), and a draft profile.
insert into staging.agents (id, kind, name) values
  ('00000000-0000-4000-8000-000000002910', 'human_editor', 'test agent 029');
insert into staging.activities (id, kind, agent_id) values
  ('00000000-0000-4000-8000-000000002911', 'fetch', '00000000-0000-4000-8000-000000002910');
insert into staging.sources (id, url, url_normalised, tier) values
  ('00000000-0000-4000-8000-000000002912', 'https://example.test/p', 'example.test/p-029', 'T2');
insert into staging.source_snapshots (id, source_id, fetch_mode, content_sha256, normalised_text, prov_was_generated_by)
values ('00000000-0000-4000-8000-000000002913', '00000000-0000-4000-8000-000000002912', 'full',
        encode(sha256(convert_to('Test snapshot: payload 10 kg.', 'UTF8')), 'hex'),
        'Test snapshot: payload 10 kg.', '00000000-0000-4000-8000-000000002911');

select set_config('app.workflow_txn', 'on', true);
insert into content.entities (id, kind, canonical_name, slug, model, deployment_status_code,
                              maturity_label_code, non_affiliation_name, status) values
  ('00000000-0000-4000-8000-000000002920', 'robot', 'Test Published', 'test-published-029', 'tp029',
   'commercially_available', 'existing', 'Test Maker', 'approved'),
  ('00000000-0000-4000-8000-000000002921', 'robot', 'Test Draft', 'test-draft-029', 'td029',
   'commercially_available', 'existing', 'Test Maker', 'draft');
insert into content.claims (id, entity_id, property, value_json, unit, value_raw_text, rank,
                            evidence_class, confidence, status, last_verified_at) values
  ('00000000-0000-4000-8000-000000002930', '00000000-0000-4000-8000-000000002920', 'payload_kg',
   '{"value": 10}', 'kg', '10 kg', 'preferred', 'MD', 0.8, 'approved', now()),
  ('00000000-0000-4000-8000-000000002931', '00000000-0000-4000-8000-000000002920', 'mass_kg',
   '{"value": 99}', 'kg', '99 kg', 'preferred', 'MD', 0.8, 'proposed', null);
insert into content.claim_references (claim_id, snapshot_id, quote_verbatim, quote_char_start, quote_char_end)
values ('00000000-0000-4000-8000-000000002930', '00000000-0000-4000-8000-000000002913', '10 kg', 23, 28);
update content.claims set status = 'published' where id = '00000000-0000-4000-8000-000000002930';
insert into editorial.profile_versions (id, content_kind, content_id, version_no, snapshot_json, snapshot_sha256)
select '00000000-0000-4000-8000-000000002940'::uuid, 'entity'::content.content_kind, '00000000-0000-4000-8000-000000002920'::uuid, 1, s,
       encode(sha256(convert_to(s::text, 'UTF8')), 'hex')
  from (select editorial.build_entity_snapshot('00000000-0000-4000-8000-000000002920') as s) x;
update content.entities
   set status = 'published', published_version_id = '00000000-0000-4000-8000-000000002940'
 where id = '00000000-0000-4000-8000-000000002920';
select set_config('app.workflow_txn', 'off', true);

create temp table t (k text primary key, v jsonb) on commit drop;
grant select, insert, update on t to authenticated, anon;
insert into t
select 'import', jsonb_build_object('cases', jsonb_build_array(jsonb_build_object(
  'slug', 'test-case-029', 'title', 'Test case', 'summary', 'A test.', 'learner_role', 'You are testing.',
  'decision_type', 'safety', 'minutes', 5, 'debrief', '["Remember this."]'::jsonb, 'links', '[]'::jsonb,
  'content_note', 'Mentions an injury.', 'content_note_excludes', 'Nothing graphic.', 'content_note_summary', 'All ends well.',
  'evidence', jsonb_build_array(jsonb_build_object('stageId', 's1', 'profile', 'test-published-029',
                                                   'property', 'payload_kg', 'note', 'What an arm can lift.')),
  'definition', jsonb_build_object('template', 'standard', 'startStageId', 's1', 'stages', jsonb_build_array(
    pg_temp.stage('s1', 1, 's2', 's3'), pg_temp.stage('s2', 2, 's3', 's3'), pg_temp.stage('s3', 3, null, null))),
  'scoring', '[{"criterion": "R1", "stageId": "s1", "candidateItemIds": ["s1-a", "s1-x"], "acceptableItemIds": ["s1-a"],
                "levelRules": [{"level": 2, "minAcceptableSelected": 1}]}]'::jsonb)));

-- 1-5: import
select pg_temp.act_as('00000000-0000-4000-8000-000000002973');
set local role authenticated;
select throws_ok($$select public.studio_import_case_studies(jsonb_set((select v from t where k = 'import'),
    '{cases,0,evidence,0,property}', '"mass_kg"'))$$, '22023', 'case_evidence_missing: test-published-029 mass_kg',
  'a claim that is not published cannot be linked');
select throws_ok($$select public.studio_import_case_studies(jsonb_set((select v from t where k = 'import'),
    '{cases,0,evidence,0,profile}', '"test-draft-029"'))$$, '22023', 'case_evidence_missing: test-draft-029 payload_kg',
  'a draft profile cannot be linked');
select throws_ok($$select public.studio_import_case_studies(jsonb_set((select v from t where k = 'import'),
    '{cases,0,evidence,0,stageId}', '"s9"'))$$, '22023', null, 'evidence must belong to a stage of the case');
select is(public.studio_import_case_studies((select v from t where k = 'import')), 1, 'a case with a published claim is imported');
select is(public.studio_import_case_studies((select v #- '{cases,0,evidence}' #- '{cases,0,content_note}'
    from t where k = 'import')), 1, 'evidence and the note are optional');
select public.studio_import_case_studies((select v from t where k = 'import'));
reset role;

-- 6-9: reading
select pg_temp.act_as(null);
set local role anon;
insert into t select 'read', public.case_study('test-case-029');
select is((select v -> 'evidence' -> 0 -> 'claim' ->> 'value_raw_text' from t where k = 'read'), '10 kg',
  'the debrief carries the published claim');
select is((select v -> 'evidence' -> 0 ->> 'profile_name' from t where k = 'read'), 'Test Published', 'and names its profile');
select is((select (v ->> 'content_note_excludes') || '|' || (v ->> 'content_note_summary') from t where k = 'read'),
  'Nothing graphic.|All ends well.', 'the whole content note is sent');
select throws_ok($$select content.case_evidence('[]')$$, '42501', null, 'the resolver is not callable directly');
reset role;

-- 10: evidence we no longer publish is not shown
select set_config('app.workflow_txn', 'on', true);
update content.entities set archived_at = now() where slug = 'test-published-029';
select set_config('app.workflow_txn', 'off', true);
select pg_temp.act_as(null);
set local role anon;
select is(public.case_study('test-case-029') -> 'evidence', '[]'::jsonb, 'an archived profile drops out of the debrief');
reset role;

select * from finish();
rollback;
