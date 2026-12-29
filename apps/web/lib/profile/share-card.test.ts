import { describe, expect, it } from "vitest";
import { cardAlt, cardPath, shareCard } from "./share-card";
import type { ProfileSnapshot } from "./snapshot";

const profile = (over: Partial<ProfileSnapshot> = {}): ProfileSnapshot =>
  ({
    slug: "arm",
    name: "Arm",
    maturity: "existing",
    deploymentStatus: "Commercially available",
    deploymentStatusDiscontinued: false,
    nonAffiliationName: "Maker Ltd",
    lastVerified: "2026-12-03",
    claims: [{}, {}],
    ...over,
  }) as ProfileSnapshot;

describe("share card (CAT-15)", () => {
  it("carries the maturity label and the non-affiliation note, in the image and in words", () => {
    const card = shareCard(profile());
    expect(card).toMatchObject({ maturityLabel: "Existing", evidence: "2 sourced claims, last checked 3 December 2026" });
    const alt = cardAlt(card);
    expect(alt).toContain("Maturity: Existing. Deployment status: Commercially available.");
    expect(alt).toContain("Not affiliated with, endorsed by or sponsored by Maker Ltd.");
  });

  it("says so when a robot is discontinued or has no label, and never drops the note", () => {
    expect(shareCard(profile({ deploymentStatusDiscontinued: true })).maturityLabel).toBe("Existing, discontinued");
    const bare = shareCard(profile({ maturity: null, deploymentStatus: null, nonAffiliationName: null, lastVerified: null }));
    expect(bare).toMatchObject({ maturityLabel: "Not established", evidence: "2 sourced claims" });
    expect(cardAlt(bare)).toContain("Not affiliated with, endorsed by or sponsored by the maker.");
    expect(cardAlt(bare)).not.toContain("Deployment status");
  });

  it("does not double the full stop of a maker's name", () => {
    expect(shareCard(profile({ nonAffiliationName: "Maker Inc." })).nonAffiliation).toMatch(/ Maker Inc\.$/);
  });

  it("gives each published version its own address", () => {
    expect(cardPath("arm", 2)).toBe("/universe/arm/card?v=2");
    expect(cardPath("arm", null)).toBe("/universe/arm/card");
  });
});
