# ADR-005: Research Engine as a separate package with staging-only writes

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §7.4 · ADR-004, ADR-006

## Context
- The Research Engine is a separate ingestion module whose unit of work is a single sourced claim. It must never auto-publish. LLMs only propose claims with verbatim spans that are checked mechanically (brief §11.1; #DL37; research_engine_design.md (internal)).
- Crawls and LLM extraction exceed pg_cron's recommended limits (≤ 8 concurrent jobs, < 10 minutes each; [Supabase Cron](https://supabase.com/docs/guides/cron), accessed 2026-12-10).
- Edge Function CPU and wall-clock limits were not fetched in Stage 0 (technical_feasibility.md (internal)).

## Decision
- `packages/research-engine` implements stages 1–8: discover, snapshot, resolve, extract, validate, contradictions, changes and review packet. Stages 9–10 (human approval, publish) live in the Studio and the database editorial functions.
- It runs under the **`research_service` Postgres role**, which can write **only** to `staging.*` and read published identity data (`content.entities`, `content.entity_aliases`). It has **no** grant on `content.*` writes, `editorial.*`, `account.*` or `learning.*`.
- **pg_cron only enqueues.** Workers take small batches from a queue (pgmq if available, otherwise a table queue with `FOR UPDATE SKIP LOCKED`). Light work runs in Edge Functions. Crawls and LLM extraction run in an **external scheduled runner** [Decision A6].
- Editors move items forward with `editorial.accept_claim_proposal()` (and `editorial.decide_merge()` for merge candidates), MFA-guarded definer functions that copy `staging.claim_proposals` rows into `content.claims` with status `in_review` (names per [database_design.md](../database_design.md) §7.13, §10.4).
- Budgets per topic; `gap_records` on exhaustion; PROV activities record model, prompt version and snapshot ID.
- The LLM receives public source text only, as quoted data, with no tools. No learner data is ever sent.

## Consequences
- **Positive:** a compromised or misbehaving engine cannot publish or alter public content; reviewer load scales with real change (hash-based).
- **Negative:** duplicated table shapes across `staging` and `content` (mitigated by shared generated types); a second runtime to operate; promotion logic must be tested carefully.

## Alternatives considered
- **Engine writes directly to `content.*` with status `proposed`:** simpler, but relies on row-level status discipline instead of a hard schema boundary; rejected.
- **Engine inside `apps/web` (API routes):** couples crawling to the public app and its secrets; rejected.
- **All work in Edge Functions:** limits unknown; kept for light jobs only.

## Links
Overview §7.4, §9.1 · research_engine_design.md (internal) · implementation_impact_assessment.md (internal)
