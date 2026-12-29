-- STU-09, fourth slice: a finished concept is submitted, reviewed by people who did not write it, and approved.
-- Staff:  E ...3801 editor (writes)          R ...3802 editor + creation_approval, policy_review, asset_review
--         S ...3803 senior_editor (second)   T ...3804 senior_editor   U ...3805 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(29);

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
create or replace function pg_temp.external(p_over jsonb default '{}')
returns text language sql as $$
  select public.studio_record_concept_external_review('{"name": "Test Adviser", "role": "Content-policy adviser",
      "scope": "Every text of the concept.", "reviewed_on": "2026-01-05", "document": "Test reviews folder",
      "decision": "pass"}'::jsonb || p_over, current_setting('t.concept')::uuid, pg_temp.review_of() ->> 'version');
$$;
create or replace function pg_temp.as_user(p_n int)
returns void language sql as $$ select pg_temp.act_as(('00000000-0000-4000-8000-00000000380' || p_n)::uuid); $$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003801', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003802', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003803', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003804', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003805');
update editorial.staff_roles set capabilities = '{creation_approval,policy_review,asset_review}'
 where user_id = '00000000-0000-4000-8000-000000003802';

select pg_temp.as_user(1);
select set_config('t.concept', public.studio_propose_concept(jsonb_build_object('code_name', 'Test Kite', 'hazard', 'standard',
  'premise', 'FICTIONAL. A small robot that flies a kite.', 'rationale', 'It shows how a concept is reviewed.'))::text, true);
select pg_temp.as_user(2);
select public.studio_decide_concept('accept', 'standard', current_setting('t.concept')::uuid, 'A reason that is long enough.',
  (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
    where c ->> 'id' = current_setting('t.concept')));

-- access
select ok(not has_function_privilege('anon', 'public.studio_concept_review(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_submit_concept(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_review_concept(jsonb, uuid, text)', 'execute')
          and not has_function_privilege('anon', 'public.studio_record_concept_external_review(jsonb, uuid, text)', 'execute')
          and not has_function_privilege('anon', 'public.studio_reopen_concept(uuid, text)', 'execute'),
  'anon reaches none of the functions');
select pg_temp.as_user(5);
select throws_ok($$select pg_temp.submit()$$, '42501', null, 'a learner cannot submit');

-- submitting: only a finished concept
select pg_temp.as_user(1);
select throws_like($$select pg_temp.submit()$$, 'concept_incomplete%', 'an unfinished concept is not submitted');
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
select is(pg_temp.review_of() ->> 'missing', '1', 'only the main image is missing');
select set_config('t.image', public.studio_add_concept_image(current_setting('t.concept')::uuid, jsonb_build_object('path', 'images/' || repeat('a', 64) || '.png', 'made', 'none', 'maker', 'Test Artist',
      'contribution', 'Drew and coloured it.', 'made_on', '2026-01-05', 'rights_ref', 'Contract T-1',
      'rights_note', 'All rights assigned to us.', 'alt_text', 'A made-up kite robot on a hill.'))::text, true);
select pg_temp.as_user(2);
select public.studio_review_concept_image('{"label": "pass", "weapons": "pass", "military": "pass", "people": "pass", "likeness": "pass", "policy": "pass",
      "rights": "pass"}'::jsonb, current_setting('t.image')::uuid);
select pg_temp.as_user(1);
select is(pg_temp.review_of() ->> 'missing', '0', 'nothing is missing now');
select pg_temp.submit();
select is(pg_temp.status(), 'editorial_review', 'a finished concept goes to editorial review');
select throws_like($$select public.studio_save_concept_element(current_setting('t.concept')::uuid,
  '{"type": "component", "body": "A late part.", "tier_code": "fictional"}')$$, 'concept_not_draft%',
  'its texts cannot change during the review');

