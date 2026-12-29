import { describe, expect, it } from "vitest";
import type { CorrectionEntry } from "./corrections";
import { changesByMonth, coverage, monthName, parseChanges, recentUpkeep, statusBoard, type PublishedChange } from "./observatory";
import type { ProfileSnapshot } from "./profile/snapshot";

const change = (over: Partial<PublishedChange>): PublishedChange => ({
  slug: "arm",
  name: "Arm",
  version_no: 1,
  published_at: "2026-12-05T10:00:00+00:00",
  claims_total: 4,
  claims_added: 4,
  claims_rechecked: 0,
  claims_retired: 0,
  status_from: null,
  status_to: "Pilot",
  ...over,
});

const profile = (over: Partial<ProfileSnapshot>) =>
  ({ slug: "arm", name: "Arm", categories: [], claims: [], deploymentStatusCode: null, ...over }) as unknown as ProfileSnapshot;

describe("changes by month", () => {
  const log = [{ kind: "withdrawal", loggedOn: "2026-10-02" }] as unknown as CorrectionEntry[];
  const months = changesByMonth(
    [
      change({}),
      change({ version_no: 2, published_at: "2026-12-20T10:00:00+00:00", claims_added: 1, claims_rechecked: 2, claims_retired: 1, status_from: "Pilot", status_to: "Discontinued" }),
      change({ version_no: 3, published_at: "2026-12-21T10:00:00+00:00", claims_added: 0, status_from: "Discontinued", status_to: "Discontinued" }),
    ],
    log,
    "2027-01-03",
  );

  it("starts with the current month, even when nothing changed, and skips quiet earlier months", () => {
    expect(months.map((m) => m.month)).toEqual(["2027-01", "2026-12", "2026-10"]);
    expect(months[0]).toMatchObject({ newProfiles: [], updates: [], corrections: 0 });
    expect(months[2]).toMatchObject({ withdrawals: 1, corrections: 0 });
    expect(monthName("2026-12")).toBe("December 2026");
  });

  it("does not count a new profile's first claims as added, and shows decline as well as growth", () => {
    const december = months[1];
    expect(december?.newProfiles).toHaveLength(1);
    expect(december).toMatchObject({ added: 1, rechecked: 2, retired: 1 });
    expect(december?.statusChanges).toEqual([{ slug: "arm", name: "Arm", from: "Pilot", to: "Discontinued" }]);
  });

  it("refuses data it does not recognise rather than reporting no changes", () => {
    expect(parseChanges([change({})])).toHaveLength(1);
    expect(parseChanges([{ slug: "arm" }])).toBeNull();
    expect(parseChanges(null)).toBeNull();
  });
});

describe("recent upkeep on the home page", () => {
  const entry = (over: Partial<CorrectionEntry>): CorrectionEntry => ({
    id: "c1",
    kind: "correction",
    slug: "arm",
    name: "Arm",
    summary: "The payload was wrong.",
    correctedVersionNo: 2,
    newVersionNo: 3,
    loggedOn: "2026-12-21",
    ...over,
  });
  const changes = [
    change({}),
    change({ version_no: 2, published_at: "2026-12-20T10:00:00+00:00", claims_added: 1, claims_rechecked: 2 }),
    change({ version_no: 3, published_at: "2026-12-21T10:00:00+00:00", claims_added: 0 }),
  ];

  it("lists updates and corrections newest first, a correcting update once, and no new profiles", () => {
    expect(recentUpkeep(changes, [entry({})], 5)).toEqual([
      { key: "c1", day: "2026-12-21", slug: "arm", name: "Arm", text: "Corrected: The payload was wrong." },
      { key: "arm@2", day: "2026-12-20", slug: "arm", name: "Arm", text: "Updated to version 2: 2 claims checked again, 1 claim added." },
    ]);
  });

  it("does not link a withdrawn profile, keeps to the limit, and says nothing when nothing happened", () => {
    const withdrawn = entry({ id: "w1", kind: "withdrawal", name: "Old", summary: "Wrong robot.", newVersionNo: null, loggedOn: "2026-12-22" });
    expect(recentUpkeep(changes, [withdrawn], 1)).toEqual([
      { key: "w1", day: "2026-12-22", slug: null, name: "Old", text: "Withdrawn: Wrong robot." },
    ]);
    expect(recentUpkeep([change({})], [], 5)).toEqual([]);
  });
});

describe("status board and coverage", () => {
  const profiles = [
    profile({ deploymentStatusCode: "pilot", categories: ["humanoid"] }),
    profile({ slug: "old", name: "Old", deploymentStatusCode: "discontinued" }),
  ];

  it("puts every profile in exactly one column, with the unusual statuses last", () => {
    const board = statusBoard(profiles);
    expect(board.map((c) => [c.key, c.profiles.length])).toEqual([
      ["research", 0],
      ["experimental", 1],
      ["commercial", 0],
      ["operational", 0],
      ["other", 1],
    ]);
    expect(statusBoard([])).toHaveLength(4);
  });

  it("counts empty categories and overdue claims with their denominators", () => {
    const claims = ["2026-01-01", "2027-06-01", null].map((reverifyDue) => ({ evidenceClass: "MD", reverifyDue }));
    const c = coverage([profile({ categories: ["humanoid"], claims: claims as unknown as ProfileSnapshot["claims"] })], "2026-12-22");
    expect(c).toMatchObject({ profiles: 1, claims: 3, unplaced: [], overdue: 1, dated: 2 });
    expect(c.categories.find((k) => k.code === "humanoid")?.count).toBe(1);
    expect(c.emptyCategories).toBe(c.categories.length - 1);
    expect(coverage([profile({})], "2026-12-22").unplaced).toEqual([{ slug: "arm", name: "Arm" }]);
  });

  it("lists each measurement whose published values differ (CAT-05)", () => {
    const claims = ["12 kg", "15 kg"].map((value) => ({ property: "payload_kg", value, unit: "kg", evidenceClass: "MD", reverifyDue: null }));
    const c = coverage([profile({ claims: claims as unknown as ProfileSnapshot["claims"] })], "2026-12-22");
    expect(c.conflicts).toEqual([{ slug: "arm", name: "Arm", property: "payload_kg", label: "Payload" }]);
    expect(coverage([profile({})], "2026-12-22").conflicts).toEqual([]);
  });
});
