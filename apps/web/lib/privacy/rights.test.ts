import { describe, expect, it } from "vitest";
import {
  complaintFailure,
  deleteFailureMessage,
  exportFilename,
  isDeleteConfirmed,
  parseReference,
  rightsRequestFailure,
  validateRightsRequest,
  validateComplaint,
} from "./rights";

describe("account deletion", () => {
  it("needs DELETE typed out", () => {
    expect(isDeleteConfirmed("DELETE")).toBe(true);
    expect(isDeleteConfirmed("  delete ")).toBe(true);
    expect(isDeleteConfirmed("DELET")).toBe(false);
    expect(isDeleteConfirmed(null)).toBe(false);
  });

  it("explains refusals", () => {
    expect(deleteFailureMessage({ message: "staff_accounts_are_offboarded_by_admins" })).toMatch(/admin/);
    expect(deleteFailureMessage({ message: "former_staff_account: an admin" })).toMatch(/Ask us to erase/);
    expect(deleteFailureMessage({ message: "account_not_active" })).toMatch(/already being deleted/);
    expect(deleteFailureMessage(new Error("x"))).toMatch(/try again/);
  });
});

describe("export", () => {
  it("names the file by date", () => {
    expect(exportFilename(new Date("2026-12-14T23:30:00Z"))).toBe("my-data-2026-12-14.json");
  });
});

describe("rights requests", () => {
  it("asks for words only where they are needed", () => {
    expect(validateRightsRequest({ kind: "access", details: "", contactEmail: "a@b.co" })).toEqual({});
    expect(validateRightsRequest({ kind: "objection", details: "", contactEmail: "" })).toHaveProperty("request-details");
    expect(validateRightsRequest({ kind: "", details: "", contactEmail: "" })).toHaveProperty("request-kind");
    expect(validateRightsRequest({ kind: "access", details: "", contactEmail: "nope" })).toHaveProperty("request-email");
  });

  it("asks a visitor for an address, and repeats no database text", () => {
    expect(rightsRequestFailure({ message: "contact_email_required" })).toMatchObject({ status: "invalid" });
    expect(rightsRequestFailure({ message: "relation account.secret" })).toEqual({
      status: "error",
      message: "We couldn't send your request just now. Please try again later.",
    });
  });
});

describe("complaints", () => {
  it("validates the details and the optional email", () => {
    expect(validateComplaint({ details: "Too short", contactEmail: "" })).toHaveProperty("complaint-details");
    expect(validateComplaint({ details: "x".repeat(4001), contactEmail: "" })).toHaveProperty("complaint-details");
    expect(validateComplaint({ details: "My data was not deleted on time.", contactEmail: "" })).toEqual({});
    expect(validateComplaint({ details: "My data was not deleted on time.", contactEmail: "me@example.com" })).toEqual({});
    expect(validateComplaint({ details: "My data was not deleted on time.", contactEmail: "not an email" })).toHaveProperty(
      "complaint-email",
    );
  });

  it("accepts only a well-formed reference", () => {
    expect(parseReference("DP-0123456789AB")).toBe("DP-0123456789AB");
    expect(parseReference("DP-123")).toBeNull();
    expect(parseReference(42)).toBeNull();
  });

  it("maps database errors", () => {
    expect(complaintFailure({ message: "rate_limited: x" })).toMatchObject({ status: "error" });
    expect(complaintFailure({ message: "invalid_contact_email" })).toMatchObject({ status: "invalid" });
    expect(complaintFailure({ message: "complaint_details_too_long" })).toMatchObject({ status: "invalid" });
  });
});
