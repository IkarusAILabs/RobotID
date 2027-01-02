-- One year for what the marketplace keeps, as the owner decided on 2 January 2027 (ADR-031).
--   * Earlier copies of listings and ended suspensions: one year instead of two.
--   * New: withdrawn documents, reviews of documents, earlier prices and earlier output figures.
-- Nothing is removed by this migration. The clean-up stays off until an admin records the approval and
-- switches it on. Files are not here: the database cannot delete them, and an admin does it in the Studio.

-- Some tables count their rows with numbers; the clean-up works with one list of IDs.
create or replace function ops.number_as_id(p_number bigint)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.lpad(pg_catalog.to_hex(p_number), 32, '0')::uuid;
$$;

-- Whether any copy of a listing still says what a review was about. Copies in every state, also those of
-- a suspended company: marketplace.review_items() leaves these out. Drafts do not count.
create or replace function marketplace.review_in_copies(p_company_id uuid, p_document_id uuid, p_review_hash text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1
      from marketplace.solutions s
      join marketplace.solution_versions v on v.solution_id = s.id
     cross join lateral (
        select s.id as about, e.claim
          from pg_catalog.jsonb_array_elements(coalesce(v.solution -> 'claims', '[]'::jsonb)) as e(claim)
        union all
        select null, e.claim
          from pg_catalog.jsonb_array_elements(coalesce(v.company -> 'claims', '[]'::jsonb)) as e(claim)) c
     where s.company_id = p_company_id
       and c.claim -> 'documents' @> pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', p_document_id))
       and marketplace.hash_of(marketplace.review_subject(
             p_company_id, c.about, v.solution, v.company, c.claim, p_document_id)) = p_review_hash);
end;
$$;

-- The next three as in 20270206000001_marketplace_enquiries.sql, with the four new kinds.
create or replace function ops.retention_kinds()
returns table (kind text, unit text, min_period integer, max_period integer)
language sql
immutable
security definer
set search_path = ''
as $$
  values ('failed_age_screen', 'days', 1, 365),
         ('invitation', 'days', 1, 365),
         ('auth_log', 'days', 30, 730),
         ('job_log', 'days', 30, 730),
         ('error_report', 'months', 1, 84),
         ('request_text', 'months', 1, 84),
         ('request_record', 'months', 12, 120),
         ('marketplace_report', 'months', 1, 84),
         ('marketplace_version', 'months', 6, 84),
         ('marketplace_suspension', 'months', 6, 84),
         ('marketplace_enquiry', 'months', 1, 36),
         -- After the copies of listings, which can be the last thing that holds on to these two.
         ('marketplace_document', 'months', 6, 84),
         -- Never less than a year: that is how long a review counts, and the one before it can decide
         -- from when (marketplace.last_review).
         ('marketplace_review', 'months', 12, 84),
         ('marketplace_offer', 'months', 6, 84),
         ('marketplace_output', 'months', 6, 84);
$$;

