-- editorial.publish_entity: four-eyes rule (#DL27, #DL101), hash binding, quote check (I1, I2)
-- Staff:  AUTH ...401 senior_editor (author)       FIRST ...402 senior_editor (editorial approver)
--         POL  ...403 senior_editor + policy_review SEC  ...404 senior_editor (valid second approver)
--         ED   ...405 editor                        ADM  ...406 admin
--         LRN  ...407 learner
-- Entities: X ...410 (second approval required), Y ...411 (no flags), Z ...412 (stale review),
--           W ...413 (unverified quote)
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

-- Test helpers (session-temporary; run as the migration/test role, never under `set role`).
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

create or replace function pg_temp.mk_staff(p_id uuid, p_role text, p_caps text[] default '{}')
returns void
language plpgsql
as $$
begin
  perform pg_temp.mk_user(p_id);
  insert into editorial.staff_roles (user_id, role, capabilities, granted_by)
  values (p_id, p_role::editorial.staff_role, p_caps::editorial.staff_capability[], p_id);
end;
$$;

-- Sets the JWT claims for the rest of the transaction (null = anon). Call before `set local role`.
-- Sessions are MFA-verified (aal = aal2) so staff privileges apply (AUTH-07); aal1 is tested in 010.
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

-- Creates an approved robot entity authored by p_author with one approved claim whose
-- reference quotes p_quote against a snapshot reading 'Test snapshot: payload 10 kg.'
create or replace function pg_temp.mk_entity(p_id uuid, p_slug text, p_author uuid, p_quote text)
returns void
language plpgsql
as $$
declare
  v_claim uuid := gen_random_uuid();
begin
  perform pg_temp.act_as(p_author);
  perform set_config('app.workflow_txn', 'on', true);
  insert into content.entities (id, kind, canonical_name, slug, model, deployment_status_code,
                                maturity_label_code, non_affiliation_name, status)
  values (p_id, 'robot', 'Test ' || p_slug, p_slug, p_slug, 'commercially_available',
          'existing', 'Test Maker', 'approved');
  insert into content.claims (id, entity_id, property, value_json, unit, value_raw_text, rank,
                              evidence_class, confidence, status, last_verified_at)
  values (v_claim, p_id, 'payload_kg', '{"value": 10}', 'kg', '10 kg', 'preferred', 'MD', 0.8,
          'approved', now());
  insert into content.claim_references (claim_id, snapshot_id, quote_verbatim, quote_char_start, quote_char_end)
  values (v_claim, '00000000-0000-4000-8000-000000000423', p_quote, 23, 23 + char_length(p_quote));
  perform set_config('app.workflow_txn', 'off', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Records a staff review on the entity's current version hash, p_minutes after now().
create or replace function pg_temp.review(p_entity uuid, p_stage text, p_reviewer uuid, p_decision text, p_minutes int)
returns void
language plpgsql
as $$
begin
  insert into editorial.reviews (target_kind, target_id, target_version_hash, review_stage, decision,
                                 reviewer_kind, reviewer_id, decided_at)
  values ('entity', p_entity, editorial.entity_version_hash(p_entity),
          p_stage::content.review_stage, p_decision::content.review_decision,
          'staff', p_reviewer, now() + make_interval(mins => p_minutes));
end;
$$;

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000401', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000402', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000403', 'senior_editor', array['policy_review']);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000404', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000405', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000000406', 'admin');
select pg_temp.mk_user('00000000-0000-4000-8000-000000000407');

insert into staging.agents (id, kind, name) values
  ('00000000-0000-4000-8000-000000000420', 'human_editor', 'test agent 004');
insert into staging.activities (id, kind, agent_id) values
  ('00000000-0000-4000-8000-000000000421', 'fetch', '00000000-0000-4000-8000-000000000420');
insert into staging.sources (id, url, url_normalised, tier) values
  ('00000000-0000-4000-8000-000000000422', 'https://example.test/p', 'example.test/p-004', 'T2');
insert into staging.source_snapshots (id, source_id, fetch_mode, content_sha256, normalised_text, prov_was_generated_by)
values ('00000000-0000-4000-8000-000000000423', '00000000-0000-4000-8000-000000000422', 'full',
        encode(sha256(convert_to('Test snapshot: payload 10 kg.', 'UTF8')), 'hex'),
        'Test snapshot: payload 10 kg.', '00000000-0000-4000-8000-000000000421');

select pg_temp.mk_entity('00000000-0000-4000-8000-000000000410', 'test-x-004', '00000000-0000-4000-8000-000000000401', '10 kg');
select pg_temp.mk_entity('00000000-0000-4000-8000-000000000411', 'test-y-004', '00000000-0000-4000-8000-000000000405', '10 kg');
select pg_temp.mk_entity('00000000-0000-4000-8000-000000000412', 'test-z-004', '00000000-0000-4000-8000-000000000401', '10 kg');
select pg_temp.mk_entity('00000000-0000-4000-8000-000000000413', 'test-w-004', '00000000-0000-4000-8000-000000000401', '11 kg');

-- X needs a second approver (and therefore policy review + uplift test)
insert into content.content_policy_flags (target_kind, target_id, flag, rationale)
values ('entity', '00000000-0000-4000-8000-000000000410', 'second_approval_required', 'test: sensitive profile');

select pg_temp.review('00000000-0000-4000-8000-000000000410', 'editorial',   '00000000-0000-4000-8000-000000000402', 'accept', 1);
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'policy',      '00000000-0000-4000-8000-000000000403', 'pass',   2);
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'uplift_test', '00000000-0000-4000-8000-000000000403', 'pass',   3);
select pg_temp.review('00000000-0000-4000-8000-000000000411', 'editorial',   '00000000-0000-4000-8000-000000000402', 'accept', 1);
select pg_temp.review('00000000-0000-4000-8000-000000000412', 'editorial',   '00000000-0000-4000-8000-000000000402', 'accept', 1);
select pg_temp.review('00000000-0000-4000-8000-000000000413', 'editorial',   '00000000-0000-4000-8000-000000000402', 'accept', 1);

