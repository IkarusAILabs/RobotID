import { describe, expect, it } from "vitest";
import { SIGNED_OUT_ACTIONS, accountActions, hasSessionCookie, parseAccountStatus } from "./account-nav";

describe("hasSessionCookie", () => {
  it("finds a Supabase session cookie, whole or in chunks", () => {
    expect(hasSessionCookie("sb-abcdef-auth-token=base64-xyz")).toBe(true);
    expect(hasSessionCookie("theme=dark; sb-abcdef-auth-token.0=base64-xyz; sb-abcdef-auth-token.1=rest")).toBe(true);
    expect(hasSessionCookie("a=1;sb-127-auth-token=v")).toBe(true);
  });

  it("ignores other cookies, empty values and the sign-in code verifier", () => {
    expect(hasSessionCookie("")).toBe(false);
    expect(hasSessionCookie("display=1; other=2")).toBe(false);
    expect(hasSessionCookie("sb-abcdef-auth-token=")).toBe(false);
    expect(hasSessionCookie("sb-abcdef-auth-token-code-verifier=xyz")).toBe(false);
    expect(hasSessionCookie("xsb-abcdef-auth-token=v")).toBe(false);
  });
});

describe("parseAccountStatus", () => {
  it("accepts only the expected shape", () => {
    expect(parseAccountStatus({ signedIn: true, staff: true })).toEqual({ signedIn: true, staff: true });
    expect(parseAccountStatus({ signedIn: false, staff: true })).toEqual({ signedIn: false, staff: false });
    expect(parseAccountStatus({ signedIn: "yes", staff: false })).toBeNull();
    expect(parseAccountStatus(null)).toBeNull();
  });
});

describe("accountActions", () => {
  it("offers sign-in and sign-up when signed out", () => {
    expect(accountActions({ signedIn: false, staff: false })).toBe(SIGNED_OUT_ACTIONS);
  });

  it("offers the profile when signed in, and the Studio only to staff", () => {
    expect(accountActions({ signedIn: true, staff: false }).map((i) => i.href)).toEqual(["/profile"]);
    expect(accountActions({ signedIn: true, staff: true }).map((i) => i.href)).toEqual(["/studio", "/profile"]);
  });
});
