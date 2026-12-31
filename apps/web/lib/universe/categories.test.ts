import { describe, expect, it } from "vitest";
import { parseProfileSnapshot, type ProfileSnapshot } from "../profile/snapshot";
import { WORK_TASK_GROUPS } from "../readiness/work";
import { isKnownRoute } from "../testing/routes";
import {
  CATEGORIES,
  CATEGORY_CODES,
  categoriesForProfile,
  isCategoryCode,
  isTwoDOnly,
  profilesInCategory,
} from "./categories";

const ref = {
  publisher: "Maker",
  title: "Spec",
  url: "https://example.test/s",
  quote_verbatim: "q",
};
const claim = (id: string, group?: string) => ({
  id,
  property: "deployment",
  value_raw_text: "Used at work",
  evidence_class: "MD",
  qualifiers_json: group ? { task_group: group } : {},
  references: [ref],
});

function robot(slug: string, claims: unknown[], placement: object = {}): ProfileSnapshot {
  const p = parseProfileSnapshot({
    entity: { slug, canonical_name: slug, maturity_label: "existing", ...placement },
    claims,
  });
  if (!p) throw new Error("fixture did not parse");
  return p;
}

describe("robot categories", () => {
  it("has twelve categories with unique codes", () => {
    expect(CATEGORIES.map((c) => c.code)).toEqual([...CATEGORY_CODES]);
    expect(new Set(CATEGORY_CODES).size).toBe(12);
    expect(isCategoryCode("drones")).toBe(true);
    expect(isCategoryCode("weapons")).toBe(false);
  });

  it("maps each kind of work to exactly one category", () => {
    for (const g of WORK_TASK_GROUPS) {
      const owners = CATEGORIES.filter((c) => c.taskGroups.includes(g.code));
      expect(owners, g.code).toHaveLength(1);
    }
  });

  it("places a profile only from its reviewed kind-of-work tags", () => {
    const arm = robot("arm", [claim("1", "manufacturing"), claim("2", "warehousing_logistics")]);
    const untagged = robot("plain", [claim("3")]);
    const carer = robot("carer", [claim("4", "healthcare_care"), claim("5", "research_education")]);
    expect(categoriesForProfile(arm).map((c) => c.code)).toEqual(["industrial"]);
    expect(categoriesForProfile(untagged)).toEqual([]);
    expect(categoriesForProfile(carer).map((c) => c.code)).toEqual(["healthcare", "research"]);
    expect(profilesInCategory([arm, untagged, carer], "industrial").map((p) => p.slug)).toEqual([
      "arm",
    ]);
  });

  it("has no kind-of-work tag for form-factor categories", () => {
    for (const code of ["humanoid", "drones", "space", "ocean", "microrobots"] as const) {
      expect(CATEGORIES.find((c) => c.code === code)?.taskGroups).toEqual([]);
    }
  });

  it("places a profile in the categories its editors chose, and humanoids by their body form", () => {
    const dog = robot("dog", [claim("6")], { categories: ["research", "industrial"], body_form: "quadruped" });
    const walker = robot("walker", [claim("7", "manufacturing")], { body_form: "humanoid" });
    const old = robot("old", [claim("8")]);
    expect(categoriesForProfile(dog).map((c) => c.code)).toEqual(["industrial", "research"]);
    expect(categoriesForProfile(walker).map((c) => c.code)).toEqual(["humanoid", "industrial"]);
    expect(old.categories).toEqual([]);
    expect(old.bodyForm).toBeNull();
    // STU-11: 2D only by its category, or by a flag on the robot itself.
    expect(isTwoDOnly(dog)).toBe(false);
    expect(isTwoDOnly({ ...dog, twoDOnly: true })).toBe(true);
    expect(isTwoDOnly({ ...dog, categories: ["security"] })).toBe(true);
    expect(profilesInCategory([dog, walker, old], "humanoid").map((p) => p.slug)).toEqual(["walker"]);
  });

  it("ignores category codes it does not know", () => {
    const odd = robot("odd", [claim("9")], { categories: ["weapons"] });
    expect(categoriesForProfile(odd)).toEqual([]);
  });

  it("keeps security and military systems 2D-only and only there", () => {
    expect(CATEGORIES.filter((c) => c.policy2dOnly).map((c) => c.code)).toEqual(["security"]);
  });

  it("links every readiness angle to a page that exists", () => {
    for (const c of CATEGORIES) expect(isKnownRoute(c.readinessHref), c.readinessHref).toBe(true);
  });

  it("uses no threat, danger or ranking language", () => {
    const text = JSON.stringify(CATEGORIES).toLowerCase();
    for (const word of ["threat level", "danger score", "dangerous", "ranking", "rated"])
      expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
  });
});
