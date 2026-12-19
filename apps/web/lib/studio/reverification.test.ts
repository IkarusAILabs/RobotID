import { describe, expect, it } from "vitest";
import { parseReverificationQueue } from "./reverification";

const row = {
  claim_id: "c1",
  entity_id: "e1",
  canonical_name: "Bot",
  entity_status: "published",
  property: "payload_kg",
  value_raw_text: "12 kg",
  unit: "kg",
  last_verified_at: "2025-11-01T10:00:00+00:00",
  reverify_due_at: "2026-11-01T10:00:00+00:00",
  overdue: true,
};

describe("parseReverificationQueue", () => {
  it("maps rows and totals", () => {
    const q = parseReverificationQueue({ within_days: 60, overdue: 1, due_soon: 0, items: [row] });
    expect(q).toEqual({
      withinDays: 60,
      overdue: 1,
      dueSoon: 0,
      items: [
        {
          claimId: "c1",
          entityId: "e1",
          entityName: "Bot",
          entityStatus: "published",
          property: "payload_kg",
          value: "12 kg",
          unit: "kg",
          lastVerified: "2025-11-01",
          due: "2026-11-01",
          overdue: true,
        },
      ],
    });
  });

  it("drops malformed rows and rejects malformed results", () => {
    const q = parseReverificationQueue({
      within_days: 60,
      overdue: 1,
      due_soon: 0,
      items: [{ claim_id: 1 }, { ...row, reverify_due_at: "soon" }],
    });
    expect(q?.items).toEqual([]);
    expect(parseReverificationQueue(null)).toBeNull();
    expect(parseReverificationQueue({ items: [] })).toBeNull();
  });
});
