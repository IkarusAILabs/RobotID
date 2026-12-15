# ADR-004: RLS-first authorisation, schema separation and least-privilege roles

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §6, §8 · [database_design.md](../database_design.md) · ADR-005, ADR-010, ADR-011

## Context
- Public rendering must read only published, preferred claims through RLS-protected views (research_engine_design.md (internal)).
- Learner-score tables are writable only by server-side functions (IIA; CPF rule 1).
- Staff roles are fixed by the conventions: `anon`, `learner`, `editor`, `senior_editor`, `admin`, `research_service`. The IA additionally lists researcher, reviewer, policy reviewer and learning designer.
- Sensitive content needs a distinct second approver (#DL27).
- A Supabase `service_role` key bypasses RLS entirely, so holding it in an app runtime would defeat the model.

## Decision
1. **Schema separation** (names per [database_design.md](../database_design.md) §3, authoritative; Stage 1 reconciliation): `public` (no tables; published views owned by `pub_view_owner`, owner-only `my_*` views, RPC wrappers — the only schema `anon` can use), `account`, `content`, `learning`, `editorial`, `staging`, `ops`, plus helper schema `util`. `authenticated` reaches the non-public schemas only behind RLS. There is no separate `audit` schema: the audit trail lives in `editorial.change_events`, `editorial.reviews`, `editorial.publication_events`, `account.data_subject_requests`, `ops.underage_account_removals` and `ops.job_runs`.
2. **RLS enabled and forced on every table, deny by default.** Public read policies admit only published rows.
3. **Least-privilege per-runtime Postgres roles** for server components (database_design.md §4 names): `scoring_service` (score-attempt Edge Function), `research_service` (Research Engine), `pub_view_owner` (published views), `ops_job` (cron); migrations run as the Postgres owner in CI only. Account export/deletion use `account` definer functions under the user's JWT (no separate login role). The Supabase `service_role` key is not deployed to any runtime (ADR-016 removed the last planned exception, `delete-auth-user`).
4. **Staff authorisation** [Stage 1 reconciliation — proposed]: `editorial.staff_roles` with three roles (`editor`, `senior_editor`, `admin`) plus capability flags `creation_approval` (named editorial lead; `is_editorial_lead` in UI docs), `policy_review`, `asset_review`, `learning_design`, `artefact_review`. Every editorial function re-reads it. JWT claims (via the Auth custom access-token hook [Verify]) are for UI convenience only. Studio requires MFA (`aal2`).
5. **Approval integrity in the database**: the second approver must hold `senior_editor` and differ from the author, the first approver and the policy reviewer (the last added by #DL101, approved 2026-12-10); there is no override. The `admin` role alone confers no approval rights, and admins are bound by the same rule.
6. **pgTAP policy tests** (role × table × operation) are a merge gate.

## Consequences
- **Positive:** authorisation is enforced where the data lives, independent of UI bugs; the trust boundaries are testable.
- **Negative:** more SQL to maintain; definer functions need careful `search_path` pinning; pooled connections from Edge Functions with custom login roles must be verified in Stage 2.

## Alternatives considered
- **Application-layer authorisation with the service-role key:** simpler to write, but one bug exposes everything; rejected.
- **Exposing only a dedicated `api` schema (earlier draft of this ADR):** replaced by database_design.md's model (table-free `public` for `anon`; other schemas behind RLS for `authenticated`), which is equivalent for `anon` and simpler with Supabase defaults. See database_design.md D3.
- **JWT-claim-only role checks:** stale until token refresh; rejected for writes.

## Links
Overview §6, §8, §16 · [_conventions.md](../_conventions.md) (roles) · information_architecture.md (internal) (Studio roles) · competency_and_progression_framework.md (internal)
