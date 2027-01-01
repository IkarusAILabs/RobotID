import { createHash } from "node:crypto";
import { imageKind } from "../models/glb";
import { removeImageMetadata } from "./image-metadata";

/**
 * The website cleans an image before it stores it, but a member can also send a file straight to the
 * store, past the website. So each file is looked at again before a listing is published: it has to be
 * the file its name says (the name is its hash) and hold nothing that cleaning would take out. A file
 * that is in use cannot be replaced or deleted, so what is checked here is what readers get.
 */
export function isCleanStoredImage(bytes: Uint8Array, path: string): boolean {
  const name = /\/([0-9a-f]{64})\.(png|webp|jpg)$/.exec(path);
  const kind = imageKind(bytes);
  if (!name || kind !== name[2]) return false;
  if (createHash("sha256").update(bytes).digest("hex") !== name[1]) return false;
  const clean = removeImageMetadata(bytes, kind);
  return clean.ok && Buffer.compare(clean.bytes, bytes) === 0;
}
