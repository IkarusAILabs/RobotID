import { PERSPECTIVE_VALUES, SAFEGUARD_TYPE_VALUES } from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import {
  checkSafeguard,
  findPerspective,
  missingPartLabel,
  PERSPECTIVES,
  readPerspective,
  SAFEGUARD_TYPE_OPTIONS,
} from "./concept-perspectives";

describe("perspectives (STU-09)", () => {
  it("are the three in the database, and safeguards have its four kinds", () => {
    expect(PERSPECTIVES.map((p) => p.value)).toEqual([...PERSPECTIVE_VALUES]);
    expect(SAFEGUARD_TYPE_OPTIONS.map((o) => o.value)).toEqual([...SAFEGUARD_TYPE_VALUES]);
  });

  it("reads an unfinished form, and says which part is too long", () => {
    const nightmare = findPerspective("nightmare")!;
    const values: Record<string, string> = { potential_misuse: "Watching people.", content_note: "x".repeat(501) };
    const { fields, errors } = readPerspective(nightmare, (name) => values[name] ?? "");
    expect(fields.sections.potential_misuse).toBe("Watching people.");
    expect(fields).toHaveProperty("companion", "");
    expect(Object.keys(errors)).toEqual(["content_note"]);
    expect(errors.content_note).toContain("at most 500 characters");
  });

  it("names every missing part", () => {
    expect(missingPartLabel("dream", "companion")).toBe("What could go wrong, and who is left out?");
    expect(missingPartLabel("nightmare", "companion")).toBe("What you can do");
    expect(missingPartLabel("nightmare", "safeguards")).toBe("At least three safeguards");
  });
});

describe("checkSafeguard", () => {
  const real = { type: "regulatory", response: "Operators register.", actor: "The regulator", state: "today", reference: "Rule 1" };
  it("wants a real reference only for what exists today", () => {
    expect(checkSafeguard(real)).toMatchObject({ errors: {}, fields: { exists_today: true } });
    expect(checkSafeguard({ ...real, reference: "" }).errors).toHaveProperty("reference");
    expect(checkSafeguard({ ...real, state: "proposal", reference: "" })).toMatchObject({ errors: {}, fields: { exists_today: false } });
  });

  it("asks for the kind, what it does, who acts and whether it exists", () => {
    const { errors } = checkSafeguard({ type: "", response: "", actor: "", state: "", reference: "" });
    expect(Object.keys(errors).sort()).toEqual(["actor", "response", "state", "type"]);
  });
});
