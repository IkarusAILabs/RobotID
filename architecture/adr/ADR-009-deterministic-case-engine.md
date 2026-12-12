# ADR-009: One deterministic case engine with typed stages

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §5, §7.2, §17 · ADR-010

## Context
- Case studies are deterministic, branching, civil decision exercises with 3–6 decision points. They reveal trade-offs without "wrong answer" penalties, and include a step log and a debrief (brief §10.1; #DL29).
- The seven-stage D&N challenge (discover, foundations, dream, nightmare, safeguards, governance, assessment) is a **template of the same engine**, not a second engine (#DL81).
- Structured items are scored on the server; free text is formative (CPF).
- Inputs disagreed on the template value and on stage counts. Stage 1 reconciliation: the value is `dn_seven_stage` everywhere (the IIA was patched), and brief §10.1 governs stage counts (the IA's "2–5 stages" is superseded).

## Decision
- `packages/case-engine` is a **pure, I/O-free state machine**: `next(definition, state, input, seed) → state`. It has no clock and no randomness unless a seed is injected.
- Each case is a versioned definition split into:
  - a **public render part** (stages, options, consequences, debrief links), which is cacheable; and
  - a **server-only scoring part** (acceptable sets per rubric criterion, held-out item references), never sent to the browser.
- `case_study_stages.stage_type` covers standard types (`briefing`, `decision`, `debrief` [Proposal]) and the seven D&N types. `case_studies.template` (`standard` · `dn_seven_stage`) selects the template ([database_design.md](../database_design.md) §5).
- **Definition validator** (run at submit-for-review and in CI fixtures): graph terminates; every option has a consequence; an "escalate / gather more information" option exists where the template requires it; every decision stage maps to rubric criteria; decision-point count is 3–6 (`standard`: 3–6 decision points; `dn_seven_stage`: exactly 7 typed stages, of which stages 3–6 are the 4 decision points) [Stage 1 reconciliation — proposed].
- The browser may run the engine for navigation. The server **replays the path** from submitted inputs and rejects impossible transitions before scoring.
- Step log, pause and step controls, and no default timers are engine features, not UI options.

## Consequences
- **Positive:** reproducible attempts; tamper-resistant scoring; one engine for all case types, including Project Dragonfly.
- **Negative:** authoring needs a builder with validation feedback (Studio case builder); versioning case definitions requires migration of in-flight attempts (attempts pin a definition version).

## Alternatives considered
- **Separate D&N challenge engine:** contradicts #DL81; rejected.
- **Free-form branching in CMS markup:** hard to validate and score; rejected.
- **LLM-scored free text:** not in MVP (CPF rule 6; #DL10); rejected.

## Links
revised_product_brief.md (internal) §10.1, §9.1 · dreams_and_nightmares_extension_spec.md (internal) §8 · project_dragonfly_case_study_design.md (internal) · competency_and_progression_framework.md (internal)