create or replace function ops.expired_ids(p_kind text)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cutoff timestamptz := ops.retention_cutoff(p_kind);
begin
  case p_kind
    -- Refused screens, and passed ones nobody opened an account with.
    when 'failed_age_screen' then return query
      select a.id from account.age_screen_records a
       where a.user_id is null and a.screened_at < v_cutoff
         and not exists (select 1 from account.users u where u.age_screen_id = a.id);
    when 'invitation' then return query
      select i.id from account.registration_invites i where i.expires_at < v_cutoff;
    when 'auth_log' then return query
      select l.id from auth.audit_log_entries l where l.created_at < v_cutoff;
    when 'job_log' then return query
      select j.id from ops.job_runs j where j.ended_at < v_cutoff;
    when 'error_report' then return query
      select r.id from editorial.error_reports r
       where r.status in ('actioned', 'declined') and r.handled_at < v_cutoff;
    when 'request_text' then return query
      select d.id from account.data_subject_requests d
       where d.status = 'closed' and coalesce(d.completed_at, d.responded_at, d.requested_at) < v_cutoff
         and (d.details is not null or d.contact_email is not null or d.outcome_note is not null
              or d.extension_reason <> 'Removed');
    when 'request_record' then return query
      select d.id from account.data_subject_requests d
       where d.status = 'closed' and coalesce(d.completed_at, d.responded_at, d.requested_at) < v_cutoff;
    when 'marketplace_report' then return query
      select r.id from marketplace.content_reports r where r.status <> 'open' and r.decided_at < v_cutoff;
    -- Earlier copies, with the decision and the objection about them. Never one that is waiting or
    -- published, nor any of a solution with an objection that is open or was answered since the cutoff:
    -- without the later ones, an old refusal would look like the last answer. Oldest first, for the
    -- same reason.
    when 'marketplace_version' then return query
      select v.id from marketplace.solution_versions v
       where v.state not in ('submitted', 'published') and coalesce(v.ended_at, v.decided_at) < v_cutoff
         and not exists (select 1 from marketplace.objections o join marketplace.solution_versions w on w.id = o.version_id
                          where w.solution_id = v.solution_id and (o.status = 'open' or o.decided_at >= v_cutoff))
       order by coalesce(v.ended_at, v.decided_at), v.version_no;
    when 'marketplace_suspension' then return query
      select s.id from marketplace.company_suspensions s
       where s.lifted_at < v_cutoff
         and not exists (select 1 from marketplace.objections o where o.suspension_id = s.id and o.status = 'open');
    -- Counted from the day it was sent, whatever became of it. One that is reported waits for our answer.
    when 'marketplace_enquiry' then return query
      select e.id from marketplace.enquiries e
       where e.created_at < v_cutoff
         and not exists (select 1 from marketplace.content_reports r where r.enquiry_id = e.id and r.status = 'open');
    -- The file went when the company withdrew it. What was said about it stays while a copy names it.
    when 'marketplace_document' then return query
      select d.id from marketplace.evidence_documents d
       where d.withdrawn_at < v_cutoff and not marketplace.document_in_copies(d.id, null);
    -- Replaced by a later one, or about something that no copy says any more. Of the second kind never
    -- one of a pair whose later half is recent: what is left would count from too late a day.
    when 'marketplace_review' then return query
      select ops.number_as_id(r.id) from marketplace.evidence_reviews r
       where r.reviewed_at < v_cutoff
         and (exists (select 1 from marketplace.evidence_reviews n
                       where n.review_hash = r.review_hash and n.document_id = r.document_id
                         and n.id > r.id and n.reviewed_at < v_cutoff)
              or (not exists (select 1 from marketplace.evidence_reviews n
                               where n.review_hash = r.review_hash and n.document_id = r.document_id
                                 and n.reviewed_at >= v_cutoff)
                  and not marketplace.review_in_copies(r.company_id, r.document_id, r.review_hash)));
    -- The last one always stays: it is what the company says today, however old. The date that counts is
    -- when the next one took its place.
    when 'marketplace_offer' then return query
      select ops.number_as_id(o.id) from marketplace.commercial_offers o
       where exists (select 1 from marketplace.commercial_offers n
                      where n.solution_id = o.solution_id and n.id > o.id and n.created_at < v_cutoff);
    when 'marketplace_output' then return query
      select ops.number_as_id(p.id) from marketplace.production_declarations p
       where exists (select 1 from marketplace.production_declarations n
                      where n.solution_id = p.solution_id and n.kind = p.kind and n.id > p.id and n.created_at < v_cutoff);
  end case;
end;
$$;

create or replace function ops.purge_expired()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_run    uuid;
  v_ids    uuid[];
  v_n      integer;
  v_total  integer := 0;
  v_done   text[] := '{}';
  v_failed text[] := '{}';
  k        record;
