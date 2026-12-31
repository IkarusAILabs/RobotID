import { describe, expect, it } from "vitest";
import { parseProfileSnapshot, type ProfileSnapshot } from "../profile/snapshot";
import { WORK_TASK_GROUPS, isWorkTaskGroup, summariseWork } from "./work";

const ref = (quote: string) => ({ publisher: "Maker", title: "Spec", url: "https://example.test/s", quote_verbatim: quote });

function robot(slug: string, status: string, claims: unknown[], maturity = "existing"): ProfileSnapshot {
  const p = parseProfileSnapshot({
    entity: { slug, canonical_name: slug.toUpperCase(), deployment_status: status, maturity_label: maturity },
    claims,
  });
  if (!p) throw new Error("fixture did not parse");
  return p;
}

const tagged = (id: string, group: string) => ({
  id,
  property: "deployment",
  value_raw_text: "Moves totes",
  evidence_class: "MD",
  qualifiers_json: { task_group: group },
  references: [ref("moves totes")],
});

describe("kinds of work", () => {
  it("knows exactly the codes the database accepts", () => {
    expect(WORK_TASK_GROUPS).toHaveLength(12);
    expect(isWorkTaskGroup("warehousing_logistics")).toBe(true);
    expect(isWorkTaskGroup("bank_robbery")).toBe(false);
  });

  it("reads the tag from the published snapshot", () => {
    const p = robot("a", "pilot", [tagged("c1", "manufacturing")]);
    expect(p.claims[0]?.taskGroup).toBe("manufacturing");
  });

  it("leaves out a disputed allegation (EVD-07)", () => {
    const groups = summariseWork([
      robot("a", "pilot", [{ ...tagged("a1", "manufacturing"), is_allegation_disputed: true }]),
    ]);
    const factory = groups.find((g) => g.code === "manufacturing");
    expect(factory?.evidence).toEqual([]);
    expect(factory?.furthest).toBeNull();
  });

  it("counts robots per band in each kind of work and keeps the furthest band", () => {
    const groups = summariseWork([
      robot("a", "commercially_available", [tagged("a1", "warehousing_logistics"), tagged("a2", "warehousing_logistics")]),
      robot("b", "pilot", [tagged("b1", "warehousing_logistics")]),
      robot("c", "prototype", [tagged("c1", "manufacturing")], "emerging"),
      robot("d", "concept", [tagged("d1", "manufacturing")], "speculative"),
      robot("e", "discontinued", [tagged("e1", "manufacturing")]),
    ]);
    const warehouse = groups.find((g) => g.code === "warehousing_logistics");
    expect(warehouse?.counts).toEqual({ deployed: 1, piloted: 1, demonstrated: 0 });
    expect(warehouse?.furthest).toBe("deployed");
    expect(warehouse?.evidence.map((e) => e.claimId)).toEqual(["a1", "a2", "b1"]);
    const factory = groups.find((g) => g.code === "manufacturing");
    expect(factory?.counts).toEqual({ deployed: 0, piloted: 0, demonstrated: 1 });
    expect(groups.find((g) => g.code === "construction")?.furthest).toBeNull();
  });
});
