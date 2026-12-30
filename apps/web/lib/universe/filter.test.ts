import { describe, expect, it } from "vitest";
import type { ProfileClaim, ProfileSnapshot } from "../profile/snapshot";
import { categoryByCode } from "./categories";
import {
  EMPTY_FILTER,
  filterProfiles,
  isEmptyFilter,
  parseFilter,
  serializeFilter,
  statusOptions,
} from "./filter";

const industrialGroup = categoryByCode("industrial")!.taskGroups[0]!;

const claim = (over: Partial<ProfileClaim> = {}): ProfileClaim =>
  ({
    id: "c",
    property: "payload",
    value: "10",
    unit: "kg",
    evidenceClass: "MD",
    confidence: "high",
    unverified: false,
    disputed: false,
    inference: false,
    lastVerified: null,
    taskGroup: null,
    ...over,
  }) as ProfileClaim;

const robot = (over: Partial<ProfileSnapshot>): ProfileSnapshot =>
  ({
    slug: "r",
    name: "Robot",
    modelLine: null,
    deploymentStatus: null,
    deploymentStatusCode: null,
    deploymentStatusDiscontinued: false,
    categories: [],
    bodyForm: null,
    twoDOnly: false,
    contentNote: null,
    autonomy: [],
    deploymentEvidencedOn: null,
    maturity: "existing",
    summary: null,
    nonAffiliationName: null,
    lastVerified: null,
    claims: [],
    ...over,
  }) as ProfileSnapshot;

const PROFILES = [
  robot({
    slug: "zeta",
    name: "Zeta Arm",
    nonAffiliationName: "Acme Robotics",
    deploymentStatus: "Commercially available",
    deploymentStatusCode: "commercially_available",
    claims: [claim({ evidenceClass: "IV", taskGroup: industrialGroup })],
  }),
  robot({
    slug: "alpha",
    name: "Álpha Walker",
    maturity: "emerging",
    deploymentStatus: "Pilot",
    deploymentStatusCode: "pilot",
    claims: [claim()],
  }),
];

describe("universe search and filters", () => {
  it("sorts by name only and returns everything for an empty filter", () => {
    expect(filterProfiles(PROFILES, EMPTY_FILTER).map((p) => p.slug)).toEqual(["alpha", "zeta"]);
  });
  it("searches name and maker, ignoring case and accents, all terms required", () => {
    expect(filterProfiles(PROFILES, { ...EMPTY_FILTER, q: "alpha" }).map((p) => p.slug)).toEqual([
      "alpha",
    ]);
    expect(filterProfiles(PROFILES, { ...EMPTY_FILTER, q: "acme arm" }).map((p) => p.slug)).toEqual(
      ["zeta"],
    );
    expect(filterProfiles(PROFILES, { ...EMPTY_FILTER, q: "acme walker" })).toEqual([]);
  });
  it("filters by category, maturity, status and evidence class", () => {
    const one = (f: Partial<typeof EMPTY_FILTER>) =>
      filterProfiles(PROFILES, { ...EMPTY_FILTER, ...f }).map((p) => p.slug);
    expect(one({ category: "industrial" })).toEqual(["zeta"]);
    expect(one({ maturity: "emerging" })).toEqual(["alpha"]);
    expect(one({ status: "pilot" })).toEqual(["alpha"]);
    expect(one({ evidence: "IV" })).toEqual(["zeta"]);
  });
  it("offers only statuses that occur, by label", () => {
    expect(statusOptions(PROFILES)).toEqual([
      { code: "commercially_available", label: "Commercially available" },
      { code: "pilot", label: "Pilot" },
    ]);
  });
  it("round-trips the filter through the URL and drops unknown values", () => {
    const f = {
      q: "arm",
      category: "industrial" as const,
      maturity: "existing" as const,
      status: "pilot",
      evidence: "IV" as const,
    };
    expect(parseFilter(new URLSearchParams(serializeFilter(f).slice(1)))).toEqual(f);
    expect(
      parseFilter(
        new URLSearchParams("category=weapons&maturity=deadly&evidence=XX&status=DROP TABLE"),
      ),
    ).toEqual(EMPTY_FILTER);
    expect(serializeFilter(EMPTY_FILTER)).toBe("");
    expect(isEmptyFilter(EMPTY_FILTER)).toBe(true);
  });
  it("has no ranking or danger vocabulary in its options", () => {
    expect(JSON.stringify(EMPTY_FILTER)).not.toMatch(/danger|threat|risk|rank|score/i);
  });
});
