-- RobotID Stage 2, slice 2 — consent recording at sign-up and afterwards
-- (database_design.md §7.1 consent_records, §10.1; AUTH-01, AUTH-03; #DL98, #DL103/#DL162, #DL163).
--
-- Contract with the web app:
--   1. public.record_age_screen(...)            → age_screen_id
--   2. supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true,
--        data: { age_screen_id, consents: { terms_and_privacy: true, ... } } } })
--      or supabase.auth.signInAnonymously({ options: { data: { age_screen_id } } })
--   GoTrue inserts auth.users; tg_auth_users__create_account (account.complete_sign_up) runs in the
--   same transaction and refuses the sign-up by raising, so no auth user exists without its
--   account, age-screen claim and consent rows.
--
-- raw_user_meta_data.consents: a JSON object of consent_key → boolean.
--   terms_and_privacy    required true for an email sign-up (18+ terms and privacy notice, one
--                        versioned text; the version is the age screen's terms_version).
--                        Recorded as two rows: terms_18_plus and privacy_notice.
--   retrieval_reminders  optional opt-in (default off); kept in step with
--                        user_profiles.retrieval_reminders_opt_in.
--   learning_gain_study  optional opt-in.
--   analytics            optional. NOT a consent (#DL163: PECR Sch. A1 para. 5 statistical-purposes
--                        exception with a simple opt-out). true = notice acknowledged, no objection;
--                        false = objection. Kept in step with user_profiles.analytics_opt_out.
--                        Omitted = no row; analytics_opt_out stays false.
--   Any other key, or a non-boolean value, refuses the sign-up (consents_invalid).
-- Anonymous sessions (auth.users.is_anonymous = true) may omit consents: they get the
-- terms_18_plus row from the age screen, as in slice 1. When an anonymous user later links an
-- email, the app calls public.record_consent('terms_and_privacy', true).

-- ===========================================================================
-- account.complete_sign_up (trigger tg_auth_users__create_account, unchanged binding)
-- ===========================================================================
create or replace function account.complete_sign_up()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_screen_id uuid;
  v_screen    account.age_screen_records%rowtype;
  v_minutes   int;
  v_is_anon   boolean;
  v_consents  jsonb;
  v_key       text;
  v_value     jsonb;
  v_terms     boolean;
  v_reminders boolean;
  v_study     boolean;
  v_analytics boolean;
begin
  v_is_anon  := coalesce((pg_catalog.to_jsonb(new) ->> 'is_anonymous')::boolean, false);
  v_consents := new.raw_user_meta_data -> 'consents';

  -- 1. Age screen: passed, unclaimed, fresh (unchanged from slice 1).
  begin
    v_screen_id := nullif(new.raw_user_meta_data ->> 'age_screen_id', '')::uuid;
  exception when invalid_text_representation then
    v_screen_id := null;
  end;
  if v_screen_id is null then
    raise exception 'age_screen_required: sign-up needs a passed age screen'
      using errcode = 'P0001';
  end if;

  select (p.value_json #>> '{}')::int into v_minutes
    from editorial.policy_parameters p where p.key = 'age_screen_token_minutes';
  v_minutes := coalesce(v_minutes, 30);

  select a.* into v_screen
    from account.age_screen_records a
   where a.id = v_screen_id
   for update;

  if not found
     or v_screen.outcome <> 'passed'
     or v_screen.user_id is not null
     or v_screen.claimed_at is not null
     or v_screen.screened_at < pg_catalog.now() - pg_catalog.make_interval(mins => v_minutes) then
    raise exception 'age_screen_invalid: the age screen is missing, not passed, already used or expired'
      using errcode = 'P0001';
  end if;

  -- 2. Consents.
  if v_consents is null or pg_catalog.jsonb_typeof(v_consents) = 'null' then
    if not v_is_anon then
      raise exception 'consent_required: sign-up needs consents.terms_and_privacy = true'
        using errcode = 'P0001';
    end if;
    v_consents := '{}'::jsonb;
  elsif pg_catalog.jsonb_typeof(v_consents) <> 'object' then
    raise exception 'consents_invalid: consents must be an object of consent key to boolean'
      using errcode = 'P0001';
  else
    for v_key, v_value in
      select e.key, e.value from pg_catalog.jsonb_each(v_consents) e
    loop
      if v_key not in ('terms_and_privacy', 'retrieval_reminders', 'learning_gain_study', 'analytics') then
        raise exception 'consents_invalid: unknown consent key %', v_key
          using errcode = 'P0001';
      end if;
      if pg_catalog.jsonb_typeof(v_value) <> 'boolean' then
        raise exception 'consents_invalid: consent % must be true or false', v_key
          using errcode = 'P0001';
      end if;
    end loop;
    if (v_consents ->> 'terms_and_privacy') is distinct from 'true' then
      raise exception 'consent_required: sign-up needs consents.terms_and_privacy = true'
        using errcode = 'P0001';
    end if;
  end if;

  v_terms     := (v_consents ->> 'terms_and_privacy')::boolean;
  v_reminders := (v_consents ->> 'retrieval_reminders')::boolean;
  v_study     := (v_consents ->> 'learning_gain_study')::boolean;
  v_analytics := (v_consents ->> 'analytics')::boolean;

  -- 3. Account rows.
  insert into account.users (id, status, is_anonymous_session, age_screen_id,
                             terms_version_accepted, terms_accepted_at)
  values (new.id, 'active', v_is_anon, v_screen_id, v_screen.terms_version, pg_catalog.now());

  update account.age_screen_records
     set user_id = new.id, claimed_at = pg_catalog.now()
   where id = v_screen_id;

  -- High-privacy defaults for everyone (Children's Code standard 7; ADR-015); the learner's own
  -- sign-up choices are the only things that change them.
  insert into account.user_profiles (user_id, retrieval_reminders_opt_in, analytics_opt_out)
  values (new.id, coalesce(v_reminders, false), coalesce(not v_analytics, false));

  -- 4. Consent records (append-only; current state = latest row per kind).
  insert into account.consent_records (user_id, consent_kind, version, granted, source)
  values (new.id, 'terms_18_plus', v_screen.terms_version, true, 'sign_up');

  if v_terms then
    insert into account.consent_records (user_id, consent_kind, version, granted, source)
    values (new.id, 'privacy_notice', v_screen.terms_version, true, 'sign_up');
  end if;
  if v_reminders is not null then
    insert into account.consent_records (user_id, consent_kind, version, granted, source)
    values (new.id, 'retrieval_reminders', v_screen.terms_version, v_reminders, 'sign_up');
  end if;
  if v_study is not null then
    insert into account.consent_records (user_id, consent_kind, version, granted, source)
    values (new.id, 'learning_gain_study', v_screen.terms_version, v_study, 'sign_up');
  end if;
  if v_analytics is not null then
    insert into account.consent_records (user_id, consent_kind, version, granted, source)
    values (new.id, 'analytics', v_screen.terms_version, v_analytics, 'sign_up');
  end if;

  return new;
end;
$$;

-- ===========================================================================
-- Anonymous → permanent: keep account.users.is_anonymous_session in step when GoTrue links an
-- email identity to an anonymous user (auth.users.is_anonymous true → false).
-- ===========================================================================
create or replace function account.sync_anonymous_flag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Read through to_jsonb (as complete_sign_up does) so the function never depends on the
  -- auth.users column list of a given GoTrue version.
  v_new_anon boolean;
  v_old_anon boolean;
begin
  v_new_anon := coalesce((pg_catalog.to_jsonb(new) ->> 'is_anonymous')::boolean, false);
  v_old_anon := coalesce((pg_catalog.to_jsonb(old) ->> 'is_anonymous')::boolean, false);
  if v_new_anon is not distinct from v_old_anon then
    return null;  -- every sign-in updates auth.users; nothing to do
  end if;
  update account.users u
     set is_anonymous_session = v_new_anon
   where u.id = new.id
     and u.is_anonymous_session is distinct from v_new_anon;
  return null;
end;
$$;

create trigger tg_auth_users__sync_anonymous
  after update on auth.users
  for each row
  execute function account.sync_anonymous_flag();

-- ===========================================================================
-- account.record_consent: a change of mind is a new row (source 'settings'); own row only.
-- Returns the new consent_records id (for terms_and_privacy, the terms_18_plus row).
-- ===========================================================================
create or replace function account.record_consent(p_consent_key text, p_granted boolean)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_status  account.user_status;
  v_version text;
  v_id      uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_granted is null then
    raise exception 'granted_required: pass true or false' using errcode = '22023';
  end if;

  select u.status, u.terms_version_accepted into v_status, v_version
    from account.users u where u.id = v_uid;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'active' then
    raise exception 'account_not_active' using errcode = 'P0001';
  end if;

  case p_consent_key
    when 'terms_and_privacy' then
      if not p_granted then
        raise exception 'terms_cannot_be_withdrawn: withdrawing the 18+ terms means deleting the account (public.delete_my_account)'
          using errcode = '22023';
      end if;
      insert into account.consent_records (user_id, consent_kind, version, granted, source)
      values (v_uid, 'terms_18_plus', v_version, true, 'settings')
      returning id into v_id;
      insert into account.consent_records (user_id, consent_kind, version, granted, source)
      values (v_uid, 'privacy_notice', v_version, true, 'settings');

    when 'retrieval_reminders' then
      insert into account.consent_records (user_id, consent_kind, version, granted, source)
      values (v_uid, 'retrieval_reminders', v_version, p_granted, 'settings')
      returning id into v_id;
      update account.user_profiles p
         set retrieval_reminders_opt_in = p_granted
       where p.user_id = v_uid;

    when 'learning_gain_study' then
      insert into account.consent_records (user_id, consent_kind, version, granted, source)
      values (v_uid, 'learning_gain_study', v_version, p_granted, 'settings')
      returning id into v_id;

    when 'analytics' then
      -- #DL163: granted = false records an objection; true withdraws it.
      insert into account.consent_records (user_id, consent_kind, version, granted, source)
      values (v_uid, 'analytics', v_version, p_granted, 'settings')
      returning id into v_id;
      update account.user_profiles p
         set analytics_opt_out = not p_granted
       where p.user_id = v_uid;

    else
      raise exception 'unknown_consent_key: %', coalesce(p_consent_key, '(null)')
        using errcode = '22023';
  end case;

  return v_id;
end;
$$;

-- account.set_analytics_opt_out (#DL163): the Profile-settings objection control.
-- Returns the stored opt-out value.
create or replace function account.set_analytics_opt_out(p_opt_out boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_opt_out is null then
    raise exception 'opt_out_required: pass true or false' using errcode = '22023';
  end if;
  perform account.record_consent('analytics', not p_opt_out);
  return p_opt_out;
end;
$$;

revoke all on function account.sync_anonymous_flag() from public, anon, authenticated;
revoke all on function account.record_consent(text, boolean) from public, anon, authenticated;
revoke all on function account.set_analytics_opt_out(boolean) from public, anon, authenticated;
grant execute on function account.record_consent(text, boolean) to authenticated;
grant execute on function account.set_analytics_opt_out(boolean) to authenticated;
