import { describe, expect, it } from "vitest";
import { parseErrorReports } from "./reports";

describe("error reports in the Studio", () => {
  it("keeps well-formed reports and drops the rest", () => {
    const reports = parseErrorReports([
      { id: "1", status: "new", body: "The payload is wrong.", created_at: "2026-12-11T09:00:00Z", signed_in: false, entity_name: "Spot" },
      { id: "2", status: "lost", body: "x", created_at: "2026-12-11T09:00:00Z" },
    ]);
    expect(reports).toHaveLength(1);
    expect(reports[0]?.entity_name).toBe("Spot");
    expect(parseErrorReports(null)).toEqual([]);
  });
});
