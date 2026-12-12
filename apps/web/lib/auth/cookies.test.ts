import { describe, expect, it } from "vitest";
import {
  SIGN_UP_COOKIE_MAX_AGE,
  expiredCookieOptions,
  isUuid,
  nextCookieOptions,
  readAgeScreenId,
  signUpCookieOptions,
} from "./cookies";

describe("sign-up cookie options", () => {
  it("are HttpOnly, SameSite=Lax, path /auth, 30 minutes", () => {
    const options = signUpCookieOptions("production");
    expect(options).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/auth", maxAge: 1800 });
    expect(SIGN_UP_COOKIE_MAX_AGE).toBe(30 * 60);
  });

  it("are Secure in production only (local dev runs over http)", () => {
    expect(signUpCookieOptions("production").secure).toBe(true);
    expect(signUpCookieOptions("development").secure).toBe(false);
    expect(nextCookieOptions("production").secure).toBe(true);
  });

  it("expire with the same name and path", () => {
    const expired = expiredCookieOptions("production");
    expect(expired.maxAge).toBe(0);
    expect(expired.path).toBe("/auth");
  });
});

describe("readAgeScreenId", () => {
  it("accepts a UUID and lower-cases it", () => {
    expect(readAgeScreenId("3F2504E0-4F89-41D3-9A0C-0305E82C3301")).toBe("3f2504e0-4f89-41d3-9a0c-0305e82c3301");
  });

  it("rejects anything else", () => {
    expect(readAgeScreenId(undefined)).toBeNull();
    expect(readAgeScreenId("")).toBeNull();
    expect(readAgeScreenId("1990-01-01")).toBeNull();
    expect(readAgeScreenId("not-a-uuid")).toBeNull();
    expect(isUuid(123)).toBe(false);
  });
});
