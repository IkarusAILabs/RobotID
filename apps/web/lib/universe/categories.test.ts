import { describe, expect, it } from "vitest";
import { parseProfileSnapshot, type ProfileSnapshot } from "../profile/snapshot";
import { WORK_TASK_GROUPS } from "../readiness/work";
import { isKnownRoute } from "../testing/routes";
import {
  CATEGORIES,
  CATEGORY_CODES,
  categoriesForProfile,
  isCategoryCode,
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

function robot(slug: string, claims: unknown[]): ProfileSnapshot {
  const p = parseProfileSnapshot({
    entity: { slug, canonical_name: slug, maturity_label: "existing" },
    claims,
  });
  if (!p) throw new Error("fixture did not parse");
  return p;
}

describe("robot categories", () => {
  it("has nine categories with unique codes", () => {
    expect(CATEGORIES.map((c) => c.code)).toEqual([...CATEGORY_CODES]);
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

  it("never places anything in form-factor categories without a category field", () => {
    for (const code of ["humanoid", "drones"] as const) {
      expect(CATEGORIES.find((c) => c.code === code)?.taskGroups).toEqual([]);
    }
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
