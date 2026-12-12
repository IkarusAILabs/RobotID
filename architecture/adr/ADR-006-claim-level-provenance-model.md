# ADR-006: Claim-level provenance model (Wikidata-style statements + PROV-O)

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §7.3–7.4, §19 · [database_design.md](../database_design.md) · ADR-005

## Context
- Evidence-backed profiles are the hardest-to-copy differentiator (brief §4, D2).
- Every public claim needs a source, a verbatim span, an evidence class, a confidence band, a last-verified date and a human approval event (brief §11.2; DoD §15).
- Stage 0 found frequent conflicts (about 45 carried over, e.g. Spot payload 14 kg vs 20.43 kg), snippet-only facts and alias drift (research_engine_design.md (internal)).

## Decision
- The unit of content is a **claim**, with value, unit, raw text, qualifiers (point in time, variant, condition, ODD, context), rank (`preferred` / `normal` / `deprecated`), `valid_from`/`valid_to`, evidence class (IV/MD/RD/PR/UC), confidence and band, inference flag with rationale, maturity label, `last_verified_at` and status. This follows Wikidata ranking practice ([Wikidata Help:Ranking](https://www.wikidata.org/wiki/Help:Ranking), accessed 2026-12-10).
- **Provenance** uses PROV-O concepts: `agents`, `activities`, and `claim_references` (derived-from with quote span and `quote_verified`) linking to immutable `source_snapshots` ([W3C PROV-O](https://www.w3.org/TR/prov-o/), accessed 2026-12-10).
- **Profiles are never edited in place.** Publishing writes an immutable `profile_versions` row listing exact claim IDs and ranks, plus a `publication_events` row; rollback is a new event.
- Conflicts are first-class (`conflict_sets`) and render side by side. Missing required fields render "not publicly documented".
- Evidence class is assigned by rule from the source tier, never by the LLM; corroboration never upgrades the class.
- Table names follow the IIA (#DL17): `claims`, `claim_references`, `sources`, `source_snapshots`, `conflict_sets`, `change_events`, `profile_versions`, `publication_events`, `agents`, `activities`, `discovery_leads`, `gap_records`.

## Consequences
- **Positive:** "what this page said on date X" is answerable; corrections and rollbacks are auditable; the moat is enforced in data.
- **Negative:** more complex queries for profile rendering (mitigated by published views and caching); editorial effort per claim; confidence formula is a proposal to calibrate.

## Alternatives considered
- **Flat spec fields per robot** (as competitor catalogues do): cheap, but loses provenance; rejected.
- **Document-per-profile with inline citations:** smooths over conflicts and makes claim-level re-verification hard; rejected.
- **RDF triple store:** expressive, but adds infrastructure and loses RLS; rejected.

## Links
research_engine_design.md (internal) · implementation_impact_assessment.md (internal) · revised_product_brief.md (internal) §7, §11
