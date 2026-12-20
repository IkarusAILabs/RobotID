/**
 * Reads a binary glTF (GLB) upload on the server and measures it, so the device budget is
 * checked against the file itself rather than against numbers someone typed. Pure: no three.js.
 *
 * Accepted: glTF 2.0, one JSON chunk and at most one binary chunk, every buffer and image held
 * inside the file (no external or data: URIs, so the viewer makes no other request), and no
 * required extensions (the viewer has no Draco or meshopt decoder).
 */

export const MAX_MODEL_BYTES = 8 * 1024 * 1024;
export const MAX_FALLBACK_BYTES = 2 * 1024 * 1024;

const GLB_MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

export interface GlbStats {
  triangles: number;
  drawCalls: number;
  namedNodes: string[];
  bytes: number;
}

export type GlbResult = { ok: true; stats: GlbStats } | { ok: false; reason: string };

interface Accessor {
  count?: unknown;
}
interface Primitive {
  attributes?: Record<string, unknown>;
  indices?: unknown;
  mode?: unknown;
}
interface GltfJson {
  asset?: { version?: unknown };
  extensionsRequired?: unknown;
  buffers?: { uri?: unknown }[];
  images?: { uri?: unknown }[];
  accessors?: Accessor[];
  meshes?: { primitives?: Primitive[] }[];
  nodes?: { name?: unknown; mesh?: unknown }[];
}

function countOf(json: GltfJson, index: unknown): number | null {
  if (typeof index !== "number" || !Number.isInteger(index)) return null;
  const c = json.accessors?.[index]?.count;
  return typeof c === "number" && Number.isInteger(c) && c >= 0 ? c : null;
}

function primitiveTriangles(json: GltfJson, p: Primitive): number | null {
  const mode = p.mode ?? 4;
  const n = p.indices !== undefined ? countOf(json, p.indices) : countOf(json, p.attributes?.POSITION);
  if (n === null) return null;
  if (mode === 4) return Math.floor(n / 3);
  if (mode === 5 || mode === 6) return Math.max(0, n - 2);
  return 0; // points and lines draw no triangles
}

export function inspectGlb(data: Uint8Array): GlbResult {
  if (data.byteLength > MAX_MODEL_BYTES) return { ok: false, reason: "too_large" };
  if (data.byteLength < 20) return { ok: false, reason: "not_glb" };
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) return { ok: false, reason: "not_glb" };
  if (view.getUint32(4, true) !== 2) return { ok: false, reason: "not_gltf2" };
  if (view.getUint32(8, true) !== data.byteLength) return { ok: false, reason: "truncated" };

  let offset = 12;
  let json: GltfJson | null = null;
  let chunks = 0;
  while (offset + 8 <= data.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + length > data.byteLength) return { ok: false, reason: "truncated" };
    if (chunks === 0) {
      if (type !== CHUNK_JSON) return { ok: false, reason: "not_glb" };
      try {
        const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data.subarray(start, start + length)));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false, reason: "not_glb" };
        json = parsed as GltfJson;
      } catch {
        return { ok: false, reason: "not_glb" };
      }
    } else if (chunks === 1) {
      if (type !== CHUNK_BIN) return { ok: false, reason: "unexpected_chunk" };
    } else {
      return { ok: false, reason: "unexpected_chunk" };
    }
    chunks += 1;
    offset = start + length;
  }
  if (!json) return { ok: false, reason: "not_glb" };
  if (json.asset?.version !== "2.0") return { ok: false, reason: "not_gltf2" };
  if (Array.isArray(json.extensionsRequired) && json.extensionsRequired.length > 0) {
    return { ok: false, reason: "extensions_required" };
  }
  if ((json.buffers ?? []).some((b) => b.uri !== undefined) || (json.images ?? []).some((i) => i.uri !== undefined)) {
    return { ok: false, reason: "external_resources" };
  }

  let triangles = 0;
  let drawCalls = 0;
  const namedNodes: string[] = [];
  for (const node of json.nodes ?? []) {
    if (typeof node.name === "string" && node.name.trim() !== "" && namedNodes.length < 200) {
      namedNodes.push(node.name.trim().slice(0, 80));
    }
    if (typeof node.mesh !== "number") continue;
    const mesh = json.meshes?.[node.mesh];
    if (!mesh) return { ok: false, reason: "broken_reference" };
    for (const p of mesh.primitives ?? []) {
      const t = primitiveTriangles(json, p);
      if (t === null) return { ok: false, reason: "broken_reference" };
      triangles += t;
      drawCalls += 1;
    }
  }
  if (triangles === 0 || drawCalls === 0) return { ok: false, reason: "empty" };
  return { ok: true, stats: { triangles, drawCalls, namedNodes, bytes: data.byteLength } };
}

export type ImageKind = "png" | "webp" | "jpg";

/** The fallback image's type from its first bytes, or null. */
export function imageKind(data: Uint8Array): ImageKind | null {
  const b = data;
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (
    b.length > 12 &&
    String.fromCharCode(b[0]!, b[1]!, b[2]!, b[3]!) === "RIFF" &&
    String.fromCharCode(b[8]!, b[9]!, b[10]!, b[11]!) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export const IMAGE_CONTENT_TYPE: Record<ImageKind, string> = {
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
};

export const GLB_REASON_TEXT: Record<string, string> = {
  too_large: "The file is over 8 MB. Reduce the model before uploading it.",
  not_glb: "This is not a binary glTF (.glb) file.",
  not_gltf2: "The file is not glTF 2.0.",
  truncated: "The file is incomplete. Export it again.",
  unexpected_chunk: "The file has parts the viewer does not read. Export a plain .glb.",
  extensions_required: "The file needs a decoder the viewer does not have (for example Draco). Export it without compression.",
  external_resources: "The file points to other files. Export it with everything embedded.",
  broken_reference: "The file refers to parts that are missing. Export it again.",
  empty: "The file has no visible surfaces.",
};
