# ADR-007: React Three Fiber v9 on WebGL for the MVP; WebGPU deferred

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §11 · ADR-008

## Context
Facts from technical_feasibility.md (internal) (sources accessed 2026-12-10):
- three.js is at r187 (30 Oct, year inferred 2026).
- R3F's latest stable release is **v9.8.2** (15 Oct, year inferred). **v10.0.0-beta.1** (05 Dec) makes WebGPU the default and moves WebGL to `/legacy` ([R3F releases](https://github.com/pmndrs/react-three-fiber/releases)).
- R3F v9.8.0 is compatible with React 19.3, though "not all new APIs".
- WebGPU shipped in Safari 26 / iOS 26 and is listed for Chrome/Edge 144 and Firefox 141. However, a WebGPU regression was reported in r182, an iOS 26 canvas flicker fix is unconfirmed, and WKWebView may lack WebGPU.
- Users on iOS below 26 and on older Android devices need WebGL 2 regardless.

## Decision
- `packages/viewer3d` uses **R3F v9 + drei on WebGLRenderer** (WebGL 2) for the MVP, with versions pinned at Stage 2.
- Renderer creation is isolated behind one module, so a later WebGPU or R3F v10 migration touches one place.
- WebGPU may be evaluated behind a capability check after the Stage 3 proof of concept. It is not shipped in the MVP.
- Viewer rules: `frameloop="demand"`; `PerformanceMonitor` with 2D fallback; `AdaptiveDpr`; `<Detailed>` LOD; instancing for SWARM; no physics; illustrative motion only for demonstrated capabilities (real robots) or permitted animation types (concepts).

## Consequences
- **Positive:** broadest device coverage; mature ecosystem; avoids beta churn.
- **Negative:** a future migration to v10 (WebGPU default) is likely; R3F/React 19.3 partial API compatibility must be checked at setup.

## Alternatives considered
- **R3F v10 beta / WebGPU first:** newer, but beta status and iOS issues; rejected for MVP.
- **Plain three.js without React bindings:** more control, but loses composition with the React UI and drei helpers; rejected.
- **Babylon.js / model-viewer:** viable viewers, but diverge from the adopted stack; model-viewer lacks the hotspot/annotation-switch control the D&N spec needs.

## Links
Overview §11, §18 · technical_feasibility.md (internal) · revised_product_brief.md (internal) §12, §14 · dreams_and_nightmares_extension_spec.md (internal) §7.2–7.3
