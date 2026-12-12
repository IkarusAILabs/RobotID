import { describe, expect, it } from "vitest";
import { buildSignUpMetadata, isTicked, parseEmail, parseOtpCode, parseSignUpDetails } from "./validation";

describe("parseSignUpDetails (consent validation)", () => {
  it("requires the terms-and-privacy box to be ticked", () => {
    const result = parseSignUpDetails({ email: "a@example.com", terms: null });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors.terms).toMatch(/Agree to the terms/);
  });

  it("accepts a ticked box and normalises the email", () => {
    expect(parseSignUpDetails({ email: " A@Example.COM ", terms: "yes" })).toEqual({ ok: true, email: "a@example.com" });
  });

  it("reports both errors at once", () => {
    const result = parseSignUpDetails({ email: "nope", terms: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.email).toBeDefined();
      expect(result.fieldErrors.terms).toBeDefined();
    }
  });

  it("treats only real checkbox values as ticked", () => {
    expect(isTicked("on")).toBe(true);
    expect(isTicked("yes")).toBe(true);
    expect(isTicked("no")).toBe(false);
    expect(isTicked(null)).toBe(false);
    expect(isTicked(undefined)).toBe(false);
  });
});

describe("buildSignUpMetadata", () => {
  it("sends only the keys the database accepts", () => {
    const meta = buildSignUpMetadata("3f2504e0-4f89-41d3-9a0c-0305e82c3301");
    expect(meta).toEqual({
      age_screen_id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      consents: { terms_and_privacy: true, analytics: true },
    });
    const allowed = ["terms_and_privacy", "retrieval_reminders", "learning_gain_study", "analytics"];
    for (const key of Object.keys(meta.consents)) expect(allowed).toContain(key);
    expect(JSON.stringify(meta)).not.toMatch(/date|dob|birth/i);
  });
});

describe("parseEmail and parseOtpCode", () => {
  it("validates emails", () => {
    expect(parseEmail("")).toMatchObject({ ok: false });
    expect(parseEmail("x@y")).toMatchObject({ ok: false });
    expect(parseEmail("learner@robotid.test")).toEqual({ ok: true, email: "learner@robotid.test" });
  });

  it("accepts six digits, ignoring spaces and hyphens", () => {
    expect(parseOtpCode("123456")).toEqual({ ok: true, code: "123456" });
    expect(parseOtpCode("123 456")).toEqual({ ok: true, code: "123456" });
    expect(parseOtpCode("123-456")).toEqual({ ok: true, code: "123456" });
    expect(parseOtpCode("12345")).toMatchObject({ ok: false });
    expect(parseOtpCode("abcdef")).toMatchObject({ ok: false });
    expect(parseOtpCode(null)).toMatchObject({ ok: false });
  });
});
