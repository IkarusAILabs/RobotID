import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { TextEncoder } from "node:util";
import { describe, expect, it } from "vitest";
import {
  checkAll,
  checkAsset,
  licenceGate,
  measure,
  policyGate,
  readGlb,
  validateGate,
} from "../src/index.mjs";

function glb(json, binLength = 0) {
  const pad = (n) => (4 - (n % 4)) % 4;
  let text = JSON.stringify(json);
  text += " ".repeat(pad(text.length));
  const jsonBytes = new TextEncoder().encode(text);
  const bin = binLength ? new Uint8Array(binLength + pad(binLength)) : null;
  const total = 12 + 8 + jsonBytes.length + (bin ? 8 + bin.length : 0);
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true);
  v.setUint32(4, 2, true);
  v.setUint32(8, total, true);
  v.setUint32(12, jsonBytes.length, true);
  v.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  if (bin) {
    const o = 20 + jsonBytes.length;
    v.setUint32(o, bin.length, true);
    v.setUint32(o + 4, 0x004e4942, true);
  }
  return out;
}

const MODEL = {
  asset: { version: "2.0" },
  nodes: [{ name: "head" }, { name: "arm_left" }],
  meshes: [
    { primitives: [{ attributes: { POSITION: 0 }, indices: 1 }, { attributes: { POSITION: 0 } }] },
  ],
  accessors: [{ count: 9 }, { count: 300 }],
};

const LICENCE_TEXT = "MIT License\n";
const sha = (s) => createHash("sha256").update(s).digest("hex");
const MANIFEST = {
  kind: "real",
  configuration: "commercial",
  fallback2d: "fallback.svg",
  hotspotNodes: ["head"],
  licence: {
    spdx: "MIT",
    sourceRepo: "https://github.com/example/robot-description",
    pinnedVersion: "abc1234",
    licenceFileSha256: sha(LICENCE_TEXT),
    changes: "Converted URDF to GLB; meshes decimated.",
  },
};

describe("readGlb and measure", () => {
  it("reads the JSON chunk and counts triangles and draw calls", () => {
    const { json, fileBytes } = readGlb(glb(MODEL, 16));
    const m = measure(json);
    expect(m.triangles).toBe(100 + 3);
    expect(m.drawCalls).toBe(2);
    expect(m.nodeNames.has("head")).toBe(true);
    expect(fileBytes).toBeGreaterThan(20);
  });
  it("rejects files that are not GLB", () => {
    expect(() => readGlb(new Uint8Array(32))).toThrow("not a GLB");
  });
  it("lists external URIs", () => {
    const m = measure({ buffers: [{ uri: "https://cdn.example/model.bin" }] });
    expect(m.externalUris).toEqual(["https://cdn.example/model.bin"]);
  });
});

describe("gates", () => {
  it("passes a complete open-licence record", () => {
    expect(licenceGate(MANIFEST, sha(LICENCE_TEXT))).toEqual([]);
    expect(policyGate(MANIFEST)).toEqual([]);
  });
  it("fails a licence off the allow-list, a never-use source and a changed LICENSE", () => {
    const bad = {
      ...MANIFEST,
      licence: { ...MANIFEST.licence, spdx: "CC-BY-NC-4.0", sourceRepo: "https://sketchfab.com/x" },
    };
    const f = licenceGate(bad, sha("other"));
    expect(f.join("\n")).toMatch(/allow-list/);
    expect(f.join("\n")).toMatch(/never-use/);
    expect(f.join("\n")).toMatch(/does not match/);
  });
  it("refuses any 3D asset for a sensitive_system_no_3d entity", () => {
    expect(policyGate({ ...MANIFEST, policyFlags: ["sensitive_system_no_3d"] }).join()).toMatch(
      /sensitive_system_no_3d/,
    );
  });
  it("needs the concept reviews for commissioned models", () => {
    const concept = {
      kind: "concept",
      fallback2d: "f.svg",
      licence: { commissionContractRef: "C-1", rightsAssignment: "full", changes: "none" },
    };
    expect(licenceGate(concept, null)).toEqual([]);
    expect(policyGate(concept)).toHaveLength(3);
  });
  it("enforces hotspot nodes and budgets", () => {
    const m = measure(MODEL);
    expect(validateGate(MANIFEST, m, 1000)).toEqual([]);
    const f = validateGate({ ...MANIFEST, hotspotNodes: ["gripper"] }, m, 1000, {
      triangles: 10,
      drawCalls: 1,
      textureBytes: 0,
      fileBytes: 10,
    });
    expect(f).toHaveLength(4);
  });
});

describe("checkAll", () => {
  it("checks every asset folder and reports failures", () => {
    const root = mkdtempSync(path.join(tmpdir(), "assets-"));
    const good = path.join(root, "good");
    mkdirSync(good);
    writeFileSync(path.join(good, "asset.json"), JSON.stringify(MANIFEST));
    writeFileSync(path.join(good, "LICENSE"), LICENCE_TEXT);
    writeFileSync(path.join(good, "model.glb"), glb(MODEL));
    const bad = path.join(root, "bad");
    mkdirSync(bad);
    writeFileSync(
      path.join(bad, "asset.json"),
      JSON.stringify({ ...MANIFEST, policyFlags: ["sensitive_system_no_3d"] }),
    );
    const results = Object.fromEntries(checkAll(root).map((r) => [r.slug, r]));
    expect(results.good.failures).toEqual([]);
    expect(results.good.report.triangles).toBe(103);
    expect(results.bad.failures.join("\n")).toMatch(/LICENSE file is missing/);
    expect(results.bad.failures.join("\n")).toMatch(/model.glb/);
    expect(checkAsset(path.join(root, "missing")).failures[0]).toMatch(/asset.json/);
  });
  it("passes when there are no assets", () => {
    expect(checkAll(path.join(tmpdir(), "does-not-exist-assets"))).toEqual([]);
  });
});
