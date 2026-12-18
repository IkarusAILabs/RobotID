// Minimal, dependency-free GLB reader for the ADR-008 validate stage. It reads the container
// header and the JSON chunk and derives the figures the budget gate needs. It does not decode
// geometry; full glTF validation (Khronos validator) joins the pipeline with the convert stage.

import { TextDecoder } from "node:util";

const MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const MODE_TRIANGLES = 4;

/** @param {Uint8Array} bytes */
export function readGlb(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== MAGIC) throw new Error("not a GLB file");
  const version = view.getUint32(4, true);
  if (version !== 2) throw new Error(`unsupported glTF container version ${version}`);
  const length = view.getUint32(8, true);
  if (length !== bytes.byteLength)
    throw new Error("GLB length header does not match the file size");
  let offset = 12;
  let json = null;
  let binLength = 0;
  while (offset + 8 <= length) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + chunkLength > length) throw new Error("GLB chunk runs past the end of the file");
    if (chunkType === CHUNK_JSON)
      json = JSON.parse(new TextDecoder().decode(bytes.subarray(start, start + chunkLength)));
    else if (chunkType === CHUNK_BIN) binLength = chunkLength;
    offset = start + chunkLength;
  }
  if (!json) throw new Error("GLB has no JSON chunk");
  return { json, binLength, fileBytes: length };
}

/** Figures for the budget gate, from the glTF JSON. */
export function measure(gltf) {
  const accessors = gltf.accessors ?? [];
  let triangles = 0;
  let drawCalls = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      drawCalls += 1;
      if ((prim.mode ?? MODE_TRIANGLES) !== MODE_TRIANGLES) continue;
      const count =
        prim.indices !== undefined
          ? accessors[prim.indices]?.count
          : accessors[prim.attributes?.POSITION]?.count;
      triangles += Math.floor((count ?? 0) / 3);
    }
  }
  // Texture memory estimate: embedded image bytes. Decoded GPU memory is larger; the measured
  // budget from POC-03 replaces this proxy.
  const views = gltf.bufferViews ?? [];
  const textureBytes = (gltf.images ?? []).reduce(
    (sum, img) =>
      sum + (img.bufferView !== undefined ? (views[img.bufferView]?.byteLength ?? 0) : 0),
    0,
  );
  const externalUris = [
    ...(gltf.buffers ?? []).filter((b) => typeof b.uri === "string").map((b) => b.uri),
    ...(gltf.images ?? []).filter((i) => typeof i.uri === "string").map((i) => i.uri),
  ];
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name).filter(Boolean));
  return { triangles, drawCalls, textureBytes, externalUris, nodeNames };
}
