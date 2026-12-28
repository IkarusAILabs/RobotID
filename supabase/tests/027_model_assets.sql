-- Licensed 3D models: licence register, checks and publication (migration 20261229000001).
-- Staff: W ...2701 editor (writes, uploads; no asset review)
--        R ...2702 editor with asset_review       Q ...2703 editor with asset_review
-- Learner: L ...2709   Profiles: published ...2710, draft ...2711
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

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

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_user('00000000-0000-4000-8000-000000002701');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002702');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002703');
select pg_temp.mk_user('00000000-0000-4000-8000-000000002709');
insert into editorial.staff_roles (user_id, role, capabilities, granted_by) values
  ('00000000-0000-4000-8000-000000002701', 'editor', '{}', '00000000-0000-4000-8000-000000002701'),
  ('00000000-0000-4000-8000-000000002702', 'editor', '{asset_review}', '00000000-0000-4000-8000-000000002701'),
  ('00000000-0000-4000-8000-000000002703', 'editor', '{asset_review}', '00000000-0000-4000-8000-000000002701');

select set_config('app.workflow_txn', 'on', true);
insert into content.entities (id, kind, canonical_name, slug, model, deployment_status_code,
                              maturity_label_code, non_affiliation_name, status) values
  ('00000000-0000-4000-8000-000000002710', 'robot', 'Model Bot', 'model-bot-027', 'mb027',
   'commercially_available', 'existing', 'Test Maker', 'approved'),
  ('00000000-0000-4000-8000-000000002711', 'robot', 'Draft Bot', 'draft-bot-027', 'db027',
   'commercially_available', 'existing', 'Test Maker', 'draft');
insert into editorial.profile_versions (id, content_kind, content_id, version_no, snapshot_json, snapshot_sha256)
values ('00000000-0000-4000-8000-000000002712', 'entity', '00000000-0000-4000-8000-000000002710', 1, '{}', repeat('a', 64));
update content.entities set status = 'published', published_version_id = '00000000-0000-4000-8000-000000002712'
 where id = '00000000-0000-4000-8000-000000002710';
select set_config('app.workflow_txn', 'off', true);

select set_config('t.text', E'Copyright (c) 2026 Test Maker\nPermission is granted, with attribution.\n', true);
select set_config('t.sha', encode(sha256(convert_to(current_setting('t.text'), 'UTF8')), 'hex'), true);
select set_config('t.glb1', 'models/' || repeat('1', 64) || '.glb', true);
select set_config('t.glb2', 'models/' || repeat('2', 64) || '.glb', true);
select set_config('t.png', 'fallbacks/' || repeat('3', 64) || '.png', true);

-- 1-2: visitors and readers cannot use the Studio functions
set local role anon;
select throws_like($$select public.studio_models()$$, '%permission denied%', 'visitors cannot list models');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002709');
set local role authenticated;
select throws_like($$select public.studio_models()$$, 'not_authorised%', 'signed-in readers cannot list models');
reset role;

-- 3-4: an editor records a licence; it starts incomplete, and its status cannot be set directly
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select set_config('t.lic', public.studio_save_asset_licence(jsonb_build_object(
  'source_repo', 'https://example.test/models/bot', 'pinned_version', 'abc123', 'spdx_id', 'BSD-3-Clause'))::text, true);
reset role;
select is((select status::text from content.asset_licences where id = current_setting('t.lic')::uuid), 'incomplete',
  'a new licence record is incomplete');
select throws_like($$update content.asset_licences set status = 'complete', reviewer_id = '00000000-0000-4000-8000-000000002702',
  reviewed_on = current_date where id = current_setting('t.lic')::uuid$$,
  'status_guard%', 'the licence status changes only through the review function');

-- 5-6: the allow list and the reviewer capability
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select throws_like($$select public.studio_save_asset_licence(jsonb_build_object('spdx_id', 'GPL-3.0-only'))$$,
  'spdx_not_allowed%', 'a licence outside the allow list is refused');
select throws_like($$select public.studio_review_asset_licence(current_setting('t.lic')::uuid, 'complete')$$,
  'not_authorised%', 'an editor without the asset review capability cannot review a licence');
reset role;

