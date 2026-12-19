import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./supabase/public", () => ({ createSupabasePublicClient: () => null }));

const { formatDay, loadCorrections, parseCorrections, withdrawalFor } = await import("./corrections");

describe("corrections log", () => {
  it("parses rows, drops malformed ones and sorts newest first", () => {
    const entries = parseCorrections([
      { id: "a", kind: "correction", slug: "spot", name: "Spot", summary: "Payload was wrong.", corrected_version_no: 1, new_version_no: 2, logged_at: "2026-12-01T10:00:00Z" },
      { id: "b", kind: "withdrawal", slug: "dup", name: "Dup", summary: "Duplicate profile.", corrected_version_no: 1, new_version_no: null, logged_at: "2026-12-05T10:00:00Z" },
      { id: "c", kind: "rumour", summary: "x" },
      "nonsense",
    ]);
    expect(entries.map((e) => e.id)).toEqual(["b", "a"]);
    expect(entries[1]).toMatchObject({ kind: "correction", correctedVersionNo: 1, newVersionNo: 2, loggedOn: "2026-12-01" });
  });

  it("is empty for anything that is not a list", () => {
    expect(parseCorrections(null)).toEqual([]);
  });

  it("says when the site has no database", async () => {
    expect(await loadCorrections()).toEqual({ kind: "not_configured" });
  });

  it("formats days in British English", () => {
    expect(formatDay("2026-12-01")).toBe("1 December 2026");
    expect(formatDay(null)).toBeNull();
  });

  it("finds the latest withdrawal of a profile, and nothing for a correction or another profile", () => {
    const entries = parseCorrections([
      { id: "a", kind: "correction", slug: "spot", name: "Spot", summary: "Payload was wrong.", corrected_version_no: 1, new_version_no: 2, logged_at: "2026-12-01T10:00:00Z" },
      { id: "b", kind: "withdrawal", slug: "dup", name: "Dup", summary: "Duplicate profile.", corrected_version_no: 1, new_version_no: null, logged_at: "2026-12-05T10:00:00Z" },
      { id: "c", kind: "withdrawal", slug: "dup", name: "Dup", summary: "Withdrawn again.", corrected_version_no: 2, new_version_no: null, logged_at: "2026-12-09T10:00:00Z" },
    ]);
    expect(withdrawalFor(entries, "dup")?.summary).toBe("Withdrawn again.");
    expect(withdrawalFor(entries, "spot")).toBeNull();
    expect(withdrawalFor(entries, "other")).toBeNull();
  });
});
