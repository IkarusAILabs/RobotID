import { describe, expect, it, vi } from "vitest";
import {
  loadRegistrationMode,
  parseModeInput,
  parseRegistrationAdmin,
  parseRegistrationMode,
  registrationErrorMessage,
} from "./registration";

type Client = Parameters<typeof loadRegistrationMode>[0];
const client = (rpc: () => Promise<unknown>) => ({ rpc: vi.fn(rpc) }) as unknown as Client;

describe("registration mode", () => {
  it("reads the three modes and treats anything else as restricted", () => {
    expect(parseRegistrationMode("disabled")).toBe("disabled");
    expect(parseRegistrationMode("public")).toBe("public");
    for (const odd of [undefined, null, "", "open", "PUBLIC", 1, {}]) expect(parseRegistrationMode(odd)).toBe("restricted");
  });

  it("fails closed when the database cannot answer", async () => {
    expect(await loadRegistrationMode(client(async () => ({ data: "public", error: null })))).toBe("public");
    expect(await loadRegistrationMode(client(async () => ({ data: "public", error: { message: "x" } })))).toBe("restricted");
    expect(await loadRegistrationMode(client(async () => Promise.reject(new Error("offline"))))).toBe("restricted");
  });
});

describe("the admin screen", () => {
  it("reads invitations and skips rows it does not understand", () => {
    const parsed = parseRegistrationAdmin({
      mode: "restricted",
      reason: "Because",
      changed_at: "2027-01-01T00:00:00Z",
      invites: [
        { id: "1", email: "a@example.test", expires_at: "2027-01-10T00:00:00Z", expired: false },
        { id: "2" },
        null,
      ],
    });
    expect(parsed?.invites).toEqual([{ id: "1", email: "a@example.test", expiresAt: "2027-01-10T00:00:00Z", expired: false }]);
    expect(parseRegistrationAdmin({ mode: "open", invites: [] })).toBeNull();
    expect(parseRegistrationAdmin(null)).toBeNull();
  });

  it("needs a known mode and a reason", () => {
    expect(parseModeInput({ mode: "public", reason: "  All gates are closed  " })).toEqual({
      ok: true,
      mode: "public",
      reason: "All gates are closed",
    });
    expect(parseModeInput({ mode: "open", reason: "short" })).toEqual({
      ok: false,
      fieldErrors: { mode: expect.any(String), reason: expect.any(String) },
    });
  });

  it("explains database refusals and never repeats an unknown error", () => {
    expect(registrationErrorMessage({ message: "account_exists: that address already has an account" })).toContain(
      "already has an account",
    );
    expect(registrationErrorMessage({ message: "secret detail" })).toBe("The change was not saved. Please try again.");
  });
});
