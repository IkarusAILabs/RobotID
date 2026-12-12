# ADR-014: PWA scope via Serwist

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §12 · ADR-002, ADR-008

## Context
- An installable PWA is "Should" for the MVP; offline packs are "Could" (premium) (product_feature_matrix.md (internal)).
- Serwist (`@serwist/next`) is the adopted PWA library. Its getting-started guide is webpack-based with a separate Turbopack guide, and Turbopack is Next 16's default bundler. Compatibility is unvalidated ([Serwist](https://serwist.pages.dev/docs/next/getting-started), accessed 2026-12-10; technical_feasibility risk 8).
- Offline storage quotas for large GLBs were not researched (risk 11).
- Cached authenticated content could leak data across users (C38).

## Decision
- **In scope:**
  - manifest and installability;
  - precache of app shell, offline page, self-hosted decoders, fonts and label icons;
  - stale-while-revalidate runtime caching of **published public pages** only;
  - cache-first GLB/KTX2 caching (content-hashed, immutable) with an LRU size cap (proposed 150 MB; validate on iOS Safari).
- **Never cached by the SW:** `/profile`, `/studio`, `/auth`, `/api/*`, any request carrying `Authorization`, any response marked `private`/`no-store`.
- **Out of scope for MVP:** offline packs, background sync of attempts, push notifications.
- Stage 3 validates Serwist with Turbopack. **Fallback:** build the service worker with the webpack-based Serwist path while the app keeps Turbopack.

## Consequences
- **Positive:** fast repeat visits; 3D works offline once viewed; no authenticated-data caching risk.
- **Negative:** stale-content window for offline readers (pages show their "last verified" dates); SW update and versioning must be handled carefully on deploy.

## Alternatives considered
- **No service worker:** simpler, but loses installability and offline decoders; rejected.
- **Workbox directly / custom SW:** possible fallback if Serwist fails validation.
- **Offline packs in MVP:** storage quotas unknown; deferred.

## Links
Overview §12, §13 · technical_feasibility.md (internal) · product_feature_matrix.md (internal)