-- 7-9: a reviewer cannot complete a record that is missing fields, has the wrong text, or still has logos
select pg_temp.act_as('00000000-0000-4000-8000-000000002702');
set local role authenticated;
select throws_like($$select public.studio_review_asset_licence(current_setting('t.lic')::uuid, 'complete')$$,
  'licence_incomplete%', 'an incomplete record cannot be marked complete');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select public.studio_save_asset_licence(jsonb_build_object(
  'source_repo', 'https://example.test/models/bot', 'pinned_version', 'abc123', 'spdx_id', 'BSD-3-Clause',
  'licence_file_sha256', repeat('f', 64), 'licence_text', current_setting('t.text'),
  'attribution', 'Test Maker', 'statement_of_changes', 'Converted to GLB.', 'logo_removed', 'no'),
  current_setting('t.lic')::uuid);
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002702');
set local role authenticated;
select throws_like($$select public.studio_review_asset_licence(current_setting('t.lic')::uuid, 'complete')$$,
  'licence_hash_mismatch%', 'a licence text that does not match its hash is refused');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select public.studio_save_asset_licence(jsonb_build_object(
  'source_repo', 'https://example.test/models/bot', 'pinned_version', 'abc123', 'spdx_id', 'BSD-3-Clause',
  'licence_file_sha256', current_setting('t.sha'), 'licence_text', current_setting('t.text'),
  'attribution', 'Test Maker', 'statement_of_changes', 'Converted to GLB.', 'logo_removed', 'no'),
  current_setting('t.lic')::uuid);
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002702');
set local role authenticated;
select throws_like($$select public.studio_review_asset_licence(current_setting('t.lic')::uuid, 'complete')$$,
  'logos_not_cleared%', 'a record with logos still present cannot be completed');
reset role;

-- 10-11: four eyes on licences: a reviewer who wrote the record cannot review it
select pg_temp.act_as('00000000-0000-4000-8000-000000002703');
set local role authenticated;
select set_config('t.lic2', public.studio_save_asset_licence(jsonb_build_object(
  'source_repo', 'https://example.test/models/other', 'pinned_version', 'def456'))::text, true);
select throws_like($$select public.studio_review_asset_licence(current_setting('t.lic2')::uuid, 'rejected')$$,
  'four_eyes%', 'the writer of a licence record cannot review it');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select public.studio_save_asset_licence(jsonb_build_object(
  'source_repo', 'https://example.test/models/bot', 'pinned_version', 'abc123', 'spdx_id', 'BSD-3-Clause',
  'licence_file_sha256', current_setting('t.sha'), 'licence_text', current_setting('t.text'),
  'attribution', 'Test Maker', 'statement_of_changes', 'Converted to GLB.', 'logo_removed', 'yes',
  'rights_holder', 'Test Maker'),
  current_setting('t.lic')::uuid);
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002702');
set local role authenticated;
select lives_ok($$select public.studio_review_asset_licence(current_setting('t.lic')::uuid, 'complete')$$,
  'another asset reviewer completes a full, matching record');
reset role;

-- 12-13: a complete record is locked and carries its reviewer
select ok((select status = 'complete' and reviewer_id = '00000000-0000-4000-8000-000000002702' and reviewed_on = current_date
             from content.asset_licences where id = current_setting('t.lic')::uuid),
  'the complete record names its reviewer and date');
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select throws_like($$select public.studio_save_asset_licence(jsonb_build_object('source_repo', 'https://example.test/x',
  'pinned_version', 'x'), current_setting('t.lic')::uuid)$$,
  'licence_locked%', 'a complete licence record cannot be edited');

-- 14-16: models: storage paths and fidelity labels are checked; an editor adds two
select throws_like($$select public.studio_add_model(jsonb_build_object('entity_id', '00000000-0000-4000-8000-000000002710',
  'asset_licence_id', current_setting('t.lic'), 'storage_path', 'elsewhere/model.glb'))$$,
  'invalid_storage_path%', 'a model outside the content-hashed paths is refused');
select throws_like($$select public.studio_add_model(jsonb_build_object('entity_id', '00000000-0000-4000-8000-000000002710',
  'asset_licence_id', current_setting('t.lic'), 'storage_path', current_setting('t.glb1'), 'fidelity_label', 'illustrative_asset'))$$,
  'invalid_fidelity_label%', 'a model of a real robot is never labelled illustrative');
select set_config('t.big', public.studio_add_model(jsonb_build_object('entity_id', '00000000-0000-4000-8000-000000002710',
  'asset_licence_id', current_setting('t.lic'), 'storage_path', current_setting('t.glb1'),
  'triangle_count', 400000, 'draw_calls', 20, 'file_size_bytes', 1200000,
  'named_nodes', jsonb_build_array('trunk', 'leg')))::text, true);
select set_config('t.m', public.studio_add_model(jsonb_build_object('entity_id', '00000000-0000-4000-8000-000000002710',
  'asset_licence_id', current_setting('t.lic'), 'storage_path', current_setting('t.glb2'),
  'fidelity_note', 'An earlier version.', 'triangle_count', 99000, 'draw_calls', 20, 'file_size_bytes', 1200000))::text, true);
select is((select named_nodes from content.assets_3d where id = current_setting('t.big')::uuid), array['trunk', 'leg'],
  'the measured named parts are stored');

-- 17: an editor without the capability cannot record checks
select throws_like($$select public.studio_set_model_checks(current_setting('t.m')::uuid, 'pass', 'pass')$$,
  'not_authorised%', 'an editor without the asset review capability cannot record checks');
reset role;

-- 18-20: reviewers: the budget ceiling, checks before publishing, then the fallback
select pg_temp.act_as('00000000-0000-4000-8000-000000002702');
set local role authenticated;
select throws_like($$select public.studio_set_model_checks(current_setting('t.big')::uuid, 'pass', 'pass')$$,
  'over_budget%', 'a model over the budget cannot pass the device budget');
