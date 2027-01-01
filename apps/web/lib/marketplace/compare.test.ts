import { describe, expect, it } from "vitest";
import { compareListings } from "./compare";
import { parseListing, type PublishedListing } from "./listings";

const read = (solution: Record<string, unknown>, rest: Record<string, unknown> = {}): PublishedListing => {
  const l = parseListing({
    state: "published",
    version: 1,
    published_at: "2027-01-01",
    solution: { format: 3, name: "Arm", stage: "pilot", ...solution },
    company: { format: 2, name: "Arms Ltd", country_code: "GB", claims: [] },
    topics: [{ code: "ai", name: "Use of AI" }],
    security_topics: [{ code: "sbom", name: "List of components" }],
    ...rest,
  });
  if (!l || typeof l === "string") throw new Error("not read");
  return l;
};
const claim = { id: "c", subject: "framework", code: "iso_12100", name: "ISO 12100", answer: "declared", basis: "followed", documents: [] };
const a = read(
  {
    capabilities: [{ topic: "ai", name: "Use of AI", answer: "not_disclosed" }],
    specifications: [
      { measure: "payload", name: "Payload", value: 5, unit: "kg", conditions: "At 1 m", basis: "measured" },
      { measure: null, name: "Noise", value: 60, unit: "dB", basis: "target" },
    ],
    claims: [claim],
    openness: [{ part: "software", openness: "open", licence: "MIT" }],
    warranty: "Two years.",
  },
  {
    assurance: [{ claim: "c", label: "document_supplied", documents: [] }],
    commercial: {
      offer: { id: 1, at: "2027-01-01", price_answer: "stated", price_min: 900, currency: "EUR", pricing_model: "lease_month" },
      production: [{ id: 2, at: "2027-01-01", kind: "planned", answer: "stated", units: 500, per: "month", on_date: "2027-06-01" }],
    },
  },
);
const b = read({ name: "Cart", specifications: [{ measure: "payload", name: "Payload", value: 8, unit: "kg", basis: "target" }] });
const sections = compareListings([a, b]);
const row = (name: string) => {
  const r = sections.flatMap((s) => s.rows).find((x) => x.name === name);
  if (!r) throw new Error(`no row ${name}`);
  return r.cells;
};

describe("comparing listings", () => {
  it("has a cell for each listing in every row", () => {
    expect(sections.map((s) => s.id)).toEqual(["about", "technical", "assurance", "commercial", "openness"]);
    for (const s of sections) for (const r of s.rows) expect(r.cells, r.name).toHaveLength(2);
  });

  it("leaves what is missing empty, and tells it apart from what is not disclosed", () => {
    expect(row("Use of AI")).toEqual([[{ text: "Not disclosed" }], []]);
    expect(row("Noise")[1]).toEqual([]);
    expect(row("Indicative price")[1]).toEqual([]);
    expect(row("Warranty")).toEqual([[{ text: "Two years." }], []]);
  });

  it("shows conditions, and whether a value was measured", () => {
    expect(row("Payload")).toEqual([
      [{ text: "5 kg. Measured. Conditions: At 1 m" }],
      [{ text: "8 kg. Target, not measured. Conditions not provided" }],
    ]);
  });

  it("puts the label beside a statement, and nothing beside silence", () => {
    expect(row("ISO 12100")).toEqual([[{ text: "The company says that it followed this, without a formal declaration.", label: "document_supplied" }], []]);
    expect(row("List of components")).toEqual([[], []]);
  });

  it("says what a price is for, and never shows a plan as output", () => {
    expect(row("Indicative price")[0]?.[0]?.text).toBe("About EUR 900 for one unit and month, without tax");
    expect(row("Output possible now")).toEqual([[], []]);
    expect(row("Planned output")[0]?.[0]?.text).toMatch(/^500 units a month, planned from .*2027\. Not possible yet$/);
    expect(row("Software")[0]?.[0]?.text).toContain("Licence: MIT");
  });
});
