import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { removeImageMetadata } from "./image-metadata";
import { isCleanStoredImage } from "./stored-image";

const bytes = (...parts: (string | number[])[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const le32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
const chunk = (type: string, data: string) => [0, 0, 0, data.length, ...bytes(type, data), 0, 0, 0, 0];
const riff = (body: Uint8Array) => bytes("RIFF", le32(body.length + 4), "WEBP", [...body]);

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const FILES = {
  png: bytes(PNG, chunk("IHDR", "head"), chunk("tEXt", "a place"), chunk("IDAT", "picture"), chunk("IEND", "")),
  jpg: bytes([0xff, 0xd8, 0xff, 0xfe, 0, 9], "a place", [0xff, 0xda, 0, 4, 1, 2, 7, 8, 0xff, 0xd9], "after the end"),
  webp: riff(bytes("VP8X", le32(10), [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0], "VP8 ", le32(3), [1, 2, 3, 0], "XMP ", le32(8), "position")),
} as const;

const pathOf = (b: Uint8Array, kind: string) =>
  `00000000-0000-4000-8000-000000000001/${createHash("sha256").update(b).digest("hex")}.${kind}`;

describe("looking at a stored image again", () => {
  it.each(["png", "jpg", "webp"] as const)("refuses a %s with hidden data and accepts what the website stores", (kind) => {
    const sent = FILES[kind];
    expect(isCleanStoredImage(sent, pathOf(sent, kind))).toBe(false);
    const clean = removeImageMetadata(sent, kind);
    if (!clean.ok) throw new Error(clean.reason);
    expect(isCleanStoredImage(clean.bytes, pathOf(clean.bytes, kind))).toBe(true);
  });

  it("refuses a file that is not what its name says", () => {
    const clean = removeImageMetadata(FILES.png, "png");
    if (!clean.ok) throw new Error(clean.reason);
    expect(isCleanStoredImage(clean.bytes, pathOf(FILES.png, "png"))).toBe(false);
    expect(isCleanStoredImage(clean.bytes, pathOf(clean.bytes, "jpg"))).toBe(false);
    expect(isCleanStoredImage(bytes("not a picture"), pathOf(bytes("not a picture"), "png"))).toBe(false);
    expect(isCleanStoredImage(clean.bytes, "elsewhere.png")).toBe(false);
  });
});
