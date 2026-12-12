import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CaseTemplateSchema,
  DB_ENUMS,
  EVIDENCE_CLASS_VALUES,
  EvidenceClassSchema,
  STAGE_TYPE_VALUES,
  STAFF_ROLE_VALUES,
  VALENCE_VALUES,
  ValenceSchema,
} from "../src/index.ts";

/** Parses the §5.1 enum table of database_design.md into { enum_name: values }. */
function parseEnumRegister(markdown: string): Record<string, string[]> {
  const lines = markdown.split("\n");
  const start = lines.findIndex((l) => l.startsWith("### 5.1"));
  const end = lines.findIndex((l, i) => i > start && l.startsWith("### 5.2"));
  if (start < 0 || end < 0) throw new Error("§5.1 not found in database_design.md");
  const result: Record<string, string[]> = {};
  for (const line of lines.slice(start, end)) {
    if (!line.startsWith("| `")) continue;
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    const name = /`([^`]+)`/.exec(cells[0] ?? "")?.[1];
    if (name === undefined) continue;
    result[name] = [...(cells[1] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "");
  }
  return result;
}

const designDoc = readFileSync(new URL("../../../architecture/database_design.md", import.meta.url), "utf8");
const register = parseEnumRegister(designDoc);

describe("DB enums match database_design.md §5.1", () => {
  it("covers every enum in the register and nothing else", () => {
    expect(Object.keys(DB_ENUMS).sort()).toEqual(Object.keys(register).sort());
  });

  for (const [name, values] of Object.entries(DB_ENUMS)) {
    it(`${name} has identical values in identical order`, () => {
      expect([...values]).toEqual(register[name]);
      expect(new Set(values).size).toBe(values.length);
    });
  }
});

describe("selected enums (explicit values)", () => {
  it("evidence classes", () => {
    expect(EVIDENCE_CLASS_VALUES).toEqual(["IV", "MD", "RD", "PR", "UC"]);
    expect(EvidenceClassSchema.parse("RD")).toBe("RD");
    expect(EvidenceClassSchema.safeParse("rd").success).toBe(false);
  });

  it("valence", () => {
    expect(VALENCE_VALUES).toEqual(["dream", "nightmare", "mixed"]);
    expect(ValenceSchema.safeParse("dual_use").success).toBe(false);
  });

  it("case templates include dn_seven_stage", () => {
    expect(DB_ENUMS.case_template).toEqual(["standard", "dn_seven_stage"]);
    expect(CaseTemplateSchema.parse("dn_seven_stage")).toBe("dn_seven_stage");
    expect(CaseTemplateSchema.safeParse("dn_7_stage").success).toBe(false);
  });

  it("stage types", () => {
    expect(STAGE_TYPE_VALUES).toEqual([
      "standard_decision",
      "discover",
      "foundations",
      "dream",
      "nightmare",
      "safeguards",
      "governance",
      "assessment",
    ]);
  });

  it("staff roles", () => {
    expect(STAFF_ROLE_VALUES).toEqual(["editor", "senior_editor", "admin"]);
  });
});
