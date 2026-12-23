-- Updating, correcting and withdrawing published profiles (profile updates slice).
-- Staff: E ...1301 editor (author)  S ...1302 senior_editor  S2 ...1303 senior_editor
--        E2 ...1304 editor
begin;
create extension if not exists pgtap with schema extensions;

select plan(38);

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
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001301', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001302', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001303', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000001304', 'editor');

-- ---------------------------------------------------------------------------
-- Version 1 is written, reviewed and published
-- ---------------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-000000001301');
set local role authenticated;
select set_config('t.entity', public.studio_save_entity(null, jsonb_build_object(
  'kind', 'robot', 'canonical_name', 'Update Bot', 'slug', 'update-bot-013', 'model', 'UB-1',
  'deployment_status_code', 'commercially_available', 'summary', 'A test robot.',
  'non_affiliation_name', 'Example Maker'))::text, true);
select set_config('t.snap1', public.studio_add_source_snapshot(
  'https://example.test/update-bot', 'Example Maker', 'Update Bot data sheet', 'T2', date '2026-01-01',
  'Update Bot data sheet. The robot carries a payload of 12 kg over flat floors.', 'full')::text, true);
select set_config('t.claimA', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '12 kg', 'unit', 'kg', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select public.studio_add_reference(current_setting('t.claimA')::uuid, current_setting('t.snap1')::uuid, 'payload of 12 kg');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001302');
set local role authenticated;
select public.record_review('claim', current_setting('t.claimA')::uuid, 'claim', 'accept');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001301');
set local role authenticated;
select public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001302');
set local role authenticated;
select public.record_review('entity', current_setting('t.entity')::uuid, 'editorial', 'accept', '{}'::jsonb, 'Matches the data sheet.');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001301');
set local role authenticated;
select public.transition_status('entity', current_setting('t.entity')::uuid, 'approved');
select public.publish_entity('entity', current_setting('t.entity')::uuid, 'First version.');

-- 1-3: a published profile is reopened, not edited; a reason is required
select throws_like($$select public.studio_set_claim_retired(current_setting('t.claimA')::uuid, true, 'Wrong value')$$,
  '%profile_locked%', 'claims of a published profile cannot be retired before reopening');
select throws_like($$select public.studio_reopen_entity(current_setting('t.entity')::uuid, '  ')$$,
  '%note_required%', 'reopening needs a reason');
select is(public.studio_reopen_entity(current_setting('t.entity')::uuid, 'The payload was misread.',
            'The payload was given as 12 kg; the maker''s data sheet says 15 kg.') ->> 'status',
  'draft', 'the published profile is reopened as a draft');
reset role;

-- 4-5: the public still sees version 1; the correction is not public yet
select pg_temp.act_as(null);
set local role anon;
select is((select version_no from public.evidence_profiles where slug = 'update-bot-013'), 1,
  'version 1 stays public while the next version is drafted');
select is((select count(*) from public.corrections_log where slug = 'update-bot-013'), 0::bigint,
  'a correction is not public before the next version is published');
reset role;

-- 6-9: retiring a published claim and adding its replacement
select pg_temp.act_as('00000000-0000-4000-8000-000000001301');
set local role authenticated;
select throws_like($$select public.studio_set_claim_retired(current_setting('t.claimA')::uuid, true, '')$$,
  '%retire_reason_required%', 'retiring a claim needs a reason');
select lives_ok($$select public.studio_set_claim_retired(current_setting('t.claimA')::uuid, true, 'Misread: 15 kg')$$,
  'a published claim is retired from the next version');
select is((select rank::text from content.claims where id = current_setting('t.claimA')::uuid), 'deprecated',
  'the retired claim is deprecated');
select throws_like($$update content.claims set value_raw_text = '15 kg' where id = current_setting('t.claimA')::uuid$$,
  '%claim_locked%', 'a published claim still cannot be edited in place');
select set_config('t.snap2', public.studio_add_source_snapshot(
  'https://example.test/update-bot', 'Example Maker', 'Update Bot data sheet', 'T2', date '2026-02-01',
  'Update Bot data sheet, revised. The robot carries a payload of 15 kg over flat floors.', 'full')::text, true);
select set_config('t.claimB', public.studio_add_claim(current_setting('t.entity')::uuid, jsonb_build_object(
  'property', 'payload_kg', 'value_raw_text', '15 kg', 'unit', 'kg', 'evidence_class', 'MD', 'confidence', 0.8))::text, true);
select public.studio_add_reference(current_setting('t.claimB')::uuid, current_setting('t.snap2')::uuid, 'payload of 15 kg');
reset role;

-- 10-11: version 2 goes through review again and is published
select pg_temp.act_as('00000000-0000-4000-8000-000000001302');
set local role authenticated;
select public.record_review('claim', current_setting('t.claimB')::uuid, 'claim', 'accept');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001301');
set local role authenticated;
select is(public.transition_status('entity', current_setting('t.entity')::uuid, 'automated_checks') ->> 'status', 'editorial_review',
  'the updated profile is submitted for review');
select throws_like($$select public.transition_status('entity', current_setting('t.entity')::uuid, 'approved')$$,
  '%editorial_approval_missing%', 'the approval of version 1 does not carry over to version 2');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001302');
set local role authenticated;
select public.record_review('entity', current_setting('t.entity')::uuid, 'editorial', 'accept', '{}'::jsonb, 'Payload corrected.');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001301');
set local role authenticated;
select public.transition_status('entity', current_setting('t.entity')::uuid, 'approved');
select public.publish_entity('entity', current_setting('t.entity')::uuid, 'Payload corrected to 15 kg.');
reset role;

-- 12-18: what the public sees after version 2
select pg_temp.act_as(null);
set local role anon;
select is((select version_no from public.evidence_profiles where slug = 'update-bot-013'), 2,
  'version 2 is public');
select is((select count(*) from public.evidence_profiles p, jsonb_array_elements(p.snapshot_json -> 'claims') c
            where p.slug = 'update-bot-013'), 1::bigint, 'version 2 has only the replacement claim');
select is((select c ->> 'value_raw_text' from public.evidence_profiles p, jsonb_array_elements(p.snapshot_json -> 'claims') c
            where p.slug = 'update-bot-013'), '15 kg', 'the replacement claim is public');
select is((select count(*) from public.corrections_log where slug = 'update-bot-013' and kind = 'correction'), 1::bigint,
  'the correction is public once version 2 is published');
select is((select corrected_version_no || '>' || new_version_no from public.corrections_log where slug = 'update-bot-013'),
  '1>2', 'the correction names the corrected and the new version');
select is((select name from public.corrections_log where slug = 'update-bot-013'), 'Update Bot',
  'the correction names the profile');
select is((select array_agg(concat_ws('/', c ->> 'version_no', c ->> 'claims_total', c ->> 'claims_added',
                                      c ->> 'claims_rechecked', c ->> 'claims_retired') order by c ->> 'version_no')
             from jsonb_array_elements(public.published_changes()) c where c ->> 'slug' = 'update-bot-013'),
  array['1/1/1/0/0', '2/1/1/0/1'], 'the Observatory sees one new profile, then one claim replaced');
select is((select concat_ws('|', h -> 0 ->> 'version_no', h -> 0 -> 'retired' -> 0 ->> 'value',
                            h -> 0 -> 'added' -> 0 ->> 'value', jsonb_array_length(h -> 1 -> 'added'))
             from public.profile_history('update-bot-013') h),
  '2|12 kg|15 kg|0', 'the history keeps the replaced value next to the new one');
select is((select h -> 0 -> 'retired' -> 0 -> 'published_from' from public.profile_history('update-bot-013') h),
  (select h -> 1 -> 'published_at' from public.profile_history('update-bot-013') h), 'with the date it was first published');
select is((select string_agg(concat_ws('|', t ->> 'tier', t ->> 'state_linked'), ',') from jsonb_array_elements(public.profile_source_types('update-bot-013')) t),
  'T2|false', 'only the kinds of sources the live version quotes are public');
reset role;

-- EVD-08: only a senior editor changes the kind of a source, and readers see it without a new version
select set_config('t.source', (select ss.source_id::text from content.claim_references r
  join staging.source_snapshots ss on ss.id = r.snapshot_id join content.claims c on c.id = r.claim_id
  where c.entity_id = current_setting('t.entity')::uuid and c.id <> current_setting('t.claimA')::uuid limit 1), true);
select pg_temp.act_as('00000000-0000-4000-8000-000000001304');
set local role authenticated;
select throws_ok($$select public.studio_set_source_kind(current_setting('t.source')::uuid, 'T4', true)$$,
  '42501', null, 'an editor cannot change the kind of a source');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001303');
set local role authenticated;
select throws_like($$select public.studio_set_source_kind(current_setting('t.source')::uuid, 'T9', true)$$,
  '%invalid_source_kind%', 'the kind comes from the list');
select lives_ok($$select public.studio_set_source_kind(current_setting('t.source')::uuid, 'T4', true)$$,
  'a senior editor changes the kind of a source');
reset role;
select pg_temp.act_as(null);
set local role anon;
select is(public.profile_source_types('update-bot-013') -> 0 ->> 'tier', 'T4', 'readers see the new kind');
reset role;
select is((select status::text from content.claims where id = current_setting('t.claimA')::uuid), 'superseded',
  'the retired claim is superseded on publication');

-- 19: corrections are a permanent record
select throws_like($$update editorial.corrections set summary_public = 'Something else entirely.'
                     where target_id = current_setting('t.entity')::uuid$$,
  '%append_only%', 'a logged correction cannot be changed');

-- 20-26: withdrawal
select pg_temp.act_as('00000000-0000-4000-8000-000000001304');
set local role authenticated;
select throws_ok($$select public.studio_withdraw_entity(current_setting('t.entity')::uuid, 'Duplicate of another profile.')$$,
  '42501', null, 'an editor cannot withdraw a profile');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001303');
set local role authenticated;
select throws_like($$select public.studio_withdraw_entity(current_setting('t.entity')::uuid, 'dup')$$,
  '%withdrawal_reason_required%', 'withdrawal needs a public reason');
select lives_ok($$select public.studio_withdraw_entity(current_setting('t.entity')::uuid, 'Duplicate of another profile.')$$,
  'a senior editor withdraws the profile');
reset role;
select pg_temp.act_as(null);
set local role anon;
select is((select count(*) from public.evidence_profiles where slug = 'update-bot-013'), 0::bigint,
  'a withdrawn profile leaves the public site');
select is((select summary from public.corrections_log where slug = 'update-bot-013' and kind = 'withdrawal'),
  'Duplicate of another profile.', 'the withdrawal and its reason are logged publicly');
select is((select count(*) from jsonb_array_elements(public.published_changes()) c where c ->> 'slug' = 'update-bot-013'),
  0::bigint, 'a withdrawn profile leaves the list of changes');
select is(public.profile_history('update-bot-013'), '[]'::jsonb, 'and its history is not shown');
select is(public.profile_source_types('update-bot-013'), '[]'::jsonb, 'nor are its source kinds');
reset role;
select pg_temp.act_as('00000000-0000-4000-8000-000000001301');
set local role authenticated;
select throws_like($$select public.studio_save_entity(current_setting('t.entity')::uuid, '{"summary":"changed"}')$$,
  '%profile_withdrawn%', 'a withdrawn profile cannot be edited');
select throws_like($$select public.studio_reopen_entity(current_setting('t.entity')::uuid, 'Bring it back.')$$,
  '%illegal_transition%', 'a withdrawn profile cannot be reopened');
reset role;

-- 27: the Studio sees the live version number and the correction
select set_config('request.jwt.claims', '', true);
select pg_temp.act_as('00000000-0000-4000-8000-000000001302');
set local role authenticated;
select is(jsonb_array_length(public.studio_entity(current_setting('t.entity')::uuid) -> 'corrections'), 1,
  'the Studio lists the profile''s corrections');
reset role;

select * from finish();
rollback;
