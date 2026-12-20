import { describe, expect, it } from "vitest";
import { GLB_REASON_TEXT, imageKind, inspectGlb, MAX_MODEL_BYTES } from "./glb";

function pad4(bytes: Uint8Array, fill: number): Uint8Array {
  const n = Math.ceil(bytes.length / 4) * 4;
  const out = new Uint8Array(n).fill(fill);
  out.set(bytes);
  return out;
}

/** A minimal GLB: header, JSON chunk and an optional binary chunk. */
function glb(json: unknown, bin?: Uint8Array, version = 2): Uint8Array {
  const j = pad4(new TextEncoder().encode(JSON.stringify(json)), 0x20);
  const b = bin ? pad4(bin, 0) : null;
  const total = 12 + 8 + j.length + (b ? 8 + b.length : 0);
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true);
  v.setUint32(4, version, true);
  v.setUint32(8, total, true);
  v.setUint32(12, j.length, true);
  v.setUint32(16, 0x4e4f534a, true);
  out.set(j, 20);
  if (b) {
    const o = 20 + j.length;
    v.setUint32(o, b.length, true);
    v.setUint32(o + 4, 0x004e4942, true);
    out.set(b, o + 8);
  }
  return out;
}

const base = {
  asset: { version: "2.0" },
  buffers: [{ byteLength: 8 }],
  accessors: [{ count: 300 }, { count: 30 }, { count: 12 }],
  meshes: [
    { primitives: [{ attributes: { POSITION: 0 } }, { attributes: { POSITION: 0 }, indices: 1 }] },
    { primitives: [{ attributes: { POSITION: 2 }, mode: 5 }] },
  ],
  nodes: [{ name: "trunk", mesh: 0 }, { name: "leg", mesh: 1 }, { name: "leg", mesh: 1 }, { name: " " }, { children: [] }],
};

describe("inspectGlb", () => {
  it("measures triangles, draw calls and named parts across every mesh instance", () => {
    const r = inspectGlb(glb(base, new Uint8Array(8)));
    expect(r).toEqual({
      ok: true,
      stats: { triangles: 100 + 10 + 10 + 10, drawCalls: 4, namedNodes: ["trunk", "leg", "leg"], bytes: expect.any(Number) },
    });
  });

  it("refuses files that are not glTF 2.0 binaries", () => {
    expect(inspectGlb(new TextEncoder().encode("not a model at all, just text"))).toEqual({ ok: false, reason: "not_glb" });
    expect(inspectGlb(glb(base, undefined, 1))).toEqual({ ok: false, reason: "not_gltf2" });
    expect(inspectGlb(glb({ ...base, asset: { version: "1.0" } }))).toEqual({ ok: false, reason: "not_gltf2" });
    expect(inspectGlb(glb(base).subarray(0, 40))).toEqual({ ok: false, reason: "truncated" });
  });

  it("refuses files that would make the viewer fetch or decode anything else", () => {
    expect(inspectGlb(glb({ ...base, buffers: [{ uri: "https://example.test/b.bin", byteLength: 8 }] }))).toEqual({
      ok: false,
      reason: "external_resources",
    });
    expect(inspectGlb(glb({ ...base, images: [{ uri: "data:image/png;base64,AAAA" }] }))).toEqual({
      ok: false,
      reason: "external_resources",
    });
    expect(inspectGlb(glb({ ...base, extensionsRequired: ["KHR_draco_mesh_compression"] }))).toEqual({
      ok: false,
      reason: "extensions_required",
    });
  });

  it("refuses broken references and empty models", () => {
    expect(inspectGlb(glb({ ...base, nodes: [{ mesh: 9 }] }))).toEqual({ ok: false, reason: "broken_reference" });
    expect(inspectGlb(glb({ ...base, nodes: [{ name: "empty" }] }))).toEqual({ ok: false, reason: "empty" });
  });

  it("refuses files over the upload limit without reading them", () => {
    expect(inspectGlb(new Uint8Array(MAX_MODEL_BYTES + 1))).toEqual({ ok: false, reason: "too_large" });
  });

  it("has a message for every reason", () => {
    for (const reason of ["too_large", "not_glb", "not_gltf2", "truncated", "unexpected_chunk", "extensions_required", "external_resources", "broken_reference", "empty"]) {
      expect(GLB_REASON_TEXT[reason]).toMatch(/\.$/);
    }
  });
});

describe("imageKind", () => {
  it("reads the type from the first bytes, not the name", () => {
    expect(imageKind(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("png");
    expect(imageKind(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(imageKind(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
    expect(imageKind(new TextEncoder().encode("<svg xmlns=...>"))).toBeNull();
  });
});
