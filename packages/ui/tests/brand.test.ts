import { describe, expect, it } from "vitest";
import { brand } from "../src/index";
import { resolveProductName } from "../src/tokens/brand";

describe("brand tokens", () => {
  it("holds the product name exactly as set", () => {
    expect(brand.productName).toBe("RobotID");
  });

  it("uses the exact endorsement wording", () => {
    expect(brand.endorsement).toBe("an Ikarus AI Labs initiative");
  });

  it("marks the name as pending clearance", () => {
    expect(brand.productNameStatus).toBe("pending-clearance");
  });
});

describe("product name override (PRD-06 naming gate)", () => {
  const fallback = resolveProductName(undefined);

  it("uses the default name, pending clearance, without an override", () => {
    expect(fallback).toEqual({ name: brand.productName, status: "pending-clearance" });
    expect(resolveProductName("   ")).toEqual(fallback);
  });

  it("accepts a neutral working title and marks it as one", () => {
    expect(resolveProductName("  Project Lantern ")).toEqual({
      name: "Project Lantern",
      status: "working-title",
    });
  });

  it("ignores values that are too long, odd or the default itself", () => {
    expect(resolveProductName("x".repeat(41))).toEqual(fallback);
    expect(resolveProductName("<script>")).toEqual(fallback);
    expect(resolveProductName(fallback.name)).toEqual(fallback);
  });
});
