import { describe, expect, it } from "vitest";
import type { ProfileSnapshot } from "../profile/snapshot";
import type { PublishedConcept, PublishedElement } from "./concepts";
import { conceptFoundations, pageKey } from "./foundations";

const element = (id: string, tier: PublishedElement["tier"], over: Partial<PublishedElement> = {}): PublishedElement => ({
  id, tier, body: `Element ${id}.`, basis: [], ...over,
});
const concept: PublishedConcept = {
  slug: "kite", code_name: "KITE", premise: "FICTIONAL.", version_no: 1, published_on: "2026-12-29",
  perspectives: [], safeguards: [], panels: [], images: [],
  elements: [
    element("1", "ED", { target: true }),
    element("2", "HE", { basis: ["1"] }),
    element("3", "FIC"),
    element("4", "RTF", { source_title: "Robot page", publisher: "Maker", source_url: "https://www.example.test/robot/" }),
  ],
};
const robot = (slug: string, url: string | null) =>
  ({ slug, name: slug.toUpperCase(), maturity: null, deploymentStatusDiscontinued: false, claims: [{ references: [{ url }, { url }] }] }) as unknown as ProfileSnapshot;

describe("technology foundations (DNM-07)", () => {
  const [kite] = conceptFoundations([concept], [robot("same-page", "http://example.test/robot"), robot("other", "https://example.test/x"), robot("none", null)]);

  it("lists only what is real, the most established first", () => {
    expect(kite?.foundations.map((f) => f.id)).toEqual(["4", "1"]);
  });

  it("links a robot only when a published claim cites the same page, and once", () => {
    expect(kite?.foundations[0]?.robots.map((r) => r.slug)).toEqual(["same-page"]);
    expect(kite?.foundations[1]?.robots).toEqual([]);
  });

  it("says what the concept projects from it", () => {
    expect(kite?.foundations[1]).toMatchObject({ target: true, source: null, projections: ["Element 2."] });
  });

  it("marks only the statements whose source is under review (DNM-13)", () => {
    const [marked] = conceptFoundations([{ ...concept, under_review: ["https://www.example.test/robot/"] }], []);
    expect(marked?.foundations.map((f) => f.underReview)).toEqual([true, false]);
    expect(kite?.foundations.some((f) => f.underReview)).toBe(false);
  });

  it("compares pages, not spellings of an address", () => {
    expect(pageKey("https://www.example.test/a/#part")).toBe(pageKey("http://example.test/a"));
    expect(pageKey("https://example.test/a?id=1")).not.toBe(pageKey("https://example.test/a?id=2"));
    expect(pageKey("javascript:alert(1)")).toBeNull();
    expect(pageKey(null)).toBeNull();
  });
});
