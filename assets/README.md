# 3D assets

Licensed and commissioned 3D models, one folder per asset. Nothing here ships until it passes the
gates in `tools/asset-pipeline` (ADR-008), which CI runs on every push:

```
assets/<slug>/
  asset.json   manifest (below)
  model.glb    optimised model, no external URIs
  LICENSE      the model's own licence file, byte for byte from the pinned source
```

## asset.json

```json
{
  "kind": "real",
  "entity": "unitree-g1",
  "configuration": "commercial",
  "fallback2d": "fallback.svg",
  "hotspotNodes": ["head", "arm_left"],
  "policyFlags": [],
  "licence": {
    "spdx": "BSD-3-Clause",
    "sourceRepo": "https://github.com/<owner>/<repo>",
    "pinnedVersion": "<commit sha or tag>",
    "licenceFileSha256": "<sha256 of LICENSE>",
    "changes": "Statement of changes made to the original"
  }
}
```

- `kind`: `real` (open licence) or `concept` (commissioned original). Concepts replace the
  `spdx`, `sourceRepo`, `pinnedVersion` and `licenceFileSha256` fields with `commissionContractRef`
  and `rightsAssignment`, and need `review.prohibitionsChecklist`, `review.resemblanceReview` and
  `review.upliftTest` set to `"pass"`.
- **Never** add a model for an entity flagged `sensitive_system_no_3d` (military and security
  systems), or from Sketchfab Editorial, Isaac Sim or UR "Graphical Documentation" meshes.
- `hotspotNodes` must be named nodes in the GLB: "no claim, no hotspot" still applies at publish.

Check locally: `pnpm --filter @platform/asset-pipeline run check`.

The budgets in `tools/asset-pipeline/src/gates.mjs` are placeholders until POC-03 measures
reference devices. Conversion (URDF/MJCF → GLB), Meshopt/KTX2 optimisation and upload to Storage
are later stages.
