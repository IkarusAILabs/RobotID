import { describe, expect, it } from "vitest";
import { propertyLabel } from "./properties";
import { isSafetyStandardClaim, SAFETY_STANDARD_PROPERTY, safetyStatementSource } from "./safety-standards";

const CLASSES = ["IV", "MD", "RD", "PR", "UC"] as const;

describe("safety standard statements", () => {
  it("have their own property, with a label", () => {
    expect(isSafetyStandardClaim({ property: SAFETY_STANDARD_PROPERTY })).toBe(true);
    expect(isSafetyStandardClaim({ property: "software" })).toBe(false);
    expect(propertyLabel(SAFETY_STANDARD_PROPERTY)).toBe("Safety standard");
  });

  it("say who stands behind them", () => {
    expect(safetyStatementSource({ evidenceClass: "MD", disputed: false })).toMatch(/^Stated by the maker/);
    expect(safetyStatementSource({ evidenceClass: "IV", disputed: false })).toMatch(/independent of the maker/);
    expect(safetyStatementSource({ evidenceClass: "IV", disputed: true })).toMatch(/^This is an allegation that someone disputes/);
    expect(new Set(CLASSES.map((c) => safetyStatementSource({ evidenceClass: c, disputed: false }))).size).toBe(5);
  });

  it("never give a verdict on the robot", () => {
    const text = CLASSES.map((c) => safetyStatementSource({ evidenceClass: c, disputed: false })).join(" ");
    expect(text).not.toMatch(/complian|unsafe|\bsafe\b|passed|failed|approved/i);
  });
});
