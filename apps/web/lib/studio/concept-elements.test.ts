import { CLASSIFICATION_TIERS, CONCEPT_ELEMENT_TYPE_VALUES, PERSPECTIVE_VALUES } from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import {
  checkElement,
  ELEMENT_TYPE_OPTIONS,
  parseConceptDraft,
  PERSPECTIVE_OPTIONS,
  TIER_OPTIONS,
  tierChoice,
  type ElementInput,
} from "./concept-elements";

const fiction: ElementInput = {
  type: "component",
  body: "A made-up lamp.",
  tier: "fictional",
  perspective: "",
  target: false,
  snapshotId: "",
  quote: "",
  basis: [],
};

describe("the form's choices", () => {
  it("offer every kind, perspective, and tier with its readiness bands", () => {
    expect(ELEMENT_TYPE_OPTIONS.map((o) => o.value).sort()).toEqual([...CONCEPT_ELEMENT_TYPE_VALUES].sort());
    expect(PERSPECTIVE_OPTIONS.map((o) => o.value)).toEqual([...PERSPECTIVE_VALUES]);
    const expected = Object.values(CLASSIFICATION_TIERS).flatMap((t) =>
      t.allowedTrlBands.length > 1 ? t.allowedTrlBands.map((b) => `${t.code}:${b}`) : [t.code],
    );
    expect(TIER_OPTIONS.map((o) => o.value).sort()).toEqual([...expected].sort());
  });
});

describe("checkElement (STU-09)", () => {
  it("takes fiction without a source, and refuses one with it", () => {
    expect(checkElement(fiction).errors).toEqual({});
    expect(checkElement({ ...fiction, snapshotId: "s", quote: "q" }).errors).toHaveProperty("source");
  });

  it("splits the tier and its readiness band", () => {
    const { fields, errors } = checkElement({ ...fiction, tier: "research_demonstrated:trl_3_4" });
    expect(errors).toEqual({}); // the source may follow; the page lists it as missing
    expect([fields.tier_code, fields.trl_band]).toEqual(["research_demonstrated", "trl_3_4"]);
    expect(tierChoice(fields)).toBe("research_demonstrated:trl_3_4");
  });

  it("asks for the source and its quote together, and keeps targets and projections to their tiers", () => {
    const real = { ...fiction, tier: "real_technology_foundation" };
    expect(checkElement({ ...real, snapshotId: "s" }).errors).toHaveProperty("quote");
    expect(checkElement({ ...real, quote: "q" }).errors).toHaveProperty("source");
    expect(checkElement({ ...real, target: true, basis: ["b"] }).errors).toMatchObject({
      target: expect.any(String),
      basis: expect.any(String),
    });
    expect(Object.keys(checkElement({ ...fiction, type: "", body: "", tier: "" }).errors).sort()).toEqual(["body", "tier", "type"]);
  });
});

it("parseConceptDraft returns null for an unknown concept", () => {
  expect(parseConceptDraft(null)).toBeNull();
  const c = parseConceptDraft({ id: "1", code_name: "TEST", premise: "FICTIONAL. x", hazard: "standard", status: "draft" });
  expect(c?.elements).toEqual([]);
});
