-- RobotID Stage 2, slice 1 — public views and RPC wrappers (database_design.md §3, §7.15, §9.3)
-- Published views are owned by the NOLOGIN role pub_view_owner with security_invoker = false:
-- they filter status = 'published' AND pub_view_owner's base-table policies admit only
-- published rows (defence in depth). This deliberately trips Supabase's
-- "security definer view" linter (documented choice, §3).
-- my_* views are security_invoker = true and read the caller's own rows through RLS.

-- pub_view_owner needs CREATE on public only while it takes ownership of the views.
grant usage, create on schema public to pub_view_owner;

-- ===========================================================================
-- public.robots [IIA #3] — header fields; never a score
-- ===========================================================================
create view public.robots
with (security_invoker = false, security_barrier = true)
as
select e.id,
       e.slug,
       e.canonical_name,
       e.model,
       e.generation,
       e.variant,
       e.deployment_status_code,
       d.name            as deployment_status_name,
       d.display_suffix  as deployment_status_suffix,
       d.observatory_column,
       e.deployment_status_evidenced_on,
       e.maturity_label_code,
       m.name            as maturity_label_name,
       e.trl_band,
       e.trl_is_editorial_inference,
       e.use_contexts,
       e.summary,
       e.non_affiliation_name,
       e.last_verified_at,
       e.last_reviewed_at
  from content.entities e
  left join content.deployment_statuses d on d.code = e.deployment_status_code
  left join content.maturity_labels m on m.code = e.maturity_label_code
 where e.kind = 'robot'
   and e.status = 'published'
   and e.archived_at is null;
comment on view public.robots is 'Published robot entities (header fields only). Owner: pub_view_owner.';

-- ===========================================================================
-- public.evidence_profiles — renders from the immutable published version, not live rows
-- ===========================================================================
create view public.evidence_profiles
with (security_invoker = false, security_barrier = true)
as
select e.id              as entity_id,
       e.slug,
       e.kind,
       e.canonical_name,
       v.id              as version_id,
       v.version_no,
       v.snapshot_json,
       v.snapshot_sha256,
       v.created_at      as published_at
  from content.entities e
  join editorial.profile_versions v on v.id = e.published_version_id
 where e.status = 'published'
   and e.archived_at is null;
comment on view public.evidence_profiles is 'Published evidence profiles from editorial.profile_versions. Owner: pub_view_owner.';

-- ===========================================================================
-- public.published_claims — status = 'published' and rank = 'preferred' [RED]
-- ===========================================================================
create view public.published_claims
with (security_invoker = false, security_barrier = true)
as
select c.id,
       c.entity_id,
       c.property,
       c.value_json,
       c.unit,
       c.value_raw_text,
       c.qualifiers_json,
       c.valid_from,
       c.valid_to,
       c.evidence_class,
       c.confidence_band,
       c.show_unverified_label,
       c.capability_status,
       c.term_type,
       c.maturity_label_code,
       c.inference,
       c.is_allegation_disputed,
       c.last_verified_at,
       c.reverify_due_at
  from content.claims c
  join content.entities e on e.id = c.entity_id
 where c.status = 'published'
   and c.rank = 'preferred'
   and e.status = 'published'
   and e.archived_at is null;
comment on view public.published_claims is 'Published, preferred claims of published entities. Owner: pub_view_owner.';

-- ===========================================================================
-- public.claim_sources — never projects normalised_text
-- ===========================================================================
create view public.claim_sources
with (security_invoker = false, security_barrier = true)
as
select r.id            as reference_id,
       r.claim_id,
       s.publisher,
       s.title,
       s.url,
       s.tier          as source_tier,
       s.is_state_linked_media,
       s.published_at,
       ss.retrieved_at,
       ss.fetch_mode,
       case ss.fetch_mode
         when 'full'         then 'read in full'
         when 'snippet_only' then 'seen as search summary only'
         else 'not read in full'
       end             as fetch_mode_label,
       ss.archived_url,
       r.quote_verbatim,
       r.locator
  from content.claim_references r
  join content.claims c            on c.id = r.claim_id
  join content.entities e          on e.id = c.entity_id
  join staging.source_snapshots ss on ss.id = r.snapshot_id
  join staging.sources s           on s.id = ss.source_id
 where r.quote_verified
   and c.status = 'published'
   and c.rank = 'preferred'
   and e.status = 'published'
   and e.archived_at is null;
comment on view public.claim_sources is 'Sources and verbatim quotes behind published claims (no snapshot text). Owner: pub_view_owner.';

-- Grants: read-only to anon and authenticated; nothing else.
revoke all on public.robots, public.evidence_profiles, public.published_claims, public.claim_sources
  from public, anon, authenticated;
grant select on public.robots, public.evidence_profiles, public.published_claims, public.claim_sources
  to anon, authenticated;

alter view public.robots            owner to pub_view_owner;
alter view public.evidence_profiles owner to pub_view_owner;
alter view public.published_claims  owner to pub_view_owner;
alter view public.claim_sources     owner to pub_view_owner;

revoke create on schema public from pub_view_owner;

-- ===========================================================================
-- public.my_settings — security_invoker; RLS returns the caller's own row only
-- ===========================================================================
create view public.my_settings
with (security_invoker = true)
as
select p.user_id,
       p.reduced_motion,
       p.prefer_2d,
       p.text_size,
       p.retrieval_reminders_opt_in,
       p.analytics_opt_out,
       p.show_content_notes
  from account.user_profiles p
 where p.user_id = (select auth.uid());
revoke all on public.my_settings from public, anon, authenticated;
grant select on public.my_settings to authenticated;

-- ===========================================================================
-- RPC wrappers in public (the only schema the Data API exposes). Thin SECURITY DEFINER
-- shims; every check lives in the wrapped function, which reads auth.uid() itself.
-- ===========================================================================
create or replace function public.record_age_screen(
  p_date_of_birth  date,
  p_screen_version text,
  p_terms_version  text,
  p_client_hint    text default null)
returns table (age_screen_id uuid, outcome text)
language sql
volatile
security definer
set search_path = ''
as $$
  select r.age_screen_id, r.outcome::text
    from account.record_age_screen(p_date_of_birth, p_screen_version, p_terms_version, p_client_hint) r;
$$;

create or replace function public.delete_my_account(p_confirmation text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select account.delete_my_account(p_confirmation);
$$;

create or replace function public.cancel_pending_deletion()
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select account.cancel_pending_deletion();
$$;

create or replace function public.submit_dp_complaint(p_details text, p_contact_email text default null)
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select account.submit_dp_complaint(p_details, p_contact_email);
$$;

-- Studio RPCs (staff checks inside the wrapped functions)
create or replace function public.publish_entity(p_kind text, p_id uuid, p_change_summary text)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select editorial.publish_entity(p_kind::content.content_kind, p_id, p_change_summary);
$$;

create or replace function public.remove_underage_account(p_user_id uuid, p_reason_code text)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select ops.remove_underage_account(p_user_id, p_reason_code);
$$;

revoke all on function public.record_age_screen(date, text, text, text) from public, anon, authenticated;
revoke all on function public.delete_my_account(text) from public, anon, authenticated;
revoke all on function public.cancel_pending_deletion() from public, anon, authenticated;
revoke all on function public.submit_dp_complaint(text, text) from public, anon, authenticated;
revoke all on function public.publish_entity(text, uuid, text) from public, anon, authenticated;
revoke all on function public.remove_underage_account(uuid, text) from public, anon, authenticated;

grant execute on function public.record_age_screen(date, text, text, text) to anon, authenticated;
grant execute on function public.submit_dp_complaint(text, text) to anon, authenticated;
grant execute on function public.delete_my_account(text) to authenticated;
grant execute on function public.cancel_pending_deletion() to authenticated;
grant execute on function public.publish_entity(text, uuid, text) to authenticated;
grant execute on function public.remove_underage_account(uuid, text) to authenticated;
