import { describe, expect, it } from "vitest";
import { removeImageMetadata } from "./image-metadata";

const bytes = (...parts: (string | number[])[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const text = (b: Uint8Array) => String.fromCharCode(...b);
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le32 = (n: number) => be32(n).reverse();

/** A made-up Exif block: one direction entry, then a "position". */
const exif = (direction: number) =>
  text(bytes("Exif\0\0", "II", [42, 0], le32(8), [1, 0], [0x12, 0x01], [3, 0], le32(1), [direction, 0, 0, 0], le32(0), "GPS-53.8,-1.5"));

const segment = (marker: number, data: string) => bytes([0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 255], data);
const all = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((p) => [...p]));
const START = bytes([0xff, 0xd8]);
const END = bytes([0xff, 0xd9]);
/** Picture data with an escaped FF and restart markers, one after a fill byte. None is the end. */
const SCAN = all(segment(0xda, "scan"), bytes([1, 0xff, 0, 2, 0xff, 0xd3, 3, 0xff, 0xff, 0xd4, 4]));
const ADOBE = segment(0xee, "Adobe\0d\0\0\0\0\0");

function cleaned(data: Uint8Array, kind: "jpg" | "png" | "webp"): string {
  const r = removeImageMetadata(data, kind);
  if (!r.ok) throw new Error(r.reason);
  return text(r.bytes);
}

describe("removing hidden data from images", () => {
  it("keeps a JPEG's picture and colours, and drops positions, comments and what follows the picture", () => {
    const jpeg = all(
      START,
      segment(0xe0, "JFIF\0rest"),
      segment(0xe1, exif(1)),
      segment(0xe1, "http://ns.adobe.com/xap/1.0/\0GPS-in-XMP"),
      segment(0xe2, "ICC_PROFILE\0colours"),
      segment(0xe2, "MPF\0GPS-index"),
      segment(0xfe, "GPS comment"),
      ADOBE,
      segment(0xee, "Adobe and a hidden GPS position"),
      segment(0xdb, "table"),
      SCAN,
      segment(0xc4, "second table"),
      SCAN,
      END,
      bytes("GPS in a second picture"),
    );
    const kept = all(START, segment(0xe0, "JFIF\0rest"), segment(0xe2, "ICC_PROFILE\0colours"), ADOBE, segment(0xdb, "table"), SCAN, segment(0xc4, "second table"), SCAN, END);
    expect(cleaned(jpeg, "jpg")).toBe(text(kept));
    expect(cleaned(kept, "jpg")).toBe(text(kept));
  });

  it("refuses a photo that only its hidden data turns the right way up", () => {
    expect(removeImageMetadata(all(START, segment(0xe1, exif(6)), SCAN, END), "jpg")).toEqual({ ok: false, reason: "rotated" });
  });

  it("keeps a PNG's picture and drops text and Exif", () => {
    const chunk = (type: string, data: string) => bytes(be32(data.length), type, data, [9, 9, 9, 9]);
    const sig = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const kept = [chunk("IHDR", "size"), chunk("iCCP", "colours"), chunk("IDAT", "picture")];
    const png = all(sig, kept[0]!, chunk("tEXt", "GPS"), chunk("eXIf", exif(1).slice(6)), kept[1]!, kept[2]!, chunk("IEND", ""), bytes("GPS"));
    expect(cleaned(png, "png")).toBe(text(all(sig, ...kept, chunk("IEND", ""))));
  });

  it("keeps a WebP's picture, drops Exif and XMP, and corrects its header", () => {
    const chunk = (type: string, data: number[]) => bytes(type, le32(data.length), data, data.length % 2 ? [0] : []);
    const file = (...chunks: Uint8Array[]) => {
      const body = all(...chunks);
      return all(bytes("RIFF", le32(body.length + 4), "WEBP"), body);
    };
    const codes = (s: string) => [...s].map((c) => c.charCodeAt(0));
    const webp = file(chunk("VP8X", [0x2c, 0, 0, 0]), chunk("VP8 ", [1, 2, 3]), chunk("EXIF", codes(exif(1))), chunk("XMP ", codes("GPS")));
    expect(cleaned(webp, "webp")).toBe(text(file(chunk("VP8X", [0x20, 0, 0, 0]), chunk("VP8 ", [1, 2, 3]))));
  });

  it("refuses animations", () => {
    const png = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], be32(0), "acTL", [9, 9, 9, 9]);
    expect(removeImageMetadata(png, "png")).toEqual({ ok: false, reason: "animated" });
    expect(removeImageMetadata(bytes("RIFF", le32(12), "WEBP", "ANMF", le32(0)), "webp")).toEqual({ ok: false, reason: "animated" });
  });

  it("refuses files that end too early, and segments it does not know", () => {
    expect(removeImageMetadata(all(START, segment(0xf0, "GPS"), SCAN, END), "jpg")).toEqual({ ok: false, reason: "damaged" });
    expect(removeImageMetadata(all(START, SCAN), "jpg")).toEqual({ ok: false, reason: "damaged" });
    expect(removeImageMetadata(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], be32(500), "IDAT"), "png")).toEqual({ ok: false, reason: "damaged" });
    expect(removeImageMetadata(bytes("RIFF", le32(999), "WEBP"), "webp")).toEqual({ ok: false, reason: "damaged" });
  });
});
