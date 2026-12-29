import { describe, expect, it } from "vitest";
import { checkConceptImage, checkImageReview, IMAGE_CHECKS, parseConceptImages } from "./concept-images";

const reader = (values: Record<string, string>) => (name: string) => values[name] ?? "";

describe("checkConceptImage (STU-10)", () => {
  const common = {
    maker: "Test Editor",
    contribution: "Wrote the prompts.",
    made_on: "2026-01-05",
    rights_ref: "https://example.test/terms",
    alt_text: "A made-up lamp robot.",
  };
  const ai = { ...common, made: "ai_generated", tool: "Test Generator 2", prompts: "A made-up lamp.", rights_checked_on: "2026-01-04" };

  it("asks an AI image for its tool, prompts and the date its terms were read", () => {
    expect(checkConceptImage(reader(ai)).errors).toEqual({});
    expect(Object.keys(checkConceptImage(reader({ ...common, made: "ai_assisted" })).errors).sort()).toEqual([
      "image-prompts",
      "image-rights_checked_on",
      "image-tool",
    ]);
  });

  it("asks an image made by a person for its rights", () => {
    expect(Object.keys(checkConceptImage(reader({ ...common, made: "none" })).errors)).toEqual(["image-rights_note"]);
    expect(checkConceptImage(reader({ ...common, made: "none", rights_note: "All rights assigned." })).errors).toEqual({});
  });

  it("refuses dates that do not exist or have not come", () => {
    for (const made_on of ["2026-02-30", "2999-01-01", "soon"]) {
      expect(checkConceptImage(reader({ ...ai, made_on })).errors, made_on).toHaveProperty("image-made_on");
    }
  });
});

it("checkImageReview needs every answer, and a reason for a failed check", () => {
  const pass = Object.fromEntries(IMAGE_CHECKS.map((c) => [c.key, "pass"]));
  expect(checkImageReview("i", reader(pass)).errors).toEqual({});
  expect(Object.keys(checkImageReview("i", reader({})).errors)).toHaveLength(IMAGE_CHECKS.length);
  expect(Object.keys(checkImageReview("i", reader({ ...pass, military: "fail" })).errors)).toEqual(["i-notes"]);
});

it("parseConceptImages returns null for an unknown concept", () => {
  expect(parseConceptImages(null)).toBeNull();
  expect(parseConceptImages({ id: "1", code_name: "TEST", status: "draft" })?.images).toEqual([]);
});
