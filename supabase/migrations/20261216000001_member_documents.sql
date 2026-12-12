-- RobotID Stage 2 — early-access readiness content for signed-in readers (readiness content
-- policy §9). The text is kept out of the public source code: editors import it in the
-- Studio from the private content repository, and it is served only to signed-in readers.
--
-- * editorial.member_documents holds pages and cases as JSON. No role can read the table
--   directly; access is through the functions below, which check the caller themselves.
-- * Readers (any signed-in account) get the documents without reviewers' notes.
-- * Editors (aal2) see everything; importing needs a senior editor or admin.

create table editorial.member_documents (
  slug        text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  kind        text not null check (kind in ('page', 'case')),
  area        text not null check (area in ('work', 'home', 'conflict')),
  title       text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) between 3 and 200),
  body        jsonb not null check (pg_catalog.jsonb_typeof(body) = 'object'),
  sort_order  integer not null default 0,
  updated_at  timestamptz not null default now(),
  updated_by  uuid null references account.users(id) on delete set null
);
alter table editorial.member_documents enable row level security;
alter table editorial.member_documents force row level security;
-- No grants and no policies: only the SECURITY DEFINER functions below read or write it.

-- Removes reviewers' notes ({"kind":"note"} blocks) from a page body.
create or replace function editorial.strip_review_notes(p_body jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case
    when pg_catalog.jsonb_typeof(p_body -> 'sections') <> 'array' then p_body
    else pg_catalog.jsonb_set(p_body, '{sections}', coalesce((
      select pg_catalog.jsonb_agg(
               case when pg_catalog.jsonb_typeof(s -> 'blocks') = 'array'
                    then pg_catalog.jsonb_set(s, '{blocks}', coalesce((
                           select pg_catalog.jsonb_agg(b order by o)
                             from pg_catalog.jsonb_array_elements(s -> 'blocks') with ordinality as x(b, o)
                            where coalesce(b ->> 'kind', '') <> 'note'), '[]'::jsonb))
                    else s end
               order by so)
        from pg_catalog.jsonb_array_elements(p_body -> 'sections') with ordinality as y(s, so)), '[]'::jsonb))
  end;
$$;

create or replace function editorial.assert_signed_in()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in: early-access content needs a signed-in account' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

-- Reader list: title, area, kind and summary of each document.
create or replace function editorial.member_documents()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_signed_in();
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'slug', d.slug, 'kind', d.kind, 'area', d.area, 'title', d.title,
             'summary', d.body ->> 'summary', 'minutes', d.body -> 'minutes')
           order by d.sort_order, d.slug)
      from editorial.member_documents d), '[]'::jsonb);
end;
$$;

-- One document for a reader, without reviewers' notes. Null when there is no such document.
create or replace function editorial.member_document(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_signed_in();
  return (
    select pg_catalog.jsonb_build_object(
             'slug', d.slug, 'kind', d.kind, 'area', d.area, 'title', d.title,
             'body', editorial.strip_review_notes(d.body), 'updated_at', d.updated_at)
      from editorial.member_documents d
     where d.slug = pg_catalog.btrim(coalesce(p_slug, '')));
end;
$$;

-- Everything, notes included, for editors.
create or replace function editorial.studio_member_documents()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  return coalesce((
    select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
             'slug', d.slug, 'kind', d.kind, 'area', d.area, 'title', d.title, 'body', d.body,
             'sort_order', d.sort_order, 'updated_at', d.updated_at)
           order by d.sort_order, d.slug)
      from editorial.member_documents d), '[]'::jsonb);
end;
$$;

