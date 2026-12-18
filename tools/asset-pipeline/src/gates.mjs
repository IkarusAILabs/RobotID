// ADR-008 gates that need no conversion tooling: the licence register gate (stage 1), the
// content-policy gate (stage 2, the parts recordable in a manifest) and the validate/budget
// gate (stage 5). Each returns a list of failures; an empty list passes.

/** SPDX identifiers accepted for 3D model licences. Changing this list needs a licence review. */
export const MODEL_LICENCE_ALLOW = new Set([
  "CC0-1.0",
  "CC-BY-4.0",
  "MIT",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
]);

/** Never-use sources (brief §12, #DL40); mirrors ck_asset_licences__never_use_sources. */
export const NEVER_USE = [/sketchfab/i, /isaac[ _-]?sim/i, /universal[ _-]?robots.*graphical/i];

/**
 * Placeholder budgets until POC-03 measures reference devices (PERF-02). They are generous on
 * purpose: they catch an unoptimised export, not a tuned model.
 */
export const BUDGETS = {
  triangles: 150_000,
  drawCalls: 64,
  textureBytes: 16 * 1024 * 1024,
  fileBytes: 8 * 1024 * 1024,
};

/**
 * @param {object} manifest asset.json
 * @param {string | null} licenceSha256 sha256 of the LICENSE file shipped with the asset
 */
export function licenceGate(manifest, licenceSha256) {
  const f = [];
  const l = manifest.licence ?? {};
  if (manifest.kind === "concept") {
    if (!l.commissionContractRef) f.push("concept model needs licence.commissionContractRef");
    if (!l.rightsAssignment) f.push("concept model needs licence.rightsAssignment");
  } else {
    if (!l.spdx) f.push("licence.spdx is missing");
    else if (!MODEL_LICENCE_ALLOW.has(l.spdx))
      f.push(`licence.spdx ${l.spdx} is not on the model licence allow-list`);
    if (!l.sourceRepo) f.push("licence.sourceRepo is missing");
    if (!l.pinnedVersion) f.push("licence.pinnedVersion (commit or tag) is missing");
    if (!l.licenceFileSha256) f.push("licence.licenceFileSha256 is missing");
    else if (licenceSha256 === null) f.push("LICENSE file is missing next to the asset");
    else if (licenceSha256 !== l.licenceFileSha256)
      f.push("LICENSE file does not match licence.licenceFileSha256");
  }
  if (l.sourceRepo && NEVER_USE.some((re) => re.test(l.sourceRepo)))
    f.push(`licence.sourceRepo ${l.sourceRepo} is on the never-use list`);
  if (!l.changes) f.push("licence.changes (statement of changes) is missing");
  return f;
}

export function policyGate(manifest) {
  const f = [];
  const flags = manifest.policyFlags ?? [];
  if (flags.includes("sensitive_system_no_3d"))
    f.push("entity is sensitive_system_no_3d: no 3D asset may exist for it (ADR-012)");
  if (manifest.kind === "concept") {
    for (const k of ["prohibitionsChecklist", "resemblanceReview", "upliftTest"]) {
      if (manifest.review?.[k] !== "pass") f.push(`concept model needs review.${k} = "pass"`);
    }
  } else if (manifest.configuration !== "commercial") {
    f.push('configuration must be "commercial" for real robots');
  }
  if (!manifest.fallback2d) f.push("fallback2d (path to the 2D fallback) is missing");
  return f;
}

/** @param {ReturnType<import("./glb.mjs").measure>} m */
export function validateGate(manifest, m, fileBytes, budgets = BUDGETS) {
  const f = [];
  if (m.externalUris.length) f.push(`external URIs are not allowed (${m.externalUris.join(", ")})`);
  for (const part of manifest.hotspotNodes ?? []) {
    if (!m.nodeNames.has(part)) f.push(`hotspot node "${part}" is not a named node in the model`);
  }
  if (m.triangles > budgets.triangles)
    f.push(`triangles ${m.triangles} exceed the budget of ${budgets.triangles}`);
  if (m.drawCalls > budgets.drawCalls)
    f.push(`draw calls ${m.drawCalls} exceed the budget of ${budgets.drawCalls}`);
  if (m.textureBytes > budgets.textureBytes)
    f.push(`embedded textures ${m.textureBytes} B exceed the budget of ${budgets.textureBytes} B`);
  if (fileBytes > budgets.fileBytes)
    f.push(`file size ${fileBytes} B exceeds the budget of ${budgets.fileBytes} B`);
  return f;
}
