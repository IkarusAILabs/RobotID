import { describe, expect, it } from "vitest";
import { DEFAULT_AFTER_SIGN_IN, mfaPathFor, sanitizeNextPath, signInPathFor } from "./redirect";

describe("sanitizeNextPath", () => {
  it("keeps same-origin relative paths with query and hash", () => {
    expect(sanitizeNextPath("/profile")).toBe("/profile");
    expect(sanitizeNextPath("/studio/admin/roles?tab=1#x")).toBe("/studio/admin/roles?tab=1#x");
    expect(sanitizeNextPath("  /universe  ")).toBe("/universe");
  });

  it.each([
    ["absolute URL", "https://evil.example/profile"],
    ["protocol-relative", "//evil.example"],
    ["backslash variant", "/\\evil.example"],
    ["backslash later in the path", "/a\\..\\evil"],
    ["javascript scheme", "javascript:alert(1)"],
    ["relative without slash", "profile"],
    ["tab trick", "/\t/evil.example"],
    ["newline inside", "/pro\nfile"],
    ["empty", ""],
    ["auth path (loop)", "/auth/sign-in"],
    ["auth sign-out", "/auth/sign-out"],
    ["auth root", "/auth"],
    ["too long", `/${"a".repeat(600)}`],
  ])("rejects %s", (_label, value) => {
    expect(sanitizeNextPath(value)).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it("rejects non-strings and uses the given fallback", () => {
    expect(sanitizeNextPath(undefined)).toBe("/profile");
    expect(sanitizeNextPath(null, "/studio")).toBe("/studio");
    expect(sanitizeNextPath(42, "/studio")).toBe("/studio");
  });

  it("normalises dot segments without leaving the origin", () => {
    expect(sanitizeNextPath("/studio/../profile")).toBe("/profile");
    expect(sanitizeNextPath("/../../etc")).toBe("/etc");
  });

  it("keeps encoded slashes encoded (still a local path)", () => {
    expect(sanitizeNextPath("/%2F%2Fevil.example")).toBe("/%2F%2Fevil.example");
  });
});

describe("signInPathFor and mfaPathFor", () => {
  it("encodes the return path", () => {
    expect(signInPathFor("/studio?x=1")).toBe("/auth/sign-in?next=%2Fstudio%3Fx%3D1");
    expect(mfaPathFor("/studio/admin/roles")).toBe("/studio/mfa?next=%2Fstudio%2Fadmin%2Froles");
  });

  it("drops unsafe or circular return paths", () => {
    expect(signInPathFor("//evil.example")).toBe("/auth/sign-in");
    expect(mfaPathFor("/studio/mfa")).toBe("/studio/mfa");
  });
});
