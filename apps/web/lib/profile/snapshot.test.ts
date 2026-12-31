import { describe, expect, it } from "vitest";
import { evidenceMix, fetchModeLabel, parseClaim, parseProfileSnapshot } from "./snapshot";
import { propertyLabel } from "./properties";

const ref = (quote: string, extra: Record<string, unknown> = {}) => ({
  publisher: "Maker",
  title: "Data sheet",
  url: "https://example.test/sheet",
  retrieved_at: "2026-12-02T08:00:00Z",
  fetch_mode: "full",
  quote_verbatim: quote,
  ...extra,
});

const snapshot = {
  entity: {
    slug: "bot",
    canonical_name: "Bot",
    model: "B-1",
    variant: "Lab",
    deployment_status: "prototype",
    deployment_status_name: "Prototype",
    deployment_status_evidenced_on: "2026-06-01",
    maturity_label: "emerging",
    non_affiliation_name: "Maker Ltd",
    last_verified_at: null,
  },
  claims: [
    { id: "a", property: "payload_kg", value_raw_text: "12 kg", unit: "kg", evidence_class: "MD",
      confidence_band: "medium", last_verified_at: "2026-12-03T00:00:00Z",
      reverify_due_at: "2027-12-03T00:00:00Z", references: [ref("12 kg")] },
    { id: "b", property: "mass_kg", value_raw_text: "40 kg", evidence_class: "IV", confidence_band: "low",
      show_unverified_label: true, last_verified_at: "2026-11-20T00:00:00Z",
      reverify_due_at: "2027-11-20T00:00:00Z", references: [ref("40 kg")] },
    { id: "c", property: "height_m", value_raw_text: "1.2 m", evidence_class: "PR", references: [] },
    { id: "d", property: "broken", evidence_class: "ZZ", references: [ref("x")] },
  ],
};

describe("parseProfileSnapshot", () => {
  it("returns null for malformed snapshots", () => {
    expect(parseProfileSnapshot(null)).toBeNull();
    expect(parseProfileSnapshot({ claims: [] })).toBeNull();
  });

  it("maps the header and keeps only sourced, well-formed claims", () => {
    const p = parseProfileSnapshot(snapshot);
    expect(p).not.toBeNull();
    expect(p?.name).toBe("Bot");
    expect(p?.modelLine).toBe("B-1 · Lab");
    expect(p?.maturity).toBe("emerging");
    expect(p?.deploymentStatus).toBe("Prototype");
    expect(p?.nonAffiliationName).toBe("Maker Ltd");
    expect(p?.claims.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("uses the oldest claim check when the profile has no date of its own", () => {
    expect(parseProfileSnapshot(snapshot)?.lastVerified).toBe("2026-11-20");
  });

  it("reads each claim's re-verification date and the profile's earliest", () => {
    const p = parseProfileSnapshot(snapshot);
    expect(p?.claims.map((c) => c.reverifyDue)).toEqual(["2027-12-03", "2027-11-20"]);
    expect(p?.nextCheckDue).toBe("2027-11-20");
  });

  it("has no re-verification date for snapshots published before the schedule existed", () => {
    const old = { ...snapshot, claims: snapshot.claims.map((c) => ({ ...c, reverify_due_at: undefined })) };
    const p = parseProfileSnapshot(old);
    expect(p?.nextCheckDue).toBeNull();
    expect(p?.claims[0]?.reverifyDue).toBeNull();
  });

  it("reads the note for readers, and has none for versions without one", () => {
    expect(parseProfileSnapshot(snapshot)?.contentNote).toBeNull();
    expect(parseProfileSnapshot({ ...snapshot, content_note: " " })?.contentNote).toBeNull();
    expect(parseProfileSnapshot({ ...snapshot, content_note: "This page mentions an injury at work." })?.contentNote).toBe(
      "This page mentions an injury at work.",
    );
  });

  it("labels low-confidence claims as unverified", () => {
    const claims = parseProfileSnapshot(snapshot)?.claims ?? [];
    expect(claims.find((c) => c.id === "b")?.unverified).toBe(true);
    expect(claims.find((c) => c.id === "a")?.unverified).toBe(false);
  });

  it("drops source links that are not http(s)", () => {
    const p = parseProfileSnapshot({
      ...snapshot,
      claims: [{ ...snapshot.claims[0], references: [ref("12 kg", { url: "javascript:alert(1)" })] }],
    });
    expect(p?.claims[0]?.references[0]?.url).toBeNull();
  });
});

describe("evidenceMix and labels", () => {
  it("counts claims by evidence class in a fixed order", () => {
    const claims = parseProfileSnapshot(snapshot)?.claims ?? [];
    expect(evidenceMix(claims)).toEqual([
      { evidenceClass: "IV", count: 1 },
      { evidenceClass: "MD", count: 1 },
    ]);
  });

  it("carries what the other side says only for a disputed claim (EVD-07)", () => {
    const raw = {
      id: "c9",
      property: "limitation",
      value_raw_text: "Stopped without warning",
      evidence_class: "PR",
      qualifiers_json: { dispute_note: "The maker denies this." },
      references: [{ publisher: "News", title: "Report", url: "https://example.test/r", quote_verbatim: "stopped" }],
    };
    expect(parseClaim({ ...raw, is_allegation_disputed: true })).toMatchObject({ disputed: true, disputeNote: "The maker denies this." });
    const plain = parseClaim({ ...raw, is_allegation_disputed: false });
    expect(plain?.disputed).toBe(false);
    expect(plain?.disputeNote).toBeUndefined();
  });

  it("words fetch modes and property names for readers", () => {
    expect(fetchModeLabel("full")).toBe("read in full");
    expect(fetchModeLabel("snippet_only")).toBe("seen as search summary only");
    expect(fetchModeLabel("blocked")).toBe("not read in full");
    expect(propertyLabel("payload_kg")).toBe("Payload");
    expect(propertyLabel("arm_reach_m")).toBe("Arm reach m");
  });
});

describe("toBrowserProfile", () => {
  it("drops sources and the summary, keeps what cards, filters and Compare use", async () => {
    const { toBrowserProfile } = await import("./snapshot");
    const p = {
      slug: "a",
      name: "A",
      modelLine: null,
      deploymentStatus: "Pilot",
      deploymentStatusCode: "pilot",
      deploymentStatusDiscontinued: false,
      deploymentEvidencedOn: null,
      maturity: "existing" as const,
      summary: "Long summary",
      nonAffiliationName: "Maker",
      lastVerified: "2026-12-01",
      nextCheckDue: null,
      categories: [],
      bodyForm: null,
      twoDOnly: false,
      autonomy: [],
      contentNote: null,
      claims: [
        {
          id: "c1",
          property: "payload_kg",
          value: "10",
          unit: "kg",
          evidenceClass: "MD" as const,
          confidence: null,
          unverified: false,
          disputed: false,
          inference: false,
          lastVerified: null,
          reverifyDue: null,
          taskGroup: "logistics",
          capabilityStatus: null,
          capabilityClass: null,
          references: [{ quote: "a verbatim quote" } as never],
        },
      ],
    };
    const b = toBrowserProfile(p);
    expect(b.summary).toBeNull();
    expect(b.claims[0]!.references).toEqual([]);
    expect(b.claims[0]!.taskGroup).toBe("logistics");
    expect(b.claims[0]!.evidenceClass).toBe("MD");
    expect(JSON.stringify(b)).not.toContain("verbatim");
    expect(p.claims[0]!.references).toHaveLength(1);
  });
});
