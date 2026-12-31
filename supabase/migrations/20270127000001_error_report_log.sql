-- Keep readers' words and account IDs out of the permanent change log (docs/compliance/baseline.md,
-- gap 1; database_design.md §7.12: personal data that is erased on request is not audited here).
--
-- editorial.change_events is append-only. The generic trigger copied whole error reports into it:
-- the text, the page and the reporter's account ID, which it also logged as the actor. Unlinking a
-- report when its account was deleted was logged too, so the deletion wrote the ID again.
--
-- From here on the log keeps only what shows how staff handled a report. Rows written before this
-- migration are NOT changed: what happens to them is the owner's decision.

create or replace function editorial.record_error_report_change()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- Values that may be logged. Never add free text or anything that identifies the reporter.
  v_keep    constant text[] := array['target_kind', 'target_id', 'status', 'handled_by', 'handled_at'];
  v_old     jsonb;
  v_new     jsonb;
  v_changed text[];
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_old := pg_catalog.to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_new := pg_catalog.to_jsonb(new);
  end if;

  if tg_op = 'UPDATE' then
    -- The names of changed columns are logged, also for text whose value is not.
    select pg_catalog.array_agg(n.key order by n.key)
      into v_changed
      from pg_catalog.jsonb_each(v_new) n
     where n.value is distinct from (v_old -> n.key)
       and n.key not in ('reporter_user_id', 'created_by');
    if v_changed is null then
      return null;  -- only the link to an account changed: that is an erasure, not an edit
    end if;
  end if;

  select pg_catalog.jsonb_object_agg(e.key, e.value) into v_old
    from pg_catalog.jsonb_each(coalesce(v_old, '{}'::jsonb)) e where e.key = any (v_keep);
  select pg_catalog.jsonb_object_agg(e.key, e.value) into v_new
    from pg_catalog.jsonb_each(coalesce(v_new, '{}'::jsonb)) e where e.key = any (v_keep);

  insert into editorial.change_events (
    event_source, schema_name, table_name, row_id, operation, changed_columns,
    old_values_json, new_values_json, actor_id, actor_role, diff_summary)
  values (
    'db_trigger', 'editorial', 'error_reports', coalesce(new.id, old.id),
    case when tg_op = 'UPDATE' and 'status' = any (v_changed) then 'status_change'
         else pg_catalog.lower(tg_op) end,
    v_changed, v_old, v_new,
    -- Whoever sends a report is a reporter, not a staff member acting on it.
    case when tg_op = 'INSERT' then null else util.actor_id() end,
    case when tg_op = 'INSERT' then 'reporter' else coalesce(auth.role(), current_user::text) end,
    'error report (text and reporter omitted)');
  return null;
end;
$$;
revoke all on function editorial.record_error_report_change() from public, anon, authenticated;

drop trigger tg_error_reports__change_event on editorial.error_reports;
create trigger tg_error_reports__change_event
  after insert or update or delete on editorial.error_reports
  for each row execute function editorial.record_error_report_change();

comment on function util.record_change_event() is
  'Copies whole rows into the permanent change log. Only for tables without readers'' personal data; '
  'supabase/tests/046 lists them.';
