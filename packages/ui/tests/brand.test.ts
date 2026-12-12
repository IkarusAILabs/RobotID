import { describe, expect, it } from "vitest";
import { brand } from "../src/index";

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
