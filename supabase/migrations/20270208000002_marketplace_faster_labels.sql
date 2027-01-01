-- Faster labels (ADR-030). With 1,000 listings, a search for checked evidence took 2.9 seconds, and Supabase stops a
-- visitor's question after three. Nearly all of it was planning: a function in SQL that cannot be merged into its caller
-- is planned again in every call, and each label calls five of them. PL/pgSQL keeps the plan.
-- Only the language changes. The queries are word for word those of 20270203000001_marketplace_assurance.sql and
-- 20270201000001_submissions.sql, and tests/053 holds them to the same labels.

create or replace function marketplace.hash_of(p_value jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  return (
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_value::text, 'UTF8')), 'hex'));
end;
$$;

create or replace function marketplace.review_subject(
  p_company_id uuid, p_solution_id uuid, p_solution jsonb, p_company jsonb, p_claim jsonb, p_document_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
  select pg_catalog.jsonb_build_object(
    'about', case when p_solution_id is null
      then pg_catalog.jsonb_build_object('company', p_company_id, 'identity', marketplace.company_identity_hash(p_company_id),
             -- As the page shows them: a check of a new name says nothing about a copy with the old one.
             'name', p_company -> 'name', 'country', p_company -> 'country_code')
      else pg_catalog.jsonb_build_object('solution', p_solution_id, 'name', p_solution -> 'name',
             'made_by', p_solution -> 'made_by', 'version', p_solution -> 'product_version') end,
    -- Our own wording of a name on our list may change without touching a review.
    'claim', p_claim - array['id', 'title', 'documents']
             - case when p_claim ->> 'code' is null then 'title' else 'name' end,
    'document', p_document_id,
    'file', (select d.file_hash from marketplace.evidence_documents d where d.id = p_document_id)));
end;
$$;

create or replace function marketplace.last_review(p_document_id uuid, p_review_hash text)
returns table (opinion text, level text, reviewer_id uuid, reviewed_at timestamptz, since timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  select v.opinion, v.level, v.reviewer_id, v.reviewed_at,
         case when v.level = 'independently_assessed' then coalesce((
           select e.reviewed_at from marketplace.evidence_reviews e
            where e.review_hash = p_review_hash and e.document_id = p_document_id and e.id < v.id
            order by e.id desc limit 1), v.reviewed_at)
         else v.reviewed_at end
    from marketplace.evidence_reviews v
   where v.review_hash = p_review_hash and v.document_id = p_document_id
   order by v.id desc limit 1;
end;
$$;

create or replace function marketplace.evidence_status(p_document_id uuid, p_review_hash text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
  select pg_catalog.jsonb_build_object(
    'id', p_document_id,
    'label', case
      when d.id is null or d.withdrawn_at is not null then 'withdrawn'
      when d.expires_on < current_date then 'expired'
      when r.level <> 'document_supplied' and r.since < pg_catalog.now() - interval '1 year' then 'review_required'
      else coalesce(r.level, 'document_supplied') end,
    'reviewed_at', case when r.level <> 'document_supplied' then r.reviewed_at end,
    'withdrawn_at', d.withdrawn_at)
    from (select 1) one
    left join marketplace.evidence_documents d on d.id = p_document_id
    left join lateral marketplace.last_review(p_document_id, p_review_hash) r on true);
end;
$$;

create or replace function marketplace.assurance(
  p_company_id uuid, p_solution_id uuid, p_solution jsonb, p_company jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return (
  with stated as (
    select p_solution_id as solution_id, e.claim, e.n
      from pg_catalog.jsonb_array_elements(coalesce(p_solution -> 'claims', '[]'::jsonb)) with ordinality as e(claim, n)
    union all
    select null, e.claim, 1000 + e.n
      from pg_catalog.jsonb_array_elements(coalesce(p_company -> 'claims', '[]'::jsonb)) with ordinality as e(claim, n)
  )
  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
           'claim', s.claim -> 'id',
           'label', case
             when s.claim ->> 'answer' <> 'declared' then s.claim ->> 'answer'
             when d.live = 0 and f.replaced_by is not null then 'review_required'
             when d.live = 0 then 'supplier_declared'
             when d.best is null and d.expired then 'expired'
             when d.best is null or f.replaced_by is not null then 'review_required'
             else d.best end,
           'replaced_by', f.replaced_by,
           'documents', d.items) order by s.n), '[]'::jsonb)
    from stated s
    left join marketplace.frameworks f
      on f.code = s.claim ->> 'code' and s.claim ->> 'subject' = 'framework' and f.replaced_on <= current_date
   cross join lateral (
      select coalesce(pg_catalog.jsonb_agg(x.status order by x.n), '[]'::jsonb) as items,
             count(*) filter (where x.status ->> 'label' <> 'withdrawn') as live,
             coalesce(pg_catalog.bool_or(x.status ->> 'label' = 'expired'), false) as expired,
             (array['document_supplied', 'document_verified', 'independently_assessed'])[
               max(pg_catalog.array_position(
                 array['document_supplied', 'document_verified', 'independently_assessed'], x.status ->> 'label'))] as best
        from (select e.n, marketplace.evidence_status((e.doc ->> 'id')::uuid, marketplace.hash_of(
                       marketplace.review_subject(p_company_id, s.solution_id, p_solution, p_company, s.claim, (e.doc ->> 'id')::uuid))) as status
                from pg_catalog.jsonb_array_elements(coalesce(s.claim -> 'documents', '[]'::jsonb)) with ordinality as e(doc, n)) x
    ) d);
end;
$$;
