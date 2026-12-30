-- STU-09, last slice: a senior editor publishes an approved concept; readers see that copy until the next one.
-- Staff:  E ...4001 editor (writes)          R ...4002 editor + creation_approval, policy_review, asset_review
--         S ...4003 senior_editor (approves, publishes)   T ...4004 senior_editor   U ...4005 learner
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

create or replace function pg_temp.review_of()
returns jsonb language sql as $$ select public.studio_concept_review(current_setting('t.concept')::uuid); $$;
create or replace function pg_temp.status()
returns text language sql as $$ select pg_temp.review_of() ->> 'status'; $$;
create or replace function pg_temp.submit()
returns void language sql as $$ select public.studio_submit_concept(current_setting('t.concept')::uuid); $$;
create or replace function pg_temp.review(p_over jsonb default '{}', p_version text default null)
returns text language sql as $$
  select public.studio_review_concept(jsonb_build_object('stage', pg_temp.status(), 'decision', 'pass', 'confirmed', true,
      'notes', 'Read in full; nothing here helps anyone do harm.',
      'answers', '{"uplift": "no", "figures": "no", "image": "no", "method": "no", "brief": "no"}'::jsonb) || p_over,
    current_setting('t.concept')::uuid, coalesce(p_version, pg_temp.review_of() ->> 'version'));
$$;
create or replace function pg_temp.publish(p_summary text default null, p_version text default null)
returns int language sql as $$
  select public.studio_publish_concept(current_setting('t.concept')::uuid, p_summary,
    coalesce(p_version, pg_temp.review_of() ->> 'version'));
$$;
create or replace function pg_temp.as_user(p_n int)
returns void language sql as $$ select pg_temp.act_as(('00000000-0000-4000-8000-00000000400' || p_n)::uuid); $$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004001', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004002', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004003', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000004004', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000004005');
update editorial.staff_roles set capabilities = '{creation_approval,policy_review,asset_review}'
 where user_id = '00000000-0000-4000-8000-000000004002';

select pg_temp.as_user(1);
select set_config('t.concept', public.studio_propose_concept(jsonb_build_object('code_name', 'Test Kite', 'hazard', 'standard',
  'premise', 'FICTIONAL. A small robot that flies a kite.', 'rationale', 'It shows how a concept is reviewed.'))::text, true);
select pg_temp.as_user(2);
select public.studio_decide_concept('accept', 'standard', current_setting('t.concept')::uuid, 'A reason that is long enough.',
  (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
    where c ->> 'id' = current_setting('t.concept')));

-- a finished and reviewed concept; the rule about the first concepts is tested in 038
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '0'::jsonb where key = 'external_review_first_n_concepts';
select pg_temp.as_user(1);
select public.studio_save_concept_element(current_setting('t.concept')::uuid,
    jsonb_build_object('type', 'component', 'body', 'Made-up part ' || i, 'tier_code', 'fictional'))
  from generate_series(1, 6) i;
select public.studio_save_concept_perspective(current_setting('t.concept')::uuid, jsonb_build_object(
    'sections', (select jsonb_object_agg(k, 'A made-up text.') from unnest(content.perspective_section_keys(v)) k))
    || case when v = 'dual_use' then '{"who_benefits": "Everyone.", "who_bears_risk": "Nobody."}'::jsonb
            else '{"companion": "Ask who is left out."}'::jsonb end, v::text)
  from unnest(enum_range(null::content.perspective)) v;
select public.studio_save_concept_safeguard(current_setting('t.concept')::uuid, jsonb_build_object(
    'type', 'engineering', 'response', 'Made-up safeguard ' || i, 'actor', 'The operator', 'exists_today', false))
  from generate_series(1, 3) i;
select public.studio_save_concept_panel(current_setting('t.concept')::uuid, jsonb_build_object('topic', 'Why kites fall',
  'body', 'Without wind there is no lift, so a kite falls.', 'would_need', 'There would have to be wind.',
  'elements', (select jsonb_agg(id) from content.concept_elements where concept_id = current_setting('t.concept')::uuid)));
select set_config('t.image', public.studio_add_concept_image(current_setting('t.concept')::uuid, jsonb_build_object('path', 'images/' || repeat('a', 64) || '.png', 'made', 'none', 'maker', 'Test Artist',
      'contribution', 'Drew and coloured it.', 'made_on', '2026-01-05', 'rights_ref', 'Contract T-1',
      'rights_note', 'All rights assigned to us.', 'alt_text', 'A made-up kite robot on a hill.'))::text, true);
select pg_temp.as_user(2);
select public.studio_review_concept_image('{"label": "pass", "weapons": "pass", "military": "pass", "people": "pass", "likeness": "pass", "policy": "pass",
      "rights": "pass"}'::jsonb, current_setting('t.image')::uuid);
select pg_temp.as_user(1);
select pg_temp.submit();
select pg_temp.as_user(2);
select pg_temp.review();
select pg_temp.review();

-- access
select ok(not has_function_privilege('anon', 'public.studio_publish_concept(uuid, text, text)', 'execute')
          and not has_function_privilege('anon', 'public.studio_withdraw_concept(uuid, text)', 'execute')
          and not has_function_privilege('authenticated', 'editorial.build_concept_snapshot(uuid)', 'execute'),
  'visitors cannot publish or withdraw');
select ok(has_function_privilege('anon', 'public.published_concept(text)', 'execute')
          and has_function_privilege('anon', 'public.published_concepts()', 'execute')
          and has_function_privilege('anon', 'public.concept_image_is_public(text)', 'execute'), 'but they can read what is published');

