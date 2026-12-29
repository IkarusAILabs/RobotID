import { describe, expect, it } from "vitest";
import { parseOpenSource } from "./open-source";

describe("parseOpenSource", () => {
  it("reads the generated list", () => {
    const packages = [
      { name: "next", version: "16.0.0", licence: "MIT", includedIn: null },
      { name: "inner", version: null, licence: null, includedIn: "next" },
    ];
    expect(parseOpenSource(JSON.stringify({ packages }))).toEqual(packages);
  });

  it("lists nothing when the file is missing or damaged", () => {
    expect(parseOpenSource(null)).toEqual([]);
    expect(parseOpenSource("{")).toEqual([]);
    expect(parseOpenSource('{"packages":[{"name":1}]}')).toEqual([]);
  });
});
