import { describe, expect, it } from "vitest";
import type { PublishedConcept } from "./concepts";
import { SAFEGUARD_TYPE_OPTIONS } from "../studio/concept-perspectives";
import { filterSafeguards, kindLabel, SAFEGUARD_KINDS } from "./safeguard-filter";
import { indexSafeguards } from "./safeguards";

const stop = { type: "engineering", response: "It has an emergency stop.", actor: "The maker", reference: "Test Rule 1", exists_today: true };
const lamp = { type: "engineering", response: "It shows a light.", actor: "A made-up group", exists_today: false };
const law = { type: "regulatory", response: "Makers report faults.", actor: "A regulator", reference: "Test Rule 2", exists_today: true };
const concept = (slug: string, safeguards: PublishedConcept["safeguards"]): PublishedConcept => ({
  slug, code_name: slug.toUpperCase(), premise: "FICTIONAL.", version_no: 1, published_on: "2026-12-29",
  elements: [], perspectives: [], panels: [], images: [], safeguards,
});
const index = indexSafeguards([
  concept("kite", [{ id: "1", ...lamp }, { id: "2", ...stop }]),
  concept("tent", [{ id: "3", ...stop }, { id: "4", ...law }]),
]);

describe("the index of safeguards (DNM-08)", () => {
  it("lists each safeguard once, with every concept it answers", () => {
    expect(index.map((s) => s.response)).toEqual([stop.response, law.response, lamp.response]);
    expect(index[0]?.concepts).toEqual([
      { name: "KITE", href: "/dreams-nightmares/concepts/kite#safeguards" },
      { name: "TENT", href: "/dreams-nightmares/concepts/tent#safeguards" },
    ]);
  });

  it("never merges a real safeguard with an invented one", () => {
    const both = indexSafeguards([concept("kite", [{ id: "1", ...stop }, { id: "2", ...stop, exists_today: false }])]);
    expect(both).toHaveLength(2);
  });

  it("filters by kind and by whether it exists", () => {
    expect(filterSafeguards(index, { kind: "", state: "" })).toHaveLength(3);
    expect(filterSafeguards(index, { kind: "regulatory", state: "" }).map((s) => s.response)).toEqual([law.response]);
    expect(filterSafeguards(index, { kind: "engineering", state: "proposal" }).map((s) => s.response)).toEqual([lamp.response]);
    expect(filterSafeguards(index, { kind: "international", state: "" })).toEqual([]);
  });

  it("knows every kind an editor can choose", () => {
    expect(SAFEGUARD_KINDS.map((k) => k.value)).toEqual(SAFEGUARD_TYPE_OPTIONS.map((o) => o.value));
    expect(kindLabel("regulatory")).toBe("Regulatory");
  });
});
