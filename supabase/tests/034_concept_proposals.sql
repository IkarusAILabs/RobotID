-- STU-08: a speculative concept is proposed, and only the editorial lead can let it be drafted.
-- Staff:  E ...3401 editor (proposer)   L ...3402 senior_editor + creation_approval (the lead)
--         S ...3403 senior_editor without the capability   U ...3404 learner
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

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

create or replace function pg_temp.fields(p_over jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object('code_name', 'Test Lantern', 'hazard', 'standard',
    'premise', 'FICTIONAL. A small robot that lights the way home after a storm.',
    'rationale', 'It shows how help and dependence go together.') || p_over;
$$;
create or replace function pg_temp.concept(p_key text)
returns text language sql as $$
  select c ->> p_key from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
   where c ->> 'id' = current_setting('t.concept');
$$;
create or replace function pg_temp.decide(p_decision text, p_version text default null, p_hazard text default 'standard')
returns void language sql as $$
  select public.studio_decide_concept(p_decision, p_hazard, current_setting('t.concept')::uuid,
    'A reason that is long enough.', coalesce(p_version, pg_temp.concept('version')));
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003401', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003402', 'senior_editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003403', 'senior_editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003404');
update editorial.staff_roles set capabilities = '{creation_approval}'
 where user_id = '00000000-0000-4000-8000-000000003402';

-- 1-3: access
select ok(not has_function_privilege('anon', 'public.studio_concepts()', 'execute')
          and not has_function_privilege('anon', 'public.studio_propose_concept(jsonb, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_decide_concept(text, text, uuid, text, text)', 'execute'),
  'anon reaches none of the functions');
select ok(not has_table_privilege('authenticated', 'content.speculative_concepts', 'insert')
          and not has_table_privilege('authenticated', 'content.speculative_concepts', 'update'),
  'the table is written only through the functions');
select pg_temp.act_as('00000000-0000-4000-8000-000000003404');
select throws_ok($$select public.studio_propose_concept(pg_temp.fields())$$, '42501', null, 'a learner cannot propose');

-- 4-6: what a proposal needs
select pg_temp.act_as('00000000-0000-4000-8000-000000003401');
select throws_like($$select public.studio_propose_concept(pg_temp.fields('{"premise": "A robot that lights the way home."}'))$$,
  'invalid_concept_premise%', 'the premise says it is fictional');
select throws_like($$select public.studio_propose_concept(pg_temp.fields(jsonb_build_object('premise', 'FICTIONAL. ' || repeat('word ', 150))))$$,
  'invalid_concept_premise%', 'and has at most 150 words');
select throws_like($$select public.studio_propose_concept(pg_temp.fields('{"rationale": "short"}'))$$,
  'invalid_concept_rationale%', 'and a reason');

-- 7-10: a proposal
select set_config('t.concept', public.studio_propose_concept(pg_temp.fields())::text, true);
select is((select status::text || '|' || code_name || '|' || slug from content.speculative_concepts
            where id = current_setting('t.concept')::uuid),
  'proposal|TEST LANTERN|test-lantern', 'it starts as a proposal');
select is((select array_agg(flag::text order by flag::text) from content.content_policy_flags
            where target_id = current_setting('t.concept')::uuid and cleared_at is null),
  array['fictional_concept', 'second_approval_required'], 'it is flagged as fiction, for two approvals');
select throws_like($$select public.studio_propose_concept(pg_temp.fields('{"code_name": "test-lantern"}'))$$,
  'concept_exists%', 'a name is used once');
select throws_ok($$update content.speculative_concepts set status = 'draft' where id = current_setting('t.concept')::uuid$$,
  '23514', null, 'no draft without an approval, even by a direct change');

-- 11-15: who can decide, and on what
select throws_ok($$select pg_temp.decide('accept')$$, '42501', null, 'the proposer cannot decide');
select pg_temp.act_as('00000000-0000-4000-8000-000000003403');
select throws_ok($$select pg_temp.decide('accept')$$, '42501', null, 'nor a senior editor who is not the editorial lead');
select is(public.studio_concepts() ->> 'can_decide', 'false', 'the Studio knows it');
select pg_temp.act_as('00000000-0000-4000-8000-000000003402');
select throws_like($$select pg_temp.decide('accept', repeat('0', 64))$$, 'concept_changed%',
  'the decision is about the version the lead read');
select throws_like($$select public.studio_decide_concept('reject', 'standard', current_setting('t.concept')::uuid, 'no', pg_temp.concept('version'))$$,
  'concept_reason_required%', 'a decision has a reason');

-- 16-18: a rejected proposal can be revised and proposed again
select pg_temp.decide('reject');
select is(pg_temp.concept('status'), 'rejected', 'the lead rejects it');
select throws_like($$select pg_temp.decide('accept')$$, 'concept_decided%', 'a rejected proposal is not approved as it is');
select pg_temp.act_as('00000000-0000-4000-8000-000000003401');
select public.studio_propose_concept(pg_temp.fields('{"rationale": "It now also says who is left out."}'),
  current_setting('t.concept')::uuid);
select is(pg_temp.concept('status'), 'proposal', 'the revised proposal waits again');

-- 19: the lead does not decide on their own words
select pg_temp.act_as('00000000-0000-4000-8000-000000003402');
select set_config('t.first', current_setting('t.concept'), true);
select set_config('t.concept', public.studio_propose_concept(pg_temp.fields('{"code_name": "Own Idea"}'))::text, true);
select throws_like($$select pg_temp.decide('accept')$$, 'self_review%', 'the lead cannot approve their own proposal');
select set_config('t.concept', current_setting('t.first'), true);

-- 20-23: approval
select pg_temp.decide('accept', null, 'elevated');
select is(pg_temp.concept('status') || '|' || pg_temp.concept('hazard'), 'draft|elevated',
  'an approved concept can be drafted, with the sensitivity the lead set');
select is((select r.reviewer_id::text || '|' || r.review_stage || '|' || r.decision
             from content.speculative_concepts s join editorial.reviews r on r.id = s.creation_approval_review_id
            where s.id = current_setting('t.concept')::uuid),
  '00000000-0000-4000-8000-000000003402|creation_approval|accept', 'the approval names who gave it');
select is(jsonb_array_length(pg_temp.concept('decisions')::jsonb), 2, 'both decisions stay in the history');
select throws_like($$select public.studio_propose_concept(pg_temp.fields(), current_setting('t.concept')::uuid)$$,
  'concept_decided%', 'an approved proposal is not rewritten');

-- 24-26: what cannot be undone
select throws_like($$update content.speculative_concepts set creation_approval_review_id = null, status = 'proposal'
  where id = current_setting('t.concept')::uuid$$, 'concept_approval_final%', 'an approval stays');
select throws_like($$update content.speculative_concepts s
    set status = 'draft', creation_approval_review_id = (select f.creation_approval_review_id
      from content.speculative_concepts f where f.id = current_setting('t.first')::uuid)
  where s.code_name = 'OWN IDEA'$$, 'concept_approval_invalid%', 'and counts for one concept only');
select throws_like($$update content.content_policy_flags set cleared_at = now(), cleared_rationale = 'x'
  where target_id = current_setting('t.concept')::uuid and flag = 'fictional_concept'$$,
  'concept_flag_permanent%', 'the fiction flag cannot be cleared');

select * from finish();
rollback;
