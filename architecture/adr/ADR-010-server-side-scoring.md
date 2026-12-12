# ADR-010: Server-side scoring package executed by a least-privilege Edge Function

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §7.2 · ADR-004, ADR-009

## Context
- All scoring is server-side, deterministic and versioned. RLS denies client writes to `competency_evidence`, `user_progress`, `user_badges`, `rubric_scores` and `user_unlocks`. Practice is separate from held-out evidence. Nothing is earned for activity (competency_and_progression_framework.md (internal) rules 1–8; #DL31, #DL35).
- Five competencies are weighted 25/20/20/20/15 with non-compensatory per-dimension gates. The six D&N dimensions roll up into five, with Safety awareness requiring both Risk awareness and Human safety evidence (#DL80). R7 "balanced reasoning" caps apply (D&N spec §8.4).

## Decision
- `packages/scoring` is **pure TypeScript** with no I/O. It covers item scoring, rubric criterion evaluation against acceptable sets, R7/R6 caps, dimension roll-up, level attainment with spaced re-check, the private overall score, and badge/special-achievement criteria.
- It executes in the **`score-attempt` Edge Function**. That function verifies the user JWT, derives `user_id` from the token, loads keys and configuration, calls `case-engine` (path replay) and `scoring`, and writes all results in **one transaction** through `learning.apply_score_result()` and the progression functions, which only the `scoring_service` role may execute ([database_design.md](../database_design.md) §4, §10.3). Writes are idempotent via an idempotency key.
- The Next.js server action only validates and forwards. The web runtime holds no scoring credentials.
- Every evidence row stores `scoring_rule_version` and `item_version`. Re-scoring is an audited admin batch job.
- Golden-file and property-based tests run per rule version in CI.

## Consequences
- **Positive:** scores cannot be forged from the client; scoring is auditable and reproducible; the web runtime stays low-privilege.
- **Negative:** Deno must bundle workspace TypeScript packages [Verify in Stage 2]; an extra network hop per submission (target p95 < 1.5 s).

## Alternatives considered
- **Scoring in Postgres (PL/pgSQL):** strong locality, but duplicates logic that is easier to test in TypeScript; rejected.
- **Scoring in Next.js server actions with a privileged DB credential:** puts a powerful secret in the public app runtime; rejected.
- **Client-side scoring with server verification:** leaks answer keys; rejected.

## Links
Overview §7.2, §17 · competency_and_progression_framework.md (internal) · dreams_and_nightmares_extension_spec.md (internal) §8.3–8.5
