-- STU-10: the images of a concept: how each was made, a review by someone else, and one main image.
-- Staff:  E ...3901 editor (adds)     R ...3902 editor + creation_approval, asset_review
--         B ...3903 editor            U ...3904 learner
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

create or replace function pg_temp.as_user(p_n int)
returns void language sql as $$ select pg_temp.act_as(('00000000-0000-4000-8000-00000000390' || p_n)::uuid); $$;
create or replace function pg_temp.add(p_letter text, p_over jsonb default '{}')
returns uuid language sql as $$
  select public.studio_add_concept_image(current_setting('t.concept')::uuid,
    jsonb_build_object('path', 'images/' || repeat(p_letter, 64) || '.png', 'made', 'ai_generated', 'maker', 'Test Editor',
      'contribution', 'Wrote the prompts and chose one of nine.', 'made_on', '2026-01-05', 'tool', 'Test Generator 2',
      'prompts', 'A small made-up lamp robot, flat colours.', 'rights_ref', 'https://example.test/terms',
      'rights_checked_on', '2026-01-04', 'alt_text', 'A made-up lamp robot on a desk.') || p_over);
$$;
create or replace function pg_temp.judge(p_id text, p_over jsonb default '{}')
returns text language sql as $$
  select public.studio_review_concept_image('{"label": "pass", "weapons": "pass", "military": "pass", "people": "pass", "likeness": "pass", "policy": "pass",
      "rights": "pass"}'::jsonb || p_over, current_setting(p_id)::uuid);
$$;
create or replace function pg_temp.image(p_id text)
returns jsonb language sql as $$
  select i from jsonb_array_elements(public.studio_concept_images(current_setting('t.concept')::uuid) -> 'images') i
   where i ->> 'id' = current_setting(p_id);
$$;

select set_config('request.jwt.claims', '', true);
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003901', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003902', 'editor');
select pg_temp.mk_staff('00000000-0000-4000-8000-000000003903', 'editor');
select pg_temp.mk_user('00000000-0000-4000-8000-000000003904');
update editorial.staff_roles set capabilities = '{creation_approval,asset_review}'
 where user_id = '00000000-0000-4000-8000-000000003902';

select pg_temp.as_user(3);
select set_config('t.concept', public.studio_propose_concept(jsonb_build_object('code_name', 'Test Lamp', 'hazard', 'standard',
  'premise', 'FICTIONAL. A small robot lamp.', 'rationale', 'It shows how images are checked.'))::text, true);
select pg_temp.as_user(1);
select throws_like($$select pg_temp.add('a')$$, 'concept_not_draft%', 'a proposal has no images');
select pg_temp.as_user(2);
select public.studio_decide_concept('accept', 'standard', current_setting('t.concept')::uuid, 'A reason that is long enough.',
  (select c ->> 'version' from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
    where c ->> 'id' = current_setting('t.concept')));

-- access
select ok(not has_function_privilege('anon', 'public.studio_concept_images(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_add_concept_image(uuid, jsonb)', 'execute')
          and not has_function_privilege('anon', 'public.studio_review_concept_image(jsonb, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_set_concept_main_image(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.studio_remove_concept_image(uuid)', 'execute'),
  'anon reaches none of the functions');
select pg_temp.as_user(4);
select throws_ok($$select pg_temp.add('a')$$, '42501', null, 'a learner cannot add an image');

-- adding: the record must be complete, and the label is written for the editor
select pg_temp.as_user(1);
select throws_like($$select pg_temp.add('a', '{"path": "images/lamp.png"}')$$, 'invalid_storage_path%', 'files are named by their hash');
select throws_like($$select pg_temp.add('a', '{"tool": ""}')$$, 'image_record_incomplete%', 'an AI image names its tool');
select throws_like($$select pg_temp.add('a', '{"rights_checked_on": ""}')$$, 'image_record_incomplete%',
  'and says when its terms were read');
select throws_like($$select pg_temp.add('a', '{"made": "none"}')$$, 'image_record_incomplete%',
  'an image made by people says who holds the rights');
select throws_like($$select pg_temp.add('a', '{"made_on": "2999-01-01"}')$$, 'image_record_incomplete%', 'dates have passed');
select set_config('t.a', pg_temp.add('a')::text, true);
select is(pg_temp.image('t.a') ->> 'caption',
  'SPECULATIVE CONCEPT — FICTIONAL. AI-generated illustration (artist''s concept), Test Generator 2, 5 January 2026. '
  || 'Not a real device; not a photograph.', 'the caption of an AI image says so');
