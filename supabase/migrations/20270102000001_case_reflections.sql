-- RobotID CSE-04: private reflections on a case study (formative only).
--
-- * One note per reader and case, which the reader can change, delete and export. It goes with the
--   account (on delete cascade).
-- * Never scored: the note lives apart from case_study_attempts, and scoring_service has no access.
-- * No grants and no policies on the table: the only way in is the two functions below, which act on
--   the caller's own note. There is no staff function that reads it.
-- Deviation from database_design.md §7.11: one note per case instead of free text on every stage
-- response, so that writing never needs a scored attempt and can be deleted on its own.
create table learning.case_reflections (
  user_id        uuid not null references account.users(id) on delete cascade,
  case_study_id  uuid not null references content.case_studies(id),
  body           text not null check (pg_catalog.char_length(body) between 1 and 4000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, case_study_id)
);
alter table learning.case_reflections enable row level security;
alter table learning.case_reflections force row level security;

-- The caller's note on a case; null when there is none.
create or replace function learning.my_case_reflection(p_slug text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select r.body
    from learning.case_reflections r
    join content.case_studies c on c.id = r.case_study_id
   where r.user_id = auth.uid() and c.slug = p_slug;
$$;

-- Saves the caller's note; an empty one deletes it. Returns whether a note is now stored.
create or replace function learning.save_case_reflection(p_slug text, p_body text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := learning.assert_learner();
  v_body text := pg_catalog.btrim(coalesce(p_body, ''), E' \t\r\n');
  v_case content.case_studies%rowtype;
begin
  select * into v_case from content.case_studies c where c.slug = p_slug;
  -- A note on a withdrawn case can still be deleted, but not written.
  if not found or (v_body <> '' and v_case.status <> 'published') then
    raise exception 'case_not_found: this case is not published' using errcode = 'P0002';
  end if;
  if v_body = '' then
    delete from learning.case_reflections r where r.user_id = v_uid and r.case_study_id = v_case.id;
    return false;
  end if;
  if pg_catalog.char_length(v_body) > 4000 then
    raise exception 'invalid_reflection: at most 4000 characters' using errcode = '22023';
  end if;
  insert into learning.case_reflections (user_id, case_study_id, body)
  values (v_uid, v_case.id, v_body)
  on conflict (user_id, case_study_id) do update set body = excluded.body, updated_at = pg_catalog.now();
  return true;
end;
$$;

-- Export: add reflections (PRF-04).
alter function account.export_my_data() rename to export_my_data_with_cases;

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_out jsonb := account.export_my_data_with_cases();
begin
  return v_out || pg_catalog.jsonb_build_object(
    'case_reflections', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'case', c.slug, 'text', r.body, 'created_at', r.created_at, 'updated_at', r.updated_at)
             order by r.created_at, c.slug)
        from learning.case_reflections r
        join content.case_studies c on c.id = r.case_study_id
       where r.user_id = auth.uid()), '[]'::jsonb));
end;
$$;

create or replace function public.my_case_reflection(p_slug text)
returns text language sql stable security definer set search_path = ''
as $$ select learning.my_case_reflection(p_slug); $$;

create or replace function public.save_case_reflection(p_slug text, p_body text)
returns boolean language sql volatile security definer set search_path = ''
as $$ select learning.save_case_reflection(p_slug, p_body); $$;

revoke all on function learning.my_case_reflection(text) from public, anon, authenticated;
revoke all on function learning.save_case_reflection(text, text) from public, anon, authenticated;
revoke all on function account.export_my_data_with_cases() from public, anon, authenticated;
revoke all on function account.export_my_data() from public, anon, authenticated;
revoke all on function public.my_case_reflection(text) from public, anon, authenticated;
revoke all on function public.save_case_reflection(text, text) from public, anon, authenticated;
grant execute on function public.my_case_reflection(text) to authenticated;
grant execute on function public.save_case_reflection(text, text) to authenticated;
