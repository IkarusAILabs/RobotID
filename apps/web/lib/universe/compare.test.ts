import { describe, expect, it } from "vitest";
import type { ProfileClaim, ProfileSnapshot } from "../profile/snapshot";
import {
  buildRows,
  compareHref,
  differs,
  idsFromParams,
  parseIds,
  resolveColumns,
} from "./compare";

const claim = (property: string, value: string, over: Partial<ProfileClaim> = {}): ProfileClaim =>
  ({
    id: `${property}-${value}`,
    property,
    value,
    unit: null,
    evidenceClass: "MD",
    confidence: null,
    unverified: false,
    disputed: false,
    inference: false,
    lastVerified: null,
    taskGroup: null,
    ...over,
  }) as ProfileClaim;

const robot = (slug: string, over: Partial<ProfileSnapshot> = {}): ProfileSnapshot =>
  ({
    slug,
    name: slug.toUpperCase(),
    modelLine: null,
    deploymentStatus: "Pilot",
    deploymentStatusCode: "pilot",
    deploymentStatusDiscontinued: false,
    categories: [],
    bodyForm: null,
    twoDOnly: false,
    contentNote: null,
    autonomy: [],
    deploymentEvidencedOn: null,
    maturity: "existing",
    summary: null,
    nonAffiliationName: "Maker",
    lastVerified: null,
    claims: [],
    ...over,
  }) as ProfileSnapshot;

const A = robot("arm-a", {
  claims: [claim("payload_kg", "10", { unit: "kg" }), claim("limitation", "Needs a fenced cell")],
});
const B = robot("arm-b", { claims: [claim("payload_kg", "10", { unit: "kg" })] });
const C = robot("concept-x", { maturity: "speculative" });

describe("compare", () => {
  it("parses up to three distinct, well-formed slugs in order", () => {
    expect(parseIds("b,a,b,../etc,c,d")).toEqual(["b", "a", "c"]);
    expect(idsFromParams(new URLSearchParams("a=x&b=y&c="))).toEqual(["x", "y"]);
    expect(compareHref(["x", "y"])).toBe("/universe/compare?ids=x,y");
  });
  it("keeps the reader's order and rejects speculative or unknown robots", () => {
    const cols = resolveColumns([A, B, C], ["arm-b", "concept-x", "nope"]);
    expect(cols.map((c) => (c.kind === "profile" ? c.slug : `${c.slug}:${c.reason}`))).toEqual([
      "arm-b",
      "concept-x:speculative",
      "nope:not_found",
    ]);
  });
  it("builds factual rows, marks differences, and keeps limitations", () => {
    const rows = buildRows(resolveColumns([A, B], ["arm-a", "arm-b"]));
    const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(byKey["claim:payload_kg"]!.label).toBe("Payload");
    expect(differs(byKey["claim:payload_kg"]!)).toBe(false);
    expect(differs(byKey["claim:limitation"]!)).toBe(true);
    expect(byKey["claim:limitation"]!.alwaysShow).toBe(true);
    expect(byKey["maker"]!.cells.map((c) => c?.text)).toEqual(["Maker", "Maker"]);
  });
  it("does not hide a disputed value beside the same value nobody contests (EVD-07)", () => {
    const D = robot("arm-d", { claims: [claim("payload_kg", "10", { unit: "kg", disputed: true })] });
    const row = buildRows(resolveColumns([A, D], ["arm-a", "arm-d"])).find((r) => r.key === "claim:payload_kg");
    expect(row?.cells[1]?.text).toBe("Allegation, disputed: 10 kg [MD]");
    expect(row && differs(row)).toBe(true);
  });
  it("shows autonomy per use, and only when a robot has been assessed", () => {
    const assessed = robot("arm-c", {
      autonomy: [
        {
          id: "x", mode: "teleoperated", context: "civil", contextLabel: null, domain: null, supervision: "teleoperation",
          teleoperationDisclosed: true, demonstrationOnly: true, rationale: "", claimIds: [],
        },
      ],
    });
    const row = buildRows(resolveColumns([A, assessed], ["arm-a", "arm-c"])).find((r) => r.key === "autonomy");
    expect(row?.alwaysShow).toBe(true);
    expect(row?.cells.map((c) => c?.text)).toEqual([
      "",
      "Civil use: Teleoperated; A person controls it from elsewhere; Teleoperation reported; Demonstration only",
    ]);
    expect(buildRows(resolveColumns([A, B], ["arm-a", "arm-b"])).some((r) => r.key === "autonomy")).toBe(false);
  });
  it("leaves safety standards out, so a gap in our record never reads as a shortfall", () => {
    const S = robot("arm-s", { claims: [claim("safety_standard", "The maker names a standard"), claim("mass_kg", "30")] });
    const keys = buildRows(resolveColumns([A, S], ["arm-a", "arm-s"])).map((r) => r.key);
    expect(keys).toContain("claim:mass_kg");
    expect(keys).not.toContain("claim:safety_standard");
  });
  it("has no total, score or ranking row", () => {
    const keys = buildRows(resolveColumns([A, B], ["arm-a", "arm-b"]))
      .map((r) => `${r.key} ${r.label}`)
      .join(" ");
    expect(keys).not.toMatch(/total|score|rank|winner|danger|threat/i);
  });
});

describe("compare evidence", () => {
  it("treats the same value with different evidence as a difference", () => {
    const X = robot("x", {
      claims: [claim("payload_kg", "10", { unit: "kg", evidenceClass: "MD" })],
    });
    const Y = robot("y", {
      claims: [claim("payload_kg", "10", { unit: "kg", evidenceClass: "PR" })],
    });
    const row = buildRows(resolveColumns([X, Y], ["x", "y"])).find(
      (r) => r.key === "claim:payload_kg",
    )!;
    expect(differs(row)).toBe(true);
  });
});

describe("conflicting values (CAT-05)", () => {
  it("marks the cell of the robot whose values differ, and keeps every value", () => {
    const row = buildRows(
      resolveColumns(
        [
          robot("a", { claims: [claim("payload_kg", "14 kg"), claim("payload_kg", "20 kg")] }),
          robot("b", { claims: [claim("payload_kg", "14 kg")] }),
        ],
        ["a", "b"],
      ),
    ).find((r) => r.key === "claim:payload_kg");
    expect(row?.cells.map((c) => c?.conflict)).toEqual([true, false]);
    expect(row?.cells[0]?.claims).toHaveLength(2);
  });
});