select throws_like($$select pg_temp.add('a')$$, 'image_exists%', 'the same file is added once');
select set_config('t.b', pg_temp.add('b', '{"made": "none", "maker": "Test Artist", "rights_note": "All rights assigned to us."}')::text, true);
select is(pg_temp.image('t.b') ->> 'caption', 'SPECULATIVE CONCEPT — FICTIONAL. Artist''s concept by Test Artist. Not a real device.',
  'an artist is credited');
select set_config('request.jwt.claims', '', true);
select is((select string_agg(f.flag::text, ',' order by f.flag::text) from content.content_policy_flags f
            where f.target_id = current_setting('t.a')::uuid), 'ai_generated_media,fictional_concept', 'an AI image is flagged as such');

-- reviewing
select pg_temp.as_user(3);
select throws_ok($$select pg_temp.judge('t.a')$$, '42501', null, 'a review needs the asset review capability');
select set_config('request.jwt.claims', '', true);
update editorial.staff_roles set capabilities = '{asset_review}' where user_id = '00000000-0000-4000-8000-000000003901';
select pg_temp.as_user(1);
select throws_like($$select pg_temp.judge('t.a')$$, 'four_eyes%', 'nobody reviews their own image');
select pg_temp.as_user(2);
select throws_like($$select pg_temp.judge('t.a', '{"likeness": ""}')$$, 'image_checks_required%', 'every check is answered');
select throws_like($$select pg_temp.judge('t.a', '{"likeness": "fail"}')$$, 'image_notes_required%', 'a failed check is explained');
select is(pg_temp.judge('t.a', '{"likeness": "fail", "notes": "It looks like a real product."}'), 'rejected', 'one failed check rejects it');
select throws_like($$select pg_temp.judge('t.a')$$, 'image_reviewed%', 'a review is final');
select throws_like($$select public.studio_set_concept_main_image(current_setting('t.a')::uuid)$$, 'image_not_found%',
  'a rejected image is never the main one');
select is(pg_temp.judge('t.b'), 'approved', 'an image that passes every check is approved');
select is(pg_temp.image('t.b') ->> 'main', 'true', 'the first approved image is the main one');
select set_config('request.jwt.claims', '', true);
select is((select string_agg(l.status::text, ',' order by a.version_no) from content.concept_assets a
             join content.asset_licences l on l.id = a.asset_licence_id
            where a.concept_id = current_setting('t.concept')::uuid), 'complete,complete', 'the rights were checked with it');

-- choosing and removing
select pg_temp.as_user(1);
select set_config('t.c', pg_temp.add('c', '{"made": "ai_assisted"}')::text, true);
select is((select (c ->> 'images_waiting')::int from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
            where c ->> 'id' = current_setting('t.concept')), 1, 'the list of concepts counts the image that waits');
select pg_temp.as_user(2);
select pg_temp.judge('t.c');
select is((select (c ->> 'images_waiting')::int from jsonb_array_elements(public.studio_concepts() -> 'concepts') c
            where c ->> 'id' = current_setting('t.concept')), 0, 'and not once it is reviewed');
select is(pg_temp.image('t.c') ->> 'main', 'false', 'a second image does not replace the main one');
select set_config('t.version', public.studio_concept_review(current_setting('t.concept')::uuid) ->> 'version', true);
select public.studio_set_concept_main_image(current_setting('t.c')::uuid);
select is(pg_temp.image('t.c') ->> 'main', 'true', 'an editor chooses another');
select isnt(public.studio_concept_review(current_setting('t.concept')::uuid) ->> 'version', current_setting('t.version'),
  'which makes a new version of the concept');
select public.studio_remove_concept_image(current_setting('t.c')::uuid);
select is(public.studio_concept_images(current_setting('t.concept')::uuid) ->> 'has_main', 'false', 'removing the main image leaves none');
select set_config('request.jwt.claims', '', true);
select is((select count(*) from editorial.reviews where target_id = current_setting('t.c')::uuid and review_stage = 'asset'),
  1::bigint, 'a removed image keeps its review');

select * from finish();
rollback;
