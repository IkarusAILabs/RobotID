import type { ImageKind } from "../models/glb";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TOO_LARGE = "The image is over 5 MB. Save a smaller copy.";

/**
 * Photos can carry the place they were taken, the camera's serial number and an unedited thumbnail.
 * This keeps the picture and its colours and drops everything else, without re-encoding it.
 * A photo whose direction is only written in that hidden data would turn on its side, so it is
 * refused and the person is asked to save it the right way up. Animations are refused too.
 */
export type ImageRefusal = "damaged" | "rotated" | "animated";
export type CleanedImage = { ok: true; bytes: Uint8Array } | { ok: false; reason: ImageRefusal };

const DAMAGED: CleanedImage = { ok: false, reason: "damaged" };
const ROTATED: CleanedImage = { ok: false, reason: "rotated" };
const ANIMATED: CleanedImage = { ok: false, reason: "animated" };

const ascii = (b: Uint8Array, at: number, length: number) => String.fromCharCode(...b.subarray(at, at + length));

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** True when an Exif block says that the picture has to be turned or mirrored. */
function isRotated(exif: Uint8Array): boolean {
  const start = ascii(exif, 0, 6) === "Exif\0\0" ? 6 : 0;
  const b = exif.subarray(start);
  if (b.length < 14) return false;
  const order = ascii(b, 0, 2);
  if (order !== "II" && order !== "MM") return false;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const little = order === "II";
  const ifd = view.getUint32(4, little);
  if (ifd + 2 > b.length) return false;
  const count = view.getUint16(ifd, little);
  for (let i = 0; i < count; i++) {
    const at = ifd + 2 + i * 12;
    if (at + 12 > b.length) return false;
    if (view.getUint16(at, little) === 0x0112) return view.getUint16(at + 8, little) > 1;
  }
  return false;
}

/** Markers without a length: restarts inside the picture, and TEM. */
const standsAlone = (marker: number) => (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01;

/** Where the picture data that starts at `at` stops: at the next marker that is not part of it. */
function endOfScan(b: Uint8Array, at: number): number {
  for (let i = at; i + 1 < b.length; i++) {
    if (b[i] !== 0xff) continue;
    let next = i + 1;
    while (b[next] === 0xff) next += 1;
    const marker = b[next];
    if (marker === undefined) return b.length;
    if (marker !== 0 && !standsAlone(marker)) return i;
    i = next;
  }
  return b.length;
}

/** What a JPEG segment is for: the picture, something to drop, or something we do not know. */
function jpegSegment(marker: number, data: Uint8Array): "keep" | "drop" | "unknown" {
  if ((marker >= 0xc0 && marker <= 0xcf && marker !== 0xc8) || (marker >= 0xda && marker <= 0xdd)) return "keep";
  if (marker === 0xfe) return "drop";
  if (marker < 0xe0 || marker > 0xef) return "unknown";
  // A longer JFIF block holds a thumbnail. The Adobe block says how the colours are stored.
  const kept =
    (marker === 0xe0 && ascii(data, 0, 5) === "JFIF\0" && data.length <= 14) ||
    (marker === 0xe2 && ascii(data, 0, 12) === "ICC_PROFILE\0") ||
    (marker === 0xee && ascii(data, 0, 5) === "Adobe" && data.length === 12);
  return kept ? "keep" : "drop";
}

function cleanJpeg(b: Uint8Array): CleanedImage {
  const parts = [b.subarray(0, 2)];
  let at = 2;
  while (at + 1 < b.length) {
    if (b[at] !== 0xff) return DAMAGED;
    const marker = b[at + 1]!;
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    // The end of the picture. Phones put a second picture, with its own hidden data, after it.
    if (marker === 0xd9) return { ok: true, bytes: join([...parts, b.subarray(at, at + 2)]) };
    if (at + 4 > b.length) return DAMAGED;
    const length = (b[at + 2]! << 8) | b[at + 3]!;
    const end = at + 2 + length;
    if (length < 2 || end > b.length) return DAMAGED;
    const data = b.subarray(at + 4, end);
    if (marker === 0xe1 && ascii(data, 0, 6) === "Exif\0\0" && isRotated(data)) return ROTATED;
    const use = jpegSegment(marker, data);
    if (use === "unknown") return DAMAGED;
    const next = marker === 0xda ? endOfScan(b, end) : end;
    if (use === "keep") parts.push(b.subarray(at, next));
    at = next;
  }
  return DAMAGED;
}

const PNG_KEPT = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "cICP", "sBIT", "bKGD", "pHYs"]);

function cleanPng(b: Uint8Array): CleanedImage {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const parts = [b.subarray(0, 8)];
  let at = 8;
  while (at + 12 <= b.length) {
    const end = at + 12 + view.getUint32(at);
    if (end > b.length) return DAMAGED;
    const type = ascii(b, at + 4, 4);
    if (type === "acTL") return ANIMATED;
    if (type === "eXIf" && isRotated(b.subarray(at + 8, end - 4))) return ROTATED;
    if (PNG_KEPT.has(type)) parts.push(b.subarray(at, end));
    if (type === "IEND") return { ok: true, bytes: join(parts) };
    at = end;
  }
  return DAMAGED;
}

const WEBP_KEPT = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ICCP"]);

function cleanWebp(b: Uint8Array): CleanedImage {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const riffEnd = 8 + view.getUint32(4, true);
  if (riffEnd > b.length) return DAMAGED;
  const parts: Uint8Array[] = [];
  let at = 12;
  while (at + 8 <= riffEnd) {
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    if (at + 8 + size > riffEnd) return DAMAGED;
    const type = ascii(b, at, 4);
    if (type === "ANIM" || type === "ANMF") return ANIMATED;
    if (type === "EXIF" && isRotated(b.subarray(at + 8, at + 8 + size))) return ROTATED;
    if (WEBP_KEPT.has(type)) {
      const chunk = b.slice(at, Math.min(end, riffEnd));
      // The header no longer announces Exif (8) or XMP (4).
      if (type === "VP8X" && chunk.length > 8) chunk[8] = chunk[8]! & ~0x0c;
      parts.push(chunk);
    }
    at = end;
  }
  if (parts.length === 0) return DAMAGED;
  const body = join(parts);
  const head = b.slice(0, 12);
  new DataView(head.buffer, head.byteOffset, head.byteLength).setUint32(4, body.length + 4, true);
  return { ok: true, bytes: join([head, body]) };
}

export function removeImageMetadata(data: Uint8Array, kind: ImageKind): CleanedImage {
  return kind === "jpg" ? cleanJpeg(data) : kind === "png" ? cleanPng(data) : cleanWebp(data);
}