-- editorial review
select throws_like($$select pg_temp.review()$$, 'self_review%', 'the author does not review it');
select pg_temp.as_user(2);
select throws_like($$select pg_temp.review('{}', repeat('0', 64))$$, 'concept_changed%', 'a review is about the version it read');
select throws_like($$select pg_temp.review('{"stage": "policy_review"}')$$, 'concept_moved_on%', 'and about the step it saw');
select throws_like($$select pg_temp.review('{"confirmed": false}')$$, 'concept_read_required%', 'the reviewer read every part');
select throws_like($$select pg_temp.review('{"decision": "return", "notes": ""}')$$, 'concept_review_notes_required%',
  'sending it back needs a reason');
select is(pg_temp.review(), 'policy_review', 'then it always goes to policy review');

-- policy review
select pg_temp.as_user(3);
select throws_ok($$select pg_temp.review()$$, '42501', null, 'a policy review needs the capability');
select pg_temp.as_user(2);
select throws_like($$select pg_temp.review('{"answers": {"uplift": "no"}}')$$, 'uplift_answers_required%',
  'every question of the uplift test is answered');
select throws_like($$select pg_temp.review('{"notes": ""}')$$, 'concept_review_notes_required%', 'in writing');
select is(pg_temp.review('{"answers": {"uplift": "unsure", "figures": "no", "image": "no", "method": "no", "brief": "no"}}'), 'draft',
  'one doubt sends it back, even when the reviewer passes it');
select is((select string_agg(r.review_stage || ':' || r.decision, ',' order by r.review_stage)
             from editorial.reviews r where r.target_id = current_setting('t.concept')::uuid
              and r.review_stage in ('policy', 'uplift_test')), 'policy:fail,uplift_test:unsure', 'both results are recorded');

-- the author changes it, and it starts again
select pg_temp.as_user(1);
select public.studio_save_concept_element(current_setting('t.concept')::uuid,
  '{"type": "component", "body": "A clearer part.", "tier_code": "fictional"}');
select pg_temp.submit();
select pg_temp.as_user(2);
select pg_temp.review();
select is(pg_temp.review(), 'second_approval', 'a passed policy review leads to the second approval');

-- second approval
select throws_ok($$select pg_temp.review()$$, '42501', null, 'the second approver is a senior editor');
select pg_temp.as_user(3);
select is(pg_temp.review(), 'external_review', 'the first concepts also need an external review');

-- external review
select pg_temp.as_user(2);
select throws_ok($$select pg_temp.external()$$, '42501', null, 'a senior editor records it');
select pg_temp.as_user(3);
select throws_like($$select pg_temp.external('{"reviewed_on": "2999-01-01"}')$$, 'invalid_external_review%', 'with a real date');
select is(pg_temp.external(), 'approved', 'a passed external review approves the concept');

-- taking it back; an earlier reviewer is not the second approver
select throws_like($$select public.studio_reopen_concept(current_setting('t.concept')::uuid, 'no')$$, 'concept_reason_required%',
  'taking it back needs a reason');
select public.studio_reopen_concept(current_setting('t.concept')::uuid, 'A sentence is unclear.');
select is(pg_temp.status(), 'draft', 'an approved concept can go back to draft');
select set_config('request.jwt.claims', '', true);
update editorial.policy_parameters set value_json = '0'::jsonb where key = 'external_review_first_n_concepts';
update editorial.staff_roles set capabilities = '{policy_review}' where user_id = '00000000-0000-4000-8000-000000003804';
select pg_temp.as_user(1);
select pg_temp.submit();
select pg_temp.as_user(4);
select pg_temp.review();
select pg_temp.review();
select throws_like($$select pg_temp.review()$$, 'self_review%', 'who did an earlier review does not give the second approval');
select pg_temp.as_user(3);
select is(pg_temp.review(), 'approved', 'without the first-concepts rule a standard concept needs no external review');
select is((select count(*) from editorial.reviews where target_id = current_setting('t.concept')::uuid
            and review_stage = 'second_approval' and decision = 'accept'), 2::bigint, 'every approval stays in the history');

select * from finish();
rollback;