begin
  if not coalesce((ops.retention_setting() ->> 'enabled')::boolean, false) then
    return 0;
  end if;
  insert into ops.job_runs (job_name) values ('purge_expired') returning id into v_run;

  for k in select r.kind from ops.retention_kinds() r loop
    begin
      -- At most 1,000 of a kind in one run: a mistake in a setting cannot empty a table overnight.
      select coalesce(pg_catalog.array_agg(e.id), '{}'::uuid[]) into v_ids
        from (select x.id from ops.expired_ids(k.kind) x(id) limit 1000) e;
      v_n := 0;
      if k.kind = 'failed_age_screen' then
        delete from account.age_screen_records a where a.id = any (v_ids);
      elsif k.kind = 'invitation' then
        delete from account.registration_invites i where i.id = any (v_ids);
      elsif k.kind = 'auth_log' then
        delete from auth.audit_log_entries l where l.id = any (v_ids);
      elsif k.kind = 'job_log' then
        delete from ops.job_runs j where j.id = any (v_ids);
      elsif k.kind = 'error_report' then
        delete from editorial.error_reports r where r.id = any (v_ids);
      elsif k.kind = 'request_text' then
        -- The row stays: it shows that a request was made and answered in time.
        update account.data_subject_requests d
           set details = null, contact_email = null, outcome_note = null,
               extension_reason = case when d.extension_reason is null then null else 'Removed' end
         where d.id = any (v_ids);
      elsif k.kind = 'request_record' then
        delete from account.data_subject_requests d where d.id = any (v_ids);
      elsif k.kind = 'marketplace_report' then
        delete from marketplace.content_reports r where r.id = any (v_ids);
      elsif k.kind = 'marketplace_version' then
        delete from marketplace.solution_versions v where v.id = any (v_ids);
      elsif k.kind = 'marketplace_suspension' then
        delete from marketplace.company_suspensions s where s.id = any (v_ids);
      elsif k.kind = 'marketplace_enquiry' then
        delete from marketplace.enquiries e where e.id = any (v_ids);
      elsif k.kind = 'marketplace_document' then
        delete from marketplace.evidence_documents d where d.id = any (v_ids);
      elsif k.kind = 'marketplace_review' then
        delete from marketplace.evidence_reviews r where ops.number_as_id(r.id) = any (v_ids);
      elsif k.kind = 'marketplace_offer' then
        delete from marketplace.commercial_offers o where ops.number_as_id(o.id) = any (v_ids);
      elsif k.kind = 'marketplace_output' then
        delete from marketplace.production_declarations p where ops.number_as_id(p.id) = any (v_ids);
      end if;
      get diagnostics v_n = row_count;
      v_total := v_total + v_n;
      if v_n > 0 then
        v_done := v_done || pg_catalog.format('%s %s', v_n, k.kind);
      end if;
    exception when others then
      -- One kind failing must not stop the others. SQLSTATE only: a message can quote a row.
      v_failed := v_failed || pg_catalog.format('%s %s', k.kind, sqlstate);
    end;
  end loop;

  update ops.job_runs j
     set status = case when pg_catalog.cardinality(v_failed) > 0 then 'failed' else 'succeeded' end,
         ended_at = pg_catalog.clock_timestamp(), rows_affected = v_total,
         error_text = nullif(pg_catalog.array_to_string(v_failed, ', '), '')
   where j.id = v_run;

  -- The lasting record: how many of each kind, and nothing about whose they were.
  if v_total > 0 then
    insert into editorial.change_events (
      event_source, schema_name, table_name, row_id, operation, actor_role, diff_summary)
    values ('db_trigger', 'ops', 'retention', v_run, 'delete', 'system',
            'Retention clean-up: ' || pg_catalog.array_to_string(v_done, ', '));
  end if;
  return v_total;
end;
$$;

-- Nobody has approved the new periods, so the setting goes back to off and not approved.
update editorial.policy_parameters p
   set value_json = p.value_json
         || '{"enabled": false, "approved_by": null, "approved_on": null}'::jsonb
         || pg_catalog.jsonb_build_object('periods', (p.value_json -> 'periods')
              || '{"marketplace_report": 12, "marketplace_version": 12, "marketplace_suspension": 12, "marketplace_enquiry": 12,
                   "marketplace_document": 12, "marketplace_review": 12, "marketplace_offer": 12, "marketplace_output": 12}'::jsonb),
       rationale = 'One year for the marketplace. The periods still need an approval, so the clean-up is off.'
 where p.key = 'retention';

revoke all on function ops.number_as_id(bigint), marketplace.review_in_copies(uuid, uuid, text)
  from public, anon, authenticated;
