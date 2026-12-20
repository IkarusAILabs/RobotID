import { describe, expect, it } from "vitest";
import {
  CAPABILITY_SLUG_PATTERN,
  parseCapabilityClasses,
  parseCapabilityLinks,
} from "./capabilities";

describe("capability classes", () => {
  it("keeps well-formed classes and drops the rest", () => {
    expect(
      parseCapabilityClasses([
        { slug: "manipulation", name: "Manipulation", description: "Moving objects.", claims: 2 },
        { slug: "x" },
        "nope",
      ]),
    ).toEqual([
      { slug: "manipulation", name: "Manipulation", description: "Moving objects.", claims: 2 },
    ]);
    expect(parseCapabilityClasses(null)).toEqual([]);
  });

  it("reads claim links and slugs", () => {
    expect(parseCapabilityLinks({ a: "manipulation", b: 3 })).toEqual({ a: "manipulation" });
    expect(parseCapabilityLinks([])).toEqual({});
    expect(CAPABILITY_SLUG_PATTERN.test("farm-work")).toBe(true);
    expect(CAPABILITY_SLUG_PATTERN.test("Farm work")).toBe(false);
  });
});