-- Z is edited after its approval: the approval no longer matches the version hash
update content.entities set summary = 'edited after approval' where id = '00000000-0000-4000-8000-000000000412';

-- ---------------------------------------------------------------------------
-- 1: learners cannot publish
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000000407');
set local role authenticated;
select throws_ok($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '42501', null, 'a learner cannot publish');
reset role;

-- 2: no second approval yet
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '%second_approval_missing%', 'blocked without a second approval');
reset role;

-- 3: an editor cannot publish second-approval content
select pg_temp.act_as('00000000-0000-4000-8000-000000000405');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '%publisher_must_be_senior_editor%', 'an editor cannot publish content that needs a second approver');
reset role;

-- 4: author as second approver
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'second_approval', '00000000-0000-4000-8000-000000000401', 'accept', 10);
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '%second_approver_is_author%', 'the author cannot be the second approver');
reset role;

-- 5: first (editorial) approver as second approver
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'second_approval', '00000000-0000-4000-8000-000000000402', 'accept', 11);
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '%second_approver_is_first_approver%', 'the first approver cannot be the second approver');
reset role;

-- 6: policy reviewer as second approver (#DL101)
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'second_approval', '00000000-0000-4000-8000-000000000403', 'accept', 12);
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '%second_approver_is_policy_reviewer%', 'the policy reviewer cannot be the second approver (#DL101)');
reset role;

-- 7: a plain editor as second approver
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'second_approval', '00000000-0000-4000-8000-000000000405', 'accept', 13);
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '%second_approver_not_senior_editor%', 'a non-senior editor cannot be the second approver');
reset role;

-- 8: the admin role alone confers no approval rights
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'second_approval', '00000000-0000-4000-8000-000000000406', 'accept', 14);
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'x')$$,
  '%second_approver_not_senior_editor%', 'an admin (not senior_editor) cannot be the second approver');
reset role;

-- 9: a valid, independent senior editor
select pg_temp.review('00000000-0000-4000-8000-000000000410', 'second_approval', '00000000-0000-4000-8000-000000000404', 'accept', 15);
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select lives_ok($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'First publication')$$,
  'publishes with an independent senior-editor second approval');
reset role;

-- 10–15: effects
select is((select status::text from content.entities where id = '00000000-0000-4000-8000-000000000410'),
  'published', 'entity X is published');
select is((select count(*) from editorial.profile_versions
            where content_kind = 'entity' and content_id = '00000000-0000-4000-8000-000000000410'),
  1::bigint, 'exactly one profile version written');
select is((select pe.second_approver_id
             from editorial.publication_events pe
             join editorial.profile_versions v on v.id = pe.profile_version_id
            where v.content_id = '00000000-0000-4000-8000-000000000410'),
  '00000000-0000-4000-8000-000000000404'::uuid, 'the publication event records the second approver');
select is((select count(*) from content.claims
            where entity_id = '00000000-0000-4000-8000-000000000410' and status = 'published'),
  1::bigint, 'the approved claim was published with the profile');
select is((select count(*) from content.content_policy_flags
            where target_id = '00000000-0000-4000-8000-000000000410' and flag = 'info_hazard_reviewed'),
  1::bigint, 'info_hazard_reviewed flag set after policy review');

select pg_temp.act_as(null);
set local role anon;
select is((select count(*) from public.evidence_profiles where entity_id = '00000000-0000-4000-8000-000000000410'),
  1::bigint, 'the new profile is visible to anon');
reset role;

-- 16: cannot publish twice from the same approval
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000410', 'again')$$,
  '%status_not_approved%', 'an already published entity is not re-published without a new approval');
reset role;

-- 17–18: unflagged content: an editor may publish after an editorial approval
select pg_temp.act_as('00000000-0000-4000-8000-000000000405');
set local role authenticated;
select lives_ok($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000411', 'Unflagged profile')$$,
  'an editor publishes content that needs no second approver');
reset role;
select is((select status::text from content.entities where id = '00000000-0000-4000-8000-000000000411'),
  'published', 'entity Y is published');

-- 19: edits after approval invalidate it (target_version_hash)
select pg_temp.act_as('00000000-0000-4000-8000-000000000404');
set local role authenticated;
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000412', 'x')$$,
  '%editorial_approval_missing%', 'an approval of an earlier version does not count');

-- 20: claims need a verified verbatim quote (I2)
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000000413', 'x')$$,
  '%claim_without_verified_quote%', 'a claim whose quote does not match its source blocks publication');
reset role;

select * from finish();
rollback;