-- publishing
select pg_temp.as_user(3);
select throws_like($$select pg_temp.publish()$$, 'concept_not_approved%', 'a concept still in review is not published');
select is(pg_temp.review(), 'approved', 'the second approval completes the reviews');
select is(public.published_concept('test-kite'), null, 'an approved concept is not public yet');
select is(public.concept_image_is_public('images/' || repeat('a', 64) || '.png'), false, 'nor is its image');
select pg_temp.as_user(1);
select throws_ok($$select pg_temp.publish()$$, '42501', null, 'an editor cannot publish');
select pg_temp.as_user(3);
select throws_like($$select pg_temp.publish(null, repeat('0', 64))$$, 'concept_changed%', 'publishing is about the version that was read');
select is(pg_temp.publish(), 1, 'a senior editor publishes the first version');
select is(pg_temp.status(), 'published', 'and the concept says so');

-- what readers get
select pg_temp.act_as(null);
select is(public.published_concept('test-kite') ->> 'fiction_label', 'SPECULATIVE CONCEPT — FICTIONAL', 'the copy carries the fiction label');
select is(jsonb_array_length(public.published_concept('test-kite') -> 'elements'), 6, 'with its elements');
select is(public.published_concepts() #>> '{0,image,path}', 'images/' || repeat('a', 64) || '.png', 'the list has the main image');
select ok(public.published_concept('test-kite')::text not like '%Contract T-1%'
          and public.published_concept('test-kite')::text not like '%000000004001%', 'no contract and no staff account is in it');
select is(public.concept_image_is_public('images/' || repeat('a', 64) || '.png'), true, 'its image is public now');
select is(public.concept_image_is_public('images/' || repeat('b', 64) || '.png'), false, 'and no other');

-- changing it: the site keeps the approved copy
select pg_temp.as_user(1);
select public.studio_reopen_concept(current_setting('t.concept')::uuid, 'A part needs a clearer text.');
select public.studio_save_concept_element(current_setting('t.concept')::uuid,
  '{"type": "component", "body": "A seventh part.", "tier_code": "fictional"}');
select is(pg_temp.status(), 'draft', 'a published concept can go back to draft');
select is(jsonb_array_length(public.published_concept('test-kite') -> 'elements'), 6, 'readers still see the approved copy');
select pg_temp.submit();
select pg_temp.as_user(2);
select pg_temp.review();
select pg_temp.review();
select pg_temp.as_user(3);
select pg_temp.review();
select throws_like($$select pg_temp.publish()$$, 'concept_summary_required%', 'a new version says what changed');
select is(pg_temp.publish('Added a seventh part.'), 2, 'the second version replaces the first');
select is(jsonb_array_length(public.published_concept('test-kite') -> 'elements'), 7, 'for readers too');

-- DNM-12: a concept is never a robot, although both keep their versions in one table
select ok(not exists (select 1 from public.evidence_profiles p where p.slug = 'test-kite')
          and public.published_changes()::text not like '%test-kite%'
          and public.profile_history('test-kite') = '[]'::jsonb,
  'a published concept is in no list of robots or of their changes');

-- a status without its reviews does not publish
select set_config('request.jwt.claims', '', true);
update content.concept_panels set topic = 'Changed behind the reviewers' where concept_id = current_setting('t.concept')::uuid;
update content.speculative_concepts set status = 'approved' where id = current_setting('t.concept')::uuid;
select pg_temp.as_user(3);
select throws_like($$select pg_temp.publish('Another change.')$$, 'concept_publish_blocked: editorial, policy, second_approval, uplift_test%',
  'every review must be about this version');

-- withdrawing
select is(public.withdrawn_concept('test-kite'), null, 'a published concept has no withdrawal notice');
select pg_temp.as_user(1);
select throws_ok($$select public.studio_withdraw_concept(current_setting('t.concept')::uuid, 'A reason that is long enough.')$$,
  '42501', null, 'an editor cannot withdraw');
select pg_temp.as_user(4);
select throws_like($$select public.studio_withdraw_concept(current_setting('t.concept')::uuid, 'no')$$, 'concept_reason_required%',
  'withdrawing needs a reason');
select public.studio_withdraw_concept(current_setting('t.concept')::uuid, 'A reason that is long enough.');
select is(public.published_concept('test-kite'), null, 'a withdrawn concept is off the site');
select is(public.concept_image_is_public('images/' || repeat('a', 64) || '.png'), false, 'and so is its image');
select is(public.withdrawn_concept('test-kite'), jsonb_build_object('code_name', 'TEST KITE', 'withdrawn_on', current_date),
  'its address says that it was withdrawn and when, without the reason');
select ok(has_function_privilege('anon', 'public.withdrawn_concept(text)', 'execute'), 'and visitors can read that');
select throws_like($$select public.studio_withdraw_concept(current_setting('t.concept')::uuid, 'A reason that is long enough.')$$,
  'concept_not_published%', 'it is withdrawn once');
select set_config('request.jwt.claims', '', true);
select is((select string_agg(e.event_kind || v.version_no, ',' order by v.version_no, e.event_kind) from editorial.publication_events e
             join editorial.profile_versions v on v.id = e.profile_version_id
            where v.content_id = current_setting('t.concept')::uuid), 'publish1,publish2,withdraw2', 'the log keeps every step');
select ok(not exists (select 1 from public.corrections_log l where l.slug = 'test-kite'),
  'its withdrawal is not listed among the corrections of robot profiles');

select * from finish();
rollback;
