-- RobotID Stage 2, slice 1 — migration 0020-style hardening (database_design.md §9, §10, §16)
-- 1. Revoke EXECUTE on every function in the RobotID schemas from PUBLIC/anon/authenticated,
--    then grant back narrowly. Trigger functions need no EXECUTE grant to fire.
-- 2. Fail the migration if any RobotID table lacks RLS or if public holds a table.

revoke execute on all functions in schema account, content, editorial, staging, ops, util
  from public, anon, authenticated;

-- RLS helpers called inside policies evaluated as `authenticated`
grant execute on function util.has_staff_role(editorial.staff_role) to authenticated;
grant execute on function util.is_active_learner() to authenticated;
-- Called by the audit triggers under the writing role
grant execute on function util.actor_id() to authenticated, research_service, ops_job;

-- Learner-callable functions (also reachable through the public wrappers)
grant execute on function account.record_age_screen(date, text, text, text) to anon, authenticated;
grant execute on function account.submit_dp_complaint(text, text) to anon, authenticated;
grant execute on function account.delete_my_account(text) to authenticated;
grant execute on function account.cancel_pending_deletion() to authenticated;

-- Staff functions (role checks inside)
grant execute on function editorial.publish_entity(content.content_kind, uuid, text) to authenticated;
grant execute on function ops.remove_underage_account(uuid, text) to authenticated;

-- Scheduled maintenance (pg_cron as ops_job; the schedule itself is set up with pg_cron
-- in a later slice)
grant execute on function ops.purge_pending_deletions() to ops_job;

-- account.erase_account, account.revoke_sessions, account.complete_sign_up,
-- editorial.entity_version_hash, editorial.build_entity_snapshot, util.staff_role_of and
-- util.has_capability stay owner-only (called from definer functions).

do $$
declare
  v_missing text;
  v_public_tables text;
begin
  select pg_catalog.string_agg(n.nspname || '.' || c.relname, ', ')
    into v_missing
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('account', 'content', 'learning', 'editorial', 'staging', 'ops')
     and c.relkind in ('r', 'p')
     and not c.relrowsecurity;
  if v_missing is not null then
    raise exception 'RLS is not enabled on: %', v_missing;
  end if;

  select pg_catalog.string_agg(c.relname, ', ')
    into v_public_tables
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind in ('r', 'p');
  if v_public_tables is not null then
    raise exception 'public must hold no tables (found: %)', v_public_tables;
  end if;
end
$$;
