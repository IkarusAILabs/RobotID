import { describe, expect, it } from "vitest";
import { approvableClaimIds, bulkImportMessage, notYetImported } from "./bulk";
import { PREPARED_PROFILES } from "./prepared-profiles";

describe("notYetImported", () => {
  it("leaves out prepared profiles whose web address is already used", () => {
    const all = notYetImported(PREPARED_PROFILES, []);
    expect(all).toHaveLength(PREPARED_PROFILES.length);
    const rest = notYetImported(PREPARED_PROFILES, ["spot", "unrelated"]);
    expect(rest.map((p) => p.entity.slug)).not.toContain("spot");
    expect(rest).toHaveLength(PREPARED_PROFILES.length - 1);
  });
});

describe("bulkImportMessage", () => {
  it("names what was imported and why the rest was not", () => {
    const message = bulkImportMessage([
      { name: "Spot", ok: true },
      { name: "ANYmal", ok: false, reason: "the page has changed" },
      { name: "Go2", ok: true },
    ]);
    expect(message).toContain("Imported 2 of 3 as drafts: Spot, Go2.");
    expect(message).toContain("Not imported: ANYmal (the page has changed).");
  });

  it("says so when nothing was imported", () => {
    expect(bulkImportMessage([{ name: "G1", ok: false, reason: "x" }])).toMatch(/^Nothing was imported\./);
  });
});

describe("approvableClaimIds", () => {
  it("keeps only claims waiting for review that the reviewer did not write", () => {
    expect(
      approvableClaimIds([
        { id: "a", status: "proposed", written_by_me: false },
        { id: "b", status: "proposed", written_by_me: true },
        { id: "c", status: "approved", written_by_me: false },
        { id: "d", status: "proposed", written_by_me: null },
        { id: "e", status: "rejected" },
      ]),
    ).toEqual(["a", "d"]);
  });
});
