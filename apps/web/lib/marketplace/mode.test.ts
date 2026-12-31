import { describe, expect, it } from "vitest";
import { modeErrorMessage, parseMarketplaceAdmin, parseModeInput } from "./mode";

describe("the marketplace switch", () => {
  it("reads the three modes and nothing else", () => {
    expect(parseMarketplaceAdmin({ mode: "off", reason: "Because", changed_at: "2027-01-01T00:00:00Z" })).toEqual({
      mode: "off",
      reason: "Because",
      changedAt: "2027-01-01T00:00:00Z",
    });
    expect(parseMarketplaceAdmin({ mode: "preview" })).toEqual({ mode: "preview", reason: "", changedAt: null });
    for (const odd of [null, undefined, "off", {}, { mode: "open" }]) expect(parseMarketplaceAdmin(odd)).toBeNull();
  });

  it("offers off and preview, never on, and needs a reason", () => {
    expect(parseModeInput({ mode: "preview", reason: "  Trying it out  " })).toEqual({
      ok: true,
      mode: "preview",
      reason: "Trying it out",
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

  it("explains refusals without repeating the database's wording", () => {
    expect(modeErrorMessage({ message: "mfa_required: admin actions need a session verified with MFA (aal2)" })).toContain(
      "authenticator",
    );
    expect(modeErrorMessage({ message: "not_ready: x" })).toBe("The marketplace cannot be opened to everyone yet.");
    expect(modeErrorMessage(new Error("relation does not exist"))).toBe("The change was not saved. Please try again.");
    expect(modeErrorMessage(null)).toBe("The change was not saved. Please try again.");
  });
});
