import { describe, expect, it } from "vitest";
import {
  highestRole,
  isAdmin,
  parseGrantInput,
  parseStaffDirectory,
  parseStaffRoles,
  staffAdminErrorMessage,
} from "./staff";

describe("parseStaffRoles", () => {
  it("parses rows from my_staff_roles()", () => {
    const grants = parseStaffRoles([
      { role: "senior_editor", capabilities: ["policy_review", "bogus"], granted_at: "2026-12-11", mfa_verified: false },
    ]);
    expect(grants).toEqual([{ role: "senior_editor", capabilities: ["policy_review"] }]);
    expect(highestRole(grants)).toBe("senior_editor");
    expect(isAdmin(grants)).toBe(false);
  });

  it("treats empty, null and unknown shapes as no roles", () => {
    expect(parseStaffRoles([])).toEqual([]);
    expect(parseStaffRoles(null)).toEqual([]);
    expect(parseStaffRoles([{ role: "superuser" }])).toEqual([]);
    expect(parseStaffRoles("oops")).toEqual([]);
  });

  it("accepts a Postgres array literal for capabilities", () => {
    expect(parseStaffRoles({ role: "admin", capabilities: "{asset_review,policy_review}" })).toEqual([
      { role: "admin", capabilities: ["asset_review", "policy_review"] },
    ]);
  });
});

describe("parseStaffDirectory", () => {
  it("keeps valid rows", () => {
    const rows = parseStaffDirectory([
      {
        user_id: "5eed0000-0000-4000-8000-0000000a0004",
        email: "admin@robotid.test",
        role: "admin",
        capabilities: [],
        granted_at: "2026-12-11T00:00:00Z",
        granted_by: "5eed0000-0000-4000-8000-0000000a0004",
        mfa_enrolled: true,
      },
      { user_id: 1, role: "admin" },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: "admin@robotid.test", role: "admin", mfaEnrolled: true });
  });
});

describe("parseGrantInput", () => {
  it("validates email and role and de-duplicates capabilities", () => {
    expect(
      parseGrantInput({ email: " Ed@Example.com ", role: "editor", capabilities: ["asset_review", "asset_review", "x"] }),
    ).toEqual({ ok: true, email: "ed@example.com", role: "editor", capabilities: ["asset_review"] });
    const bad = parseGrantInput({ email: "", role: "root", capabilities: [] });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.fieldErrors).sort()).toEqual(["email", "role"]);
  });
});

describe("staffAdminErrorMessage", () => {
  it("maps database error prefixes to plain messages", () => {
    expect(staffAdminErrorMessage({ message: "mfa_required: admin actions need…" })).toMatch(/authenticator/);
    expect(staffAdminErrorMessage({ message: "self_grant_not_allowed: another admin…" })).toMatch(/own role/);
    expect(staffAdminErrorMessage({ message: "last_admin: at least one active admin must remain" })).toMatch(
      /at least one admin/,
    );
    expect(staffAdminErrorMessage({ message: "something else" })).toMatch(/not saved/);
    expect(staffAdminErrorMessage(null)).toMatch(/not saved/);
  });
});
