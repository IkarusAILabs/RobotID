import { describe, expect, it } from "vitest";
import { parseEvidenceProfiles } from "./evidence-profiles";

describe("parseEvidenceProfiles", () => {
  it("returns an empty list for non-array input", () => {
    expect(parseEvidenceProfiles(null)).toEqual([]);
    expect(parseEvidenceProfiles({})).toEqual([]);
  });

  it("maps known columns and tolerates missing ones", () => {
    expect(
      parseEvidenceProfiles([
        { slug: "a", name: "Robot A", maturity: "existing", last_verified_at: "2026-11-02T10:00:00Z" },
        { slug: "b", display_name: "Robot B", maturity: "unknown" },
        { slug: "c" },
        { name: "no slug" },
      ]),
    ).toEqual([
      { slug: "a", name: "Robot A", maturity: "existing", lastVerified: "2026-11-02" },
      { slug: "b", name: "Robot B", maturity: null, lastVerified: null },
      { slug: "c", name: "c", maturity: null, lastVerified: null },
    ]);
  });
});

describe("parseEvidenceProfiles with published snapshots", () => {
  it("reads the maturity label and last-verified date from snapshot_json", () => {
    expect(
      parseEvidenceProfiles([
        {
          slug: "atlas-x",
          canonical_name: "Atlas X",
          snapshot_json: {
            entity: { slug: "atlas-x", canonical_name: "Atlas X", maturity_label: "emerging" },
            claims: [
              {
                id: "c1",
                property: "payload_kg",
                value_raw_text: "12 kg",
                evidence_class: "MD",
                last_verified_at: "2026-12-01T09:00:00Z",
                references: [{ quote_verbatim: "payload of 12 kg", fetch_mode: "full" }],
              },
            ],
          },
        },
      ]),
    ).toEqual([{ slug: "atlas-x", name: "Atlas X", maturity: "emerging", lastVerified: "2026-12-01" }]);
  });
});
