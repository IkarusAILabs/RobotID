# ADR-013: Capability graph in Postgres adjacency tables with precomputed layouts

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5) · graph renderer chosen after the Stage 3 phone benchmark (#DL109)
**Related:** [architecture_overview.md](../architecture_overview.md) §5 (`connections`) · ADR-003, ADR-006

## Context
- Connections shows robot ↔ capability ↔ AI model ↔ organisation, with each edge backed by claims (brief §6).
- A graph of hundreds to a few thousand nodes fits adjacency tables with recursive CTEs, works with RLS and needs no extension. Apache AGE availability on Supabase is unconfirmed (technical_feasibility.md (internal)).
- On mobile, a 2D view with precomputed layouts is recommended; every graph needs a list/tree fallback.
- Front-end options (MIT): sigma.js v4.0.6 (WebGL), Cytoscape.js 3.35.1 (canvas), react-force-graph (2D/3D) (technical_feasibility.md (internal), sources accessed 2026-12-10).
- IIA names: `capability_nodes`, `capability_edges`, `robot_capabilities`; relations in `entity_relations`.

## Decision
- Store the graph in **`capability_nodes`, `capability_edges` and `robot_capabilities`** (claim-linked, with `capability_status`), plus `entity_relations` for entity-to-entity edges. Use recursive CTEs for prerequisite chains.
- A **layout job** (on publish of graph-affecting content, and nightly) computes force-directed x/y positions server-side (e.g. Cytoscape.js headless or graphology in Node) and stores a versioned layout snapshot. The browser **never runs physics** on phones.
- The front end renders 2D only in the MVP. The renderer is chosen after the Stage 3 phone benchmark (sigma.js vs react-force-graph-2d; decision A17). A **list/tree view** is always available and is the default for screen-reader users.
- Only published edges appear (published views).

## Consequences
- **Positive:** no extra infrastructure; RLS applies; predictable mobile performance.
- **Negative:** layouts are stale until the next job run (acceptable); complex graph analytics are out of scope.

## Alternatives considered
- **Apache AGE / openCypher:** unconfirmed on Supabase, operational risk; rejected.
- **Dedicated graph DB (e.g. Neo4j):** extra service and sync; rejected.
- **Client-side force layout:** poor on phones; rejected.
- **3D graph view:** desktop-only option for later.

## Links
technical_feasibility.md (internal) · implementation_impact_assessment.md (internal) · information_architecture.md (internal) (accessibility rule 6)
