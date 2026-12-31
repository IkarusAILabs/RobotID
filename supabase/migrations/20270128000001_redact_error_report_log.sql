-- Redact the error reports already in the permanent change log (docs/compliance/baseline.md, gap 1).
-- The owner chose redaction on 31 December 2026. It CANNOT BE UNDONE.
--
-- Removed from entries about editorial.error_reports: the text, page, editor's note, reporter and
-- every other value except those editorial.record_error_report_change() logs; and the actor of an
-- 'insert', who was the reporter. Kept: each entry, its date, the operation, the names of changed
-- columns, the status, the target and the staff member. The reports themselves are not touched,
-- and no other entry is.
--
-- A function, so that supabase/tests/046 can try it on old-style entries. Nobody is granted it.
-- Running it again changes nothing.

create or replace function editorial.redact_error_report_log()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_keep  constant text[] := array['target_kind', 'target_id', 'status', 'handled_by', 'handled_at'];
  v_count integer;
begin
  -- The log refuses changes. Lifted inside this transaction only; an error puts it back too.
  alter table editorial.change_events disable trigger tg_change_events__append_only;

  update editorial.change_events c
     set old_values_json = (select pg_catalog.jsonb_object_agg(e.key, e.value)
                              from pg_catalog.jsonb_each(coalesce(c.old_values_json, '{}'::jsonb)) e
                             where e.key = any (v_keep)),
         new_values_json = (select pg_catalog.jsonb_object_agg(e.key, e.value)
                              from pg_catalog.jsonb_each(coalesce(c.new_values_json, '{}'::jsonb)) e
                             where e.key = any (v_keep)),
         actor_id     = case when c.operation = 'insert' then null else c.actor_id end,
         actor_role   = case when c.operation = 'insert' then 'reporter' else c.actor_role end,
         diff_summary = 'error report (text and reporter omitted)'
   where c.schema_name = 'editorial' and c.table_name = 'error_reports'
     and ((coalesce(c.old_values_json, '{}'::jsonb) - v_keep) <> '{}'::jsonb
          or (coalesce(c.new_values_json, '{}'::jsonb) - v_keep) <> '{}'::jsonb
          or (c.operation = 'insert' and c.actor_id is not null));
  get diagnostics v_count = row_count;

  alter table editorial.change_events enable trigger tg_change_events__append_only;

  -- The log says that it was changed, and how much.
  if v_count > 0 then
    insert into editorial.change_events (
      event_source, schema_name, table_name, row_id, operation, actor_role, diff_summary)
    values ('db_trigger', 'editorial', 'change_events', pg_catalog.gen_random_uuid(), 'update', 'migration',
            'Redacted ' || v_count || ' entries about error reports: text, page, note and reporter removed');
  end if;
  return v_count;
end;
$$;
revoke all on function editorial.redact_error_report_log() from public, anon, authenticated, service_role;

do $$
begin
  raise notice 'error report entries redacted: %', editorial.redact_error_report_log();
end;
$$;
