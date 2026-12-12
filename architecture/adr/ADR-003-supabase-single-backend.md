# ADR-003: Supabase as the single backend (Pro tier)

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5) · Supabase/hosting region to be confirmed in the DPIA (counsel, #DL93)
**Related:** [architecture_overview.md](../architecture_overview.md) §3, §6, §20 · ADR-004, ADR-005, ADR-010

## Context
- The adopted stack names Supabase for Postgres, Auth, Storage, RLS, Edge Functions and Cron (brief §14; #DL44).
- The data model is relational and claim-centric (about 60 tables per the IIA).
- Pricing fetched on 2026-12-10 ([Supabase pricing](https://supabase.com/pricing)): Free pauses projects after one week of inactivity. Pro costs from USD 25/month and includes 8 GB disk, 100 GB storage, 100k MAU, **250 GB egress then USD 0.09/GB**, and 2M Edge Function invocations. Branching costs USD 0.01344 per branch-hour.
- Cron recommends at most 8 concurrent jobs, each under 10 minutes ([Supabase Cron](https://supabase.com/docs/guides/cron)).
- Extension availability (pg_trgm, pgmq, pg_net, AGE) is unconfirmed (technical_feasibility.md (internal)).

## Decision
- **Supabase Pro** in production, in a UK/EU region (to be confirmed with the DPIA). A separate staging project. Branching for previews.
- Postgres is the system of record. **RLS is the primary authorisation layer** (ADR-004).
- Edge Functions handle scoring, export/delete and revalidation dispatch. pg_cron is **enqueue-only** for long work.
- Storage holds public content-hashed media and private snapshots and exports.
- Run `select * from pg_available_extensions` at Stage 2. Each extension-dependent design has a fallback: table queue instead of pgmq; deterministic matching only if pg_trgm is absent; webhooks from the app if pg_net is absent.

## Consequences
- **Positive:** one vendor, one security model (RLS), low operations load, GitHub-integrated previews.
- **Negative:** vendor lock-in (mitigated because it is standard Postgres plus SQL migrations); egress cost sensitivity for GLBs (overview §20); Edge Function limits unverified, so heavy research jobs run elsewhere (ADR-005).

## Alternatives considered
- **Self-managed Postgres + custom auth service:** more control, much more operations work; rejected for MVP.
- **Firebase / document store:** poor fit for relational provenance and RLS-style policies; rejected.
- **Headless CMS + separate DB:** splits the editorial workflow from the claim model and weakens the "human gate in the database" guarantee; rejected.

## Links
Overview §6, §15, §20 · technical_feasibility.md (internal) · revised_product_brief.md (internal) §14
