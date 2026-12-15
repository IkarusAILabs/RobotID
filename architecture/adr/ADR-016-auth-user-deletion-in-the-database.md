# ADR-016: Delete the Auth user from a database job, not an Edge Function

**Date:** 2026-12-15 · **Status:** Accepted
**Related:** [architecture_overview.md](../architecture_overview.md) §7.2, §7.3 · [database_design.md](../database_design.md) §10.1, §10.6 · ADR-004, ADR-010

## Context
- Deletion is promised within one month (#DL123, #DL165): the 14-day self-service window, erasure on request and underage removal all end in `account.erase_account()`. That removes every RobotID row but leaves the `auth.users` row, which holds the email address.
- The design named a `delete-auth-user` Edge Function that calls the Auth admin API with the `service_role` key, triggered by pg_cron over pg_net. Two problems surfaced when it came to building it:
  - pg_net and pgmq availability were never verified (I13). Scheduling an HTTP call also needs the project URL and a shared secret in Vault, so every new project would need a manual setup step before erasure worked.
  - The Auth admin API needs the `service_role` key in a runtime. That key bypasses RLS, and ADR-004 keeps it out of every runtime for good reason.
- The pgTAP job starts a real Supabase stack, so a database job can be covered by tests; an Edge Function invoked by pg_cron cannot.

## Decision
- Erasure enqueues the user id in `ops.auth_user_deletions`. `account.erase_account()` writes it, so all three erasure paths pass through the same queue.
- `ops.delete_auth_user(uuid)` deletes the `auth.users` row as the migration owner (`SECURITY DEFINER`) and clears the queue row. GoTrue's `identities`, `sessions`, `refresh_tokens` and `mfa_factors` cascade. On failure it records the SQLSTATE and leaves the row queued.
- `ops.purge_auth_users()` runs daily under pg_cron (03:47 UTC, after `ops.purge_pending_deletions` at 03:17) and retries each row up to five times. `ops.schedule_maintenance()` creates both schedules idempotently; the migration calls it once.
- The immediate paths — erasure on request and underage removal — delete the Auth row in the same transaction instead of waiting for the job.
- The migration fails if the deploy role cannot delete from `auth.users`, rather than deploying a purge that would keep every deleted reader's email address.
- The `delete-auth-user` Edge Function is not built.

## Consequences
- **Positive:** erasure completes with no extra secret, no manual per-project step and no `service_role` key in any runtime; the path is covered by pgTAP (`tests/020_deletion_jobs.sql`); the queue keeps no identifier once a row succeeds.
- **Negative:** the deletion bypasses GoTrue's admin API, so GoTrue writes no "user deleted" audit entry. If a future GoTrue version adds a non-cascading side effect on user deletion, this must be revisited.
- **Operational:** the migration enables pg_cron where the deploy role may, and schedules only when it is installed and preloaded; otherwise it logs a notice, and enabling pg_cron and running `select ops.schedule_maintenance();` is a one-line step (the function is idempotent).
- **Unchanged:** `auth.audit_log_entries` keeps past sign-in events, with the email in the payload, under either mechanism. Purging it is a separate retention decision, and the privacy notice must not claim otherwise.

## Alternatives considered
- **Edge Function called by pg_cron over pg_net:** the documented design. Rejected for now: unverified extension availability, a manual Vault setup per project, and the `service_role` key in a runtime, for a one-statement deletion.
- **Edge Function called by the web app after erasure:** cannot work for the self-service path, which completes in a cron job with no request context.
- **Never deleting the Auth row:** fails the erasure promise and keeps the email address for ever. Rejected.
- **Deleting from `auth.users` in the client-facing functions:** puts a privileged delete behind a request path and leaves no queue to retry. Rejected.
