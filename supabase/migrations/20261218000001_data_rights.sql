-- RobotID data rights on the Profile (PRF-04 export, PRF-05 deletion, PRF-07 complaint;
-- database_design.md §10.1 account.export_my_data).
--
-- * account.export_my_data(): everything the caller's account holds, as JSON, plus the published
--   wording it refers to (quiz titles, questions and the options they chose). No answer keys, no
--   other person's data, no staff identities. Each export is logged as a data-subject request
--   (kind 'export', closed at once). At most one export per account per hour.
-- * account.submit_dp_complaint gains rate limits: 5 complaints per account per day and 60 from
--   visitors without an account per hour across the site (a backstop; the web server also limits
--   each visitor). Everything else about it is unchanged.
-- Account deletion (account.delete_my_account) already exists; this slice adds its Profile UI.

create or replace function account.export_my_data()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_now  timestamptz := pg_catalog.now();
  v_user account.users%rowtype;
  v_out  jsonb;
begin
  if v_uid is null then
    raise exception 'not_signed_in: exporting needs a signed-in account' using errcode = '42501';
  end if;
  select * into v_user from account.users u where u.id = v_uid;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if exists (select 1 from account.data_subject_requests d
              where d.user_id = v_uid and d.kind = 'export' and d.requested_at > v_now - interval '1 hour') then
    raise exception 'rate_limited: one export per hour' using errcode = '53400';
  end if;

  v_out := pg_catalog.jsonb_build_object(
    'format', 'data-export-v1',
    'exported_at', v_now,
    'account', pg_catalog.jsonb_build_object(
      'id', v_user.id,
      'email', (select a.email from auth.users a where a.id = v_uid),
      'status', v_user.status,
      'created_at', v_user.created_at,
      'terms_version_accepted', v_user.terms_version_accepted,
      'terms_accepted_at', v_user.terms_accepted_at,
      'deletion_requested_at', v_user.deletion_requested_at,
      'deletion_scheduled_for', v_user.deletion_scheduled_for),
    'age_screen', (
      select pg_catalog.jsonb_build_object('outcome', s.outcome, 'screen_version', s.screen_version,
                                           'terms_version', s.terms_version, 'screened_at', s.screened_at)
        from account.age_screen_records s where s.id = v_user.age_screen_id),
    'settings', (
      select pg_catalog.jsonb_build_object(
               'reduced_motion', p.reduced_motion, 'prefer_2d', p.prefer_2d, 'text_size', p.text_size,
               'retrieval_reminders_opt_in', p.retrieval_reminders_opt_in,
               'analytics_opt_out', p.analytics_opt_out, 'show_content_notes', p.show_content_notes,
               'updated_at', p.updated_at)
        from account.user_profiles p where p.user_id = v_uid),
    'consents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'kind', c.consent_kind, 'version', c.version, 'granted', c.granted,
               'source', c.source, 'recorded_at', c.recorded_at) order by c.recorded_at)
        from account.consent_records c where c.user_id = v_uid), '[]'::jsonb),
    'data_requests', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'reference', d.reference, 'kind', d.kind, 'channel', d.channel, 'status', d.status,
               'requested_at', d.requested_at, 'due_by', d.due_by, 'responded_at', d.responded_at,
               'details', d.details, 'contact_email', d.contact_email, 'outcome_note', d.outcome_note)
             order by d.requested_at)
        from account.data_subject_requests d where d.user_id = v_uid), '[]'::jsonb),
    'error_reports', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'page_path', r.page_path, 'body', r.body, 'status', r.status, 'created_at', r.created_at)
             order by r.created_at)
        from editorial.error_reports r where r.reporter_user_id = v_uid), '[]'::jsonb),
    'practice_attempts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
               'quiz', q.slug, 'quiz_title', q.title, 'status', a.status,
               'started_at', a.started_at, 'submitted_at', a.submitted_at, 'scored_at', a.scored_at,
               'result', a.score_summary_json,
               'answers', coalesce((
                 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                          'question', qq.stem, 'question_version', ans.item_version,
                          'your_answer', (select coalesce(pg_catalog.jsonb_agg(o.option_text order by o.display_order), '[]'::jsonb)
                                            from content.question_options o where o.id = any (ans.selected_option_ids)),
                          'right', ans.is_correct, 'scored_at', ans.scored_at)
                        order by qq.display_order, qq.item_key)
                   from learning.quiz_answers ans
                   join content.questions qq on qq.id = ans.question_id
                  where ans.attempt_id = a.id), '[]'::jsonb))
             order by a.started_at)
        from learning.quiz_attempts a
        join content.quizzes q on q.id = a.quiz_id
       where a.user_id = v_uid), '[]'::jsonb));

  insert into account.data_subject_requests
    (user_id, kind, channel, status, requested_at, acknowledged_at, responded_at, completed_at, due_by, created_by)
  values
    (v_uid, 'export', 'self_service', 'closed', v_now, v_now, v_now, v_now, v_now, v_uid);

  return v_out;
end;
$$;

create or replace function public.export_my_data()
returns jsonb language sql volatile security definer set search_path = ''
as $$ select account.export_my_data(); $$;

-- ---------------------------------------------------------------------------
-- Complaint rate limits (the rest of the function is unchanged from migration 0010)
-- ---------------------------------------------------------------------------
create or replace function account.submit_dp_complaint(p_details text, p_contact_email text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_user  uuid;
  v_now   timestamptz := pg_catalog.now();
  v_email text := nullif(pg_catalog.btrim(p_contact_email), '');
  v_ref   text;
begin
  if p_details is null or pg_catalog.char_length(pg_catalog.btrim(p_details)) = 0 then
    raise exception 'complaint_details_required' using errcode = '22023';
  end if;
  if pg_catalog.char_length(p_details) > 4000 then
    raise exception 'complaint_details_too_long' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid_contact_email' using errcode = '22023';
  end if;

  if v_uid is not null then
    select u.id into v_user from account.users u where u.id = v_uid;
  end if;

  if v_user is not null then
    if (select pg_catalog.count(*) from account.data_subject_requests d
         where d.user_id = v_user and d.kind = 'complaint' and d.requested_at > v_now - interval '1 day') >= 5 then
      raise exception 'rate_limited: at most 5 complaints per account per day' using errcode = '53400';
    end if;
  elsif (select pg_catalog.count(*) from account.data_subject_requests d
          where d.user_id is null and d.kind = 'complaint' and d.channel = 'web_form'
            and d.requested_at > v_now - interval '1 hour') >= 60 then
    raise exception 'rate_limited: too many complaints from visitors in the last hour' using errcode = '53400';
  end if;

  insert into account.data_subject_requests
    (user_id, kind, channel, status, requested_at, acknowledge_by, due_by, contact_email, details, created_by)
  values
    (v_user, 'complaint', 'web_form', 'received', v_now,
     v_now + interval '30 days', v_now + interval '1 month', v_email, p_details, v_user)
  returning reference into v_ref;

  return v_ref;
end;
$$;

revoke all on function account.export_my_data() from public, anon, authenticated;
revoke all on function public.export_my_data() from public, anon, authenticated;
grant execute on function public.export_my_data() to authenticated;
-- create or replace keeps the existing grants on submit_dp_complaint (anon, authenticated).
