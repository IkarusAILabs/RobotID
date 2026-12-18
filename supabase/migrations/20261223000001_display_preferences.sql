-- PRF-03 (first cut): display and motion preferences on the Profile.
-- The columns already exist on account.user_profiles (util_account) with privacy-protective
-- defaults. This adds the one write path a signed-in reader uses, through the Data API's public
-- schema. Content-note and email preferences wait for features they would control.

create or replace function account.set_my_preferences(
  p_reduced_motion boolean,
  p_prefer_2d boolean,
  p_text_size text
)
returns table (reduced_motion boolean, prefer_2d boolean, text_size text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if p_reduced_motion is null or p_prefer_2d is null or p_text_size is null then
    raise exception 'preferences_required: pass every preference' using errcode = '22023';
  end if;
  if p_text_size not in ('default', 'large', 'x_large') then
    raise exception 'text_size_invalid: %', p_text_size using errcode = '22023';
  end if;
  return query
    update account.user_profiles p
       set reduced_motion = p_reduced_motion,
           prefer_2d = p_prefer_2d,
           text_size = p_text_size
     where p.user_id = v_uid
    returning p.reduced_motion, p.prefer_2d, p.text_size;
  if not found then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.set_my_preferences(
  p_reduced_motion boolean,
  p_prefer_2d boolean,
  p_text_size text
)
returns table (reduced_motion boolean, prefer_2d boolean, text_size text)
language sql
volatile
security definer
set search_path = ''
as $$
  select * from account.set_my_preferences(p_reduced_motion, p_prefer_2d, p_text_size);
$$;

revoke all on function account.set_my_preferences(boolean, boolean, text) from public, anon, authenticated;
revoke all on function public.set_my_preferences(boolean, boolean, text) from public, anon, authenticated;
grant execute on function account.set_my_preferences(boolean, boolean, text) to authenticated;
grant execute on function public.set_my_preferences(boolean, boolean, text) to authenticated;
