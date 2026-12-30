import { describe, expect, it } from "vitest";
import { checkProposal, parseConcepts } from "./concepts";

const good = {
  code_name: "  test   lantern ",
  premise: "A small robot that lights the way home.",
  hazard: "standard",
  rationale: "It shows how help and dependence go together.",
};

describe("checkProposal (STU-08)", () => {
  it("tidies the name and labels the premise as fiction once", () => {
    const first = checkProposal(good);
    expect(first.errors).toEqual({});
    expect(first.fields.code_name).toBe("TEST LANTERN");
    expect(first.fields.premise).toBe("FICTIONAL. A small robot that lights the way home.");
    expect(checkProposal(first.fields).fields.premise).toBe(first.fields.premise);
  });

  it("asks for every part, and says how long the premise is", () => {
    const empty = checkProposal({ code_name: "x", premise: " ", hazard: "", rationale: "short" });
    expect(Object.keys(empty.errors).sort()).toEqual(["code_name", "hazard", "premise", "rationale"]);
    // The label counts as a word, as it does in the database.
    expect(checkProposal({ ...good, premise: "word ".repeat(150) }).errors.premise).toContain("This has 151.");
    expect(checkProposal({ ...good, premise: "word ".repeat(149) }).errors).toEqual({});
  });
});

describe("parseConcepts", () => {
  it("returns null when the list cannot be read and skips a row it does not know", () => {
    expect(parseConcepts(null)).toBeNull();
    const row = {
      id: "1", code_name: "TEST", premise: "FICTIONAL. x", rationale: "y", hazard: "standard",
      status: "proposal", proposed_on: "2026-12-29", mine: true, version: "h",
    };
    const list = parseConcepts({ can_decide: true, concepts: [row, { id: 2 }] });
    expect(list?.canDecide).toBe(true);
    expect(list?.concepts.map((c) => [c.id, c.decisions, c.evidence_open, c.images_waiting])).toEqual([["1", [], 0, 0]]);
  });
});