-- Imports (inserts or replaces) documents from the private content repository.
-- p_docs: {"documents": [{slug, kind, area, title, body, sort_order?}, ...]}. All or nothing.
create or replace function editorial.import_member_documents(p_docs jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_actor uuid := editorial.assert_editor();
  v_doc   jsonb;
  v_n     integer := 0;
begin
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: importing early-access content needs a senior editor or admin' using errcode = '42501';
  end if;
  if p_docs is null or pg_catalog.jsonb_typeof(p_docs -> 'documents') <> 'array'
     or pg_catalog.jsonb_array_length(p_docs -> 'documents') = 0 then
    raise exception 'invalid_import: expected {"documents": [...]} with at least one document' using errcode = '22023';
  end if;
  if pg_catalog.jsonb_array_length(p_docs -> 'documents') > 50 or pg_catalog.octet_length(p_docs::text) > 1000000 then
    raise exception 'invalid_import: at most 50 documents and 1 MB at a time' using errcode = '22023';
  end if;

  for v_doc in select x from pg_catalog.jsonb_array_elements(p_docs -> 'documents') x loop
    if pg_catalog.jsonb_typeof(v_doc) <> 'object'
       or pg_catalog.jsonb_typeof(v_doc -> 'body') is distinct from 'object'
       or (v_doc ->> 'slug') is null or (v_doc ->> 'kind') is null
       or (v_doc ->> 'area') is null or (v_doc ->> 'title') is null then
      raise exception 'invalid_import: each document needs slug, kind, area, title and a body object' using errcode = '22023';
    end if;
    insert into editorial.member_documents (slug, kind, area, title, body, sort_order, updated_at, updated_by)
    values (v_doc ->> 'slug', v_doc ->> 'kind', v_doc ->> 'area', pg_catalog.btrim(v_doc ->> 'title'),
            v_doc -> 'body', coalesce((v_doc ->> 'sort_order')::integer, 0), pg_catalog.now(), v_actor)
    on conflict (slug) do update
      set kind = excluded.kind, area = excluded.area, title = excluded.title, body = excluded.body,
          sort_order = excluded.sort_order, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
    v_n := v_n + 1;
  end loop;
  return v_n;
exception
  when check_violation then
    raise exception 'invalid_import: a slug, kind, area or title is not valid' using errcode = '22023';
  when invalid_text_representation then
    raise exception 'invalid_import: sort_order must be a whole number' using errcode = '22023';
end;
$$;

-- Removes one document (senior editor or admin).
create or replace function editorial.delete_member_document(p_slug text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform editorial.assert_editor();
  if not util.has_staff_role('senior_editor') then
    raise exception 'not_authorised: removing early-access content needs a senior editor or admin' using errcode = '42501';
  end if;
  delete from editorial.member_documents d where d.slug = p_slug;
  return found;
end;
$$;

-- Public wrappers (the API exposes only `public`).
create or replace function public.member_documents()
returns jsonb language sql stable security definer set search_path = ''
as $$ select editorial.member_documents(); $$;

create or replace function public.member_document(p_slug text)
returns jsonb language sql stable security definer set search_path = ''
as $$ select editorial.member_document(p_slug); $$;

create or replace function public.studio_member_documents()
returns jsonb language sql stable security definer set search_path = ''
as $$ select editorial.studio_member_documents(); $$;

create or replace function public.studio_import_member_documents(p_docs jsonb)
returns integer language sql volatile security definer set search_path = ''
as $$ select editorial.import_member_documents(p_docs); $$;

create or replace function public.studio_delete_member_document(p_slug text)
returns boolean language sql volatile security definer set search_path = ''
as $$ select editorial.delete_member_document(p_slug); $$;

revoke all on function editorial.strip_review_notes(jsonb) from public, anon, authenticated;
revoke all on function editorial.assert_signed_in() from public, anon, authenticated;
revoke all on function editorial.member_documents() from public, anon, authenticated;
revoke all on function editorial.member_document(text) from public, anon, authenticated;
revoke all on function editorial.studio_member_documents() from public, anon, authenticated;
revoke all on function editorial.import_member_documents(jsonb) from public, anon, authenticated;
revoke all on function editorial.delete_member_document(text) from public, anon, authenticated;
revoke all on function public.member_documents() from public, anon, authenticated;
revoke all on function public.member_document(text) from public, anon, authenticated;
revoke all on function public.studio_member_documents() from public, anon, authenticated;
revoke all on function public.studio_import_member_documents(jsonb) from public, anon, authenticated;
revoke all on function public.studio_delete_member_document(text) from public, anon, authenticated;

grant execute on function public.member_documents() to authenticated;
grant execute on function public.member_document(text) to authenticated;
grant execute on function public.studio_member_documents() to authenticated;
grant execute on function public.studio_import_member_documents(jsonb) to authenticated;
grant execute on function public.studio_delete_member_document(text) to authenticated;
