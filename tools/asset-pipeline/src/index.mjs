import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { licenceGate, policyGate, validateGate } from "./gates.mjs";
import { measure, readGlb } from "./glb.mjs";

export * from "./gates.mjs";
export * from "./glb.mjs";

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/**
 * Checks one asset folder: asset.json (manifest), model.glb and LICENSE.
 * Returns { slug, failures, report }.
 */
export function checkAsset(dir) {
  const slug = path.basename(dir);
  const failures = [];
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(path.join(dir, "asset.json"), "utf8"));
  } catch (e) {
    return { slug, failures: [`asset.json: ${e.message}`], report: null };
  }
  const licencePath = path.join(dir, "LICENSE");
  const licenceSha = existsSync(licencePath) ? sha256(readFileSync(licencePath)) : null;
  failures.push(...licenceGate(manifest, licenceSha), ...policyGate(manifest));
  let report = null;
  try {
    const glb = readGlb(readFileSync(path.join(dir, "model.glb")));
    const m = measure(glb.json);
    report = {
      triangles: m.triangles,
      drawCalls: m.drawCalls,
      textureBytes: m.textureBytes,
      fileBytes: glb.fileBytes,
    };
    failures.push(...validateGate(manifest, m, glb.fileBytes));
  } catch (e) {
    failures.push(`model.glb: ${e.message}`);
  }
  return { slug, failures, report };
}

/** Every sub-folder of `root` that holds an asset.json. */
export function checkAll(root) {
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .map((name) => path.join(root, name))
    .filter((p) => statSync(p).isDirectory() && existsSync(path.join(p, "asset.json")))
    .map(checkAsset);
}