select throws_like($$select public.studio_publish_model(current_setting('t.m')::uuid)$$,
  'checks_not_passed%', 'a model cannot be published before its checks pass');
select lives_ok($$select public.studio_set_model_checks(current_setting('t.m')::uuid, 'pass', 'pass')$$,
  'a reviewer who did not upload the model records the checks');
select throws_like($$select public.studio_publish_model(current_setting('t.m')::uuid)$$,
  'fallback_missing%', 'a model cannot be published without a 2D image');
reset role;

-- 22: the fallback needs a real description
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select throws_like($$select public.studio_set_model_fallback(current_setting('t.m')::uuid, current_setting('t.png'), 'Bot')$$,
  '%assets_2d_alt_text_check%', 'a 2D image needs a description of at least 10 characters');
select public.studio_set_model_fallback(current_setting('t.m')::uuid, current_setting('t.png'),
  'Model Bot standing, seen from the front and the side.');
reset role;

select is((select content_policy_check::text from content.assets_3d where id = current_setting('t.m')::uuid), 'pending',
  'a new 2D image sends the content check back to not checked');
select pg_temp.act_as('00000000-0000-4000-8000-000000002702');
set local role authenticated;
select public.studio_set_model_checks(current_setting('t.m')::uuid, 'pass', 'pass');
reset role;

-- 24-25: four eyes on models, and a model waits for its profile
select pg_temp.act_as('00000000-0000-4000-8000-000000002703');
set local role authenticated;
select set_config('t.own', public.studio_add_model(jsonb_build_object('entity_id', '00000000-0000-4000-8000-000000002711',
  'asset_licence_id', current_setting('t.lic'), 'storage_path', current_setting('t.glb2'),
  'triangle_count', 1000, 'draw_calls', 2, 'file_size_bytes', 50000))::text, true);
select throws_like($$select public.studio_set_model_checks(current_setting('t.own')::uuid, 'pass', 'pass')$$,
  'four_eyes%', 'the uploader of a model cannot check it');
reset role;
select public.studio_set_model_fallback(current_setting('t.own')::uuid, current_setting('t.png'),
  'Draft Bot standing, seen from the front and the side.');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002702');
set local role authenticated;
select public.studio_set_model_checks(current_setting('t.own')::uuid, 'pass', 'pass');
select throws_like($$select public.studio_publish_model(current_setting('t.own')::uuid)$$,
  'profile_not_published%', 'a model waits until its profile is published');

-- 26: a reviewer publishes the model
select lives_ok($$select public.studio_publish_model(current_setting('t.m')::uuid)$$,
  'a reviewer publishes a checked model with a 2D image on a published profile');
reset role;

-- 27-29: visitors see it with its licence, and the Studio list shows it
select pg_temp.act_as(null);
set local role anon;
select is(jsonb_array_length(public.published_models()), 1, 'visitors see the one live model');
select ok((select m ->> 'slug' = 'model-bot-027' and m ->> 'licence_text' = current_setting('t.text')
                  and m -> 'fallback' ->> 'storage_path' = current_setting('t.png')
                  and m ->> 'fidelity_note' = 'An earlier version.'
             from jsonb_array_elements(public.published_models()) m),
  'the live model carries its licence text, its 2D image and its note');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000002701');
set local role authenticated;
select ok((select (public.studio_models() ->> 'can_review')::boolean = false
              and jsonb_array_length(public.studio_models() -> 'models') = 3),
  'the Studio list shows every model and whether the reader may review');

-- 30: a published model cannot change; it can only be taken off
select throws_like($$select public.studio_set_model_fallback(current_setting('t.m')::uuid, current_setting('t.png'),
  'Another description of the model.')$$, 'model_locked%', 'a published model cannot change');

-- 31-32: an unfinished draft model stops its profile from being published, until it is dropped
select set_config('t.draft', public.studio_add_model(jsonb_build_object('entity_id', '00000000-0000-4000-8000-000000002711',
  'asset_licence_id', current_setting('t.lic2'), 'storage_path', current_setting('t.glb1')))::text, true);
select throws_like($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000002711', 'First version')$$,
  'publish_blocked%asset_licence_incomplete, asset_checks_not_passed%', 'an unfinished draft model blocks publishing');
select public.studio_archive_model(current_setting('t.draft')::uuid);
select throws_matching($$select public.publish_entity('entity', '00000000-0000-4000-8000-000000002711', 'First version')$$,
  '^publish_blocked: (?!.*asset_)', 'a dropped model no longer blocks it');

-- 33: taking it off removes it from the public list
select public.studio_archive_model(current_setting('t.m')::uuid);
reset role;
select pg_temp.act_as(null);
set local role anon;
select is(public.published_models(), '[]'::jsonb, 'a model taken off disappears from the public list');
reset role;

select * from finish();
rollback;
