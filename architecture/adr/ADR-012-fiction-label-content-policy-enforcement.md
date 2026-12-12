# ADR-012: Fiction-label and content-policy enforcement at database, render and build layers

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5) · content policy still subject to external content-policy review (EXT-12)
**Related:** [architecture_overview.md](../architecture_overview.md) §19 · ADR-004, ADR-008

## Context
- "SPECULATIVE CONCEPT — FICTIONAL" must appear on every view: header, 3D frame or watermark, captions, share cards and OG images (#DL76).
- AI-generated images carry "AI-generated illustration — speculative concept" and C2PA where feasible. Metadata can be stripped, so visible labels are required (#DL79; C50).
- Every concept element needs one of five tiers, and non-fictional elements need sources (#DL77).
- Real military and security systems are 2D-only via `sensitive_system_no_3d` (brief §13; IA).
- No threat or danger scores anywhere (brief §7, DoD).
- The D&N spec makes `fiction_label` a system constant that is not editable per concept (§3.1).

## Decision
Defence in depth across four layers:
1. **Database**
   - `fiction_label` is a constant returned by the database, not a stored editable field.
   - Constraints: tier NOT NULL; non-fictional ⇒ source/claim reference; HE ⇒ `extrapolated_from`; hotspot ⇒ element exists; AI-generated asset ⇒ visible label text and provenance log; animation type limited to the permitted set.
   - Triggers: refuse 3D linking for `sensitive_system_no_3d` entities.
   - `publish()` re-runs all blocking checks and enforces second approval for every concept.
2. **Views/RLS:** concept views always include the label. The catalogue search view excludes concepts. Flagged entities expose no 3D asset.
3. **Render layer**
   - `ConceptLayout` renders `FictionLabel` unconditionally, with no prop to suppress it.
   - The viewer draws a distinct frame and an **in-canvas watermark**.
   - The OG/share-card generator **burns labels into pixels**; print views repeat them.
   - The "View in 3D" control is not rendered for flagged entities.
   - The NIGHTMARE view switches annotations only and never swaps the model.
4. **Build/CI:** lint requires `ConceptLayout` for every concept route; visual regression tests for labels and OG images; schema lint forbids threat/danger-score columns; asset pipeline gates (ADR-008).

## Consequences
- **Positive:** a single bug or careless edit cannot remove a label or publish an unsourced element; screenshots and shares keep labels.
- **Negative:** more constraints for editors (clear Studio error messages needed); visual tests must be maintained.

## Alternatives considered
- **Editorial checklist only:** relies on memory and review under load (C56); rejected.
- **Label stored per concept:** allows accidental removal or variation; rejected per D&N spec §3.1.
- **Metadata-only (C2PA) labelling:** strippable; rejected as the sole measure.

## Links
dreams_and_nightmares_extension_spec.md (internal) §3–5, §7, §10 · information_architecture.md (internal) (labelling surfaces, 2D-only treatment) · revised_product_brief.md (internal) §9.1, §12–13, §15
