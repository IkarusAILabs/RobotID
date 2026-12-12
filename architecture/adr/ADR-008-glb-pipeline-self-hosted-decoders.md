# ADR-008: GLB asset pipeline with licence and policy gates; Meshopt + KTX2; self-hosted decoders

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5) · CDN in front of Storage subject to Stage 3 egress modelling (#DL107)
**Related:** [architecture_overview.md](../architecture_overview.md) §7.5, §11, §20 · ADR-007, ADR-012

## Context
- Civilian 3D needs a complete licence record before shipping. Each model's own LICENSE governs. Isaac Sim assets, Sketchfab Editorial assets and UR "Graphical Documentation" meshes are never used (brief §12; #DL40).
- About 10 robots have permissively licensed models (e.g. Unitree G1, Spot, Franka FR3) (technical_feasibility.md (internal)).
- Fictional concept models are commissioned originals with a provenance log, prohibitions checks and resemblance review (#DL78, #DL85; dreams_and_nightmares_extension_spec.md (internal) §7.4).
- Tools: `urdf-loader` (Apache-2.0); glTF Transform **v4.5.0** (`weld`, `dedup`, `simplify`, `meshopt`/`draco`, `etc1s`/`uastc` KTX2) ([glTF Transform](https://gltf-transform.dev/cli), accessed 2026-12-10).
- By default, Draco decoders load from Google's CDN. Self-hosting is recommended for offline use and privacy ([drei useGLTF](https://drei.docs.pmnd.rs/loaders/gltf-use-gltf)).
- The URDF/MJCF → GLB conversion is unproven end-to-end. MJCF needs a MuJoCo-aware parser or a Blender path.

## Decision
- A build-time pipeline in `tools/asset-pipeline`, run in CI. Stages in order:
  1. **Licence register gate:** `asset_licences` complete; SPDX on the allow-list; per-model LICENSE hash matches the pinned commit; NOTICE and statement of changes generated; deny-list check.
  2. **Content-policy gate:** entity not `sensitive_system_no_3d`; commercial configuration only; for concepts, the prohibitions checklist, likeness/resemblance review and uplift test recorded.
  3. **Convert:** joint hierarchy preserved as named nodes.
  4. **Optimise:** **Meshopt geometry + KTX2 textures (ETC1S colour, UASTC normals)** by default; Draco only where geometry dominates; LOD0–LOD2.
  5. **Validate:** glTF validation; named nodes for hotspots and animations; triangle, draw-call and texture-memory report against the Stage 3 budgets.
  6. **Upload:** content-hashed immutable files; `assets_3d` draft row; Studio review and publish.
- **Decoders (Draco, Meshopt, Basis/KTX2) are self-hosted** under `/decoders/` and precached by the service worker. CSP allows `'wasm-unsafe-eval'` and `worker-src 'self' blob:`.
- A database trigger is the backstop: no 3D asset can be linked to a `sensitive_system_no_3d` entity, and no asset publishes with an incomplete licence record.
- GLBs are served with `Cache-Control: immutable`, loaded on user intent, behind a CDN if Stage 3 egress modelling supports it (decision A12).

## Consequences
- **Positive:** licence and policy breaches fail the build rather than reaching users; small files and lower GPU memory; no third-party runtime requests.
- **Negative:** a Blender dependency in CI may be needed for MJCF; decal stripping and resemblance review remain manual steps; compression settings need tuning per model in Stage 3.

## Alternatives considered
- **Runtime URDF loading in the browser:** larger downloads, no optimisation, licence files harder to attach; rejected.
- **Draco-only:** good geometry compression but no texture savings; rejected as default.
- **Google-hosted decoders:** third-party requests, breaks offline; rejected.

## Links
Overview §7.5, §9.2, §11, §20 · technical_feasibility.md (internal) · revised_product_brief.md (internal) §12 · implementation_impact_assessment.md (internal) (`assets_3d`, `asset_licences`, `concept_assets`)
