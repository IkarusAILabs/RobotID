import { describe, expect, it } from "vitest";
import { ASSESSMENTS, modeErrorMessage, parseMarketplaceAdmin, parseModeInput, parseOpening } from "./mode";

describe("the marketplace switch", () => {
  it("reads the three modes and nothing else", () => {
    expect(parseMarketplaceAdmin({ mode: "off", reason: "Because", changed_at: "2027-01-01T00:00:00Z" })).toEqual({
      mode: "off",
      reason: "Because",
      changedAt: "2027-01-01T00:00:00Z",
      decision: null,
      opening: null,
    });
    expect(parseMarketplaceAdmin({ mode: "preview", decision: { scope: "team", at: "2027-01-02T00:00:00Z", reference: null } })).toEqual({
      mode: "preview",
      reason: "",
      changedAt: null,
      decision: { scope: "team", at: "2027-01-02T00:00:00Z", reference: "" },
      opening: null,
    });
    expect(parseMarketplaceAdmin({ mode: "preview", decision: { scope: "world" } })?.decision).toBeNull();
    for (const odd of [null, undefined, "off", {}, { mode: "open" }]) expect(parseMarketplaceAdmin(odd)).toBeNull();
  });

  it("says what can be counted of what opening needs", () => {
    const counts = { listings: 10, companies: 4, admins: 2, moderators: 1, reviewers: 0, retention_approved: true };
    expect(parseOpening(counts)?.map((s) => s.done)).toEqual([true, false, true, false, false, true]);
    expect(parseOpening({ ...counts, retention_approved: null })?.at(-1)).toMatchObject({ has: "no", done: false });
    for (const odd of [null, [], "x", {}, { ...counts, admins: "2" }]) expect(parseOpening(odd)).toBeNull();
  });

  it("offers off and preview, never on, and needs a reason", () => {
    expect(parseModeInput({ mode: "preview", reason: "  Trying it out  ", scope: "team", confirmed: ["impact"], reference: "x" })).toEqual({
      ok: true,
      mode: "preview",
      reason: "Trying it out",
      scope: "team",
      confirmed: [],
      reference: "",
    });
    expect(parseModeInput({ mode: "off", reason: "Closing it again", scope: "pilot" })).toEqual({
      ok: true,
      mode: "off",
      reason: "Closing it again",
      scope: null,
      confirmed: [],
      reference: "",
    });
    expect(parseModeInput({ mode: "on", reason: "Opening it now" })).toEqual({
      ok: false,
      fieldErrors: { mode: "Choose off or preview" },
    });
    expect(parseModeInput({ mode: "off", reason: "short" })).toEqual({
      ok: false,
      fieldErrors: { reason: "Give a reason of 10 to 500 characters" },
    });
  });

  it("opens the preview for outsiders only when everything is confirmed and recorded", () => {
    const all = Object.keys(ASSESSMENTS);
    const pilot = { mode: "preview", reason: "Two pilot companies", scope: "pilot", reference: "Decided by the owner, in the register" };
    expect(all).toHaveLength(9);
    expect(parseModeInput({ ...pilot, confirmed: all })).toMatchObject({ ok: true, scope: "pilot", confirmed: all });
    for (const missing of all) {
      const r = parseModeInput({ ...pilot, confirmed: all.filter((c) => c !== missing) });
      expect(r.ok ? null : Object.keys(r.fieldErrors)).toEqual(["confirmed"]);
    }
    const noReference = parseModeInput({ ...pilot, confirmed: all, reference: " here " });
    expect(noReference.ok ? null : Object.keys(noReference.fieldErrors)).toEqual(["reference"]);
    const noScope = parseModeInput({ ...pilot, scope: "everyone" });
    expect(noScope.ok ? null : Object.keys(noScope.fieldErrors)).toEqual(["scope"]);
  });

  it("explains refusals without repeating the database's wording", () => {
    expect(modeErrorMessage({ message: "mfa_required: admin actions need a session verified with MFA (aal2)" })).toContain(
      "authenticator",
    );
    expect(modeErrorMessage({ message: "not_ready: x" })).toBe("The marketplace cannot be opened to everyone yet.");
    expect(modeErrorMessage(new Error("relation does not exist"))).toBe("The change was not saved. Please try again.");
    expect(modeErrorMessage(null)).toBe("The change was not saved. Please try again.");
  });
});
