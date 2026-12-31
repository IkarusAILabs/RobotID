import { beforeEach, describe, expect, it } from "vitest";
import { isEmailCooldown, isRateLimited } from "./errors";
import {
  giveBackAuthenticatorCode,
  giveBackCodeEntry,
  giveBackCodeRequest,
  resetAuthLimits,
  takeAgeScreen,
  takeAuthenticatorCode,
  takeCodeEntry,
  takeCodeRequest,
} from "./limits";

const T = 1_000_000;
const MINUTE = 60_000;

describe("sign-in limits (SEC-11)", () => {
  beforeEach(() => resetAuthLimits());

  it("makes everyone wait a minute for a second code, with or without an account", () => {
    expect(takeCodeRequest("a", "x@example.test", T)).toBe("ok");
    expect(takeCodeRequest("a", "x@example.test", T + MINUTE)).toBe("same_address");
    expect(takeCodeRequest("a", "x@example.test", T + 61_000)).toBe("ok");
  });

  it("does not let one visitor block another from the same address", () => {
    expect(takeCodeRequest("a", "x@example.test", T)).toBe("ok");
    expect(takeCodeRequest("b", "x@example.test", T)).toBe("ok");
  });

  it("allows asking again at once when no code was sent", () => {
    takeCodeRequest("a", "x@example.test", T);
    giveBackCodeRequest("a", "x@example.test");
    expect(takeCodeRequest("a", "x@example.test", T)).toBe("ok");
  });

  it("stops one visitor trying many addresses, and nobody else", () => {
    for (let i = 0; i < 20; i += 1) expect(takeCodeRequest("a", `${i}@example.test`, T)).toBe("ok");
    expect(takeCodeRequest("a", "new@example.test", T)).toBe("too_many");
    expect(takeCodeRequest("b", "new@example.test", T)).toBe("ok");
    expect(takeCodeRequest("a", "new@example.test", T + 10 * MINUTE)).toBe("ok");
  });

  it("counts wrong codes only", () => {
    for (let i = 0; i < 50; i += 1) {
      expect(takeCodeEntry("a", T)).toBe(true);
      giveBackCodeEntry("a");
      expect(takeAuthenticatorCode("staff", T)).toBe(true);
      giveBackAuthenticatorCode("staff");
    }
    for (let i = 0; i < 20; i += 1) expect(takeCodeEntry("a", T)).toBe(true);
    expect(takeCodeEntry("a", T)).toBe(false);
    for (let i = 0; i < 10; i += 1) expect(takeAuthenticatorCode("staff", T)).toBe(true);
    expect(takeAuthenticatorCode("staff", T)).toBe(false);
  });

  it("does not lump together visitors it cannot tell apart", () => {
    for (let i = 0; i < 50; i += 1) {
      expect(takeCodeRequest(null, `${i}@example.test`, T)).toBe("ok");
      expect(takeCodeEntry(null, T)).toBe(true);
      expect(takeAgeScreen(null, T)).toBe(true);
    }
  });

  it("tells the per-address email wait from other limits", () => {
    expect(isEmailCooldown({ status: 429, code: "over_email_send_rate_limit" })).toBe(true);
    expect(isEmailCooldown({ status: 429, code: "over_request_rate_limit" })).toBe(false);
    expect(isEmailCooldown(null)).toBe(false);
    expect(isRateLimited({ status: 429 })).toBe(true);
  });
});
