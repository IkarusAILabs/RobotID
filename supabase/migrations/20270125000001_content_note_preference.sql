-- PRF-03: the content-note preference. account.user_profiles.show_content_notes has existed since
-- the first migration (default true); this gives a signed-in reader the way to change it. When it
-- is off the website folds notes to one line; it never removes them, and Dreams & Nightmares
-- concepts always show theirs in full (database_design.md, show_content_notes).
--
-- The new parameter has a default, so a page opened before this change can still save. Leaving it
-- out keeps the stored choice. Replaced rather than overloaded: two versions would be ambiguous.

drop function public.set_my_preferences(boolean, boolean, text);
drop function account.set_my_preferences(boolean, boolean, text);

create function account.set_my_preferences(
  p_reduced_motion boolean,
  p_prefer_2d boolean,
  p_text_size text,
  p_show_content_notes boolean default null
)
returns table (reduced_motion boolean, prefer_2d boolean, text_size text, show_content_notes boolean)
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
           text_size = p_text_size,
           show_content_notes = coalesce(p_show_content_notes, p.show_content_notes)
     where p.user_id = v_uid
    returning p.reduced_motion, p.prefer_2d, p.text_size, p.show_content_notes;
  if not found then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;
end;
$$;

create function public.set_my_preferences(
  p_reduced_motion boolean,
  p_prefer_2d boolean,
  p_text_size text,
  p_show_content_notes boolean default null
)
returns table (reduced_motion boolean, prefer_2d boolean, text_size text, show_content_notes boolean)
language sql
volatile
security definer
set search_path = ''
as $$
  select * from account.set_my_preferences(p_reduced_motion, p_prefer_2d, p_text_size, p_show_content_notes);
$$;

revoke all on function account.set_my_preferences(boolean, boolean, text, boolean) from public, anon, authenticated;
revoke all on function public.set_my_preferences(boolean, boolean, text, boolean) from public, anon, authenticated;
grant execute on function account.set_my_preferences(boolean, boolean, text, boolean) to authenticated;
grant execute on function public.set_my_preferences(boolean, boolean, text, boolean) to authenticated;
