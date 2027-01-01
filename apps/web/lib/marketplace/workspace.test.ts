import { COMPANY_ROLE_VALUES } from "@platform/content-schema";
import { describe, expect, it } from "vitest";
import { countryName, countryOptions } from "./countries";
import {
  COMPANY_ROLES,
  companyErrorMessage,
  describeEvent,
  parseCompanyInvitesAdmin,
  parseCompanyWorkspace,
  parseNewCompany,
  parseProfile,
  parseWorkspace,
} from "./workspace";

const reader = (values: Record<string, unknown>) => (name: string) => values[name] ?? null;
const PROFILE = { name: "Example Robotics", country: "GB", revision: "3" };

describe("reading the workspace", () => {
  it("uses the database's roles", () => {
    expect([...COMPANY_ROLES]).toEqual([...COMPANY_ROLE_VALUES]);
  });

  it("tells closed from unreadable", () => {
    expect(parseWorkspace({ open: false })).toBe("closed");
    for (const odd of [null, "x", [], {}, { open: "true" }]) expect(parseWorkspace(odd)).toBeNull();
  });

  it("reads companies and invitations, and drops what it does not know", () => {
    expect(
      parseWorkspace({
        open: true,
        can_create: true,
        companies: [
          { id: "a", name: "A", status: "active", role: "owner", only_owner: true, new_enquiries: 2 },
          { id: "b", name: "B", status: "no_owner", role: "contributor", only_owner: false },
          { id: "c", name: "C", status: "active", role: "superuser" },
          { id: "d", name: "D", status: "suspended", note: "Please write to us.", role: "admin", only_owner: false, suspension: { id: "s", objection: { status: "open", details: "Why?" } } },
        ],
        invites: [{ id: "i", company: "D", role: "admin", expires_at: "2027-02-01T00:00:00Z" }, { id: "j" }],
      }),
    ).toEqual({
      canCreate: true,
      companies: [
        { id: "a", name: "A", role: "owner", active: true, suspended: null, suspension: null, onlyOwner: true, newEnquiries: 2 },
        { id: "b", name: "B", role: "contributor", active: false, suspended: null, suspension: null, onlyOwner: false, newEnquiries: null },
        {
          id: "d",
          name: "D",
          role: "admin",
          active: false,
          suspended: "Please write to us.",
          suspension: { id: "s", objection: { at: "", details: "Why?", status: "open", answer: "", answeredAt: "" } },
          onlyOwner: false,
          newEnquiries: null,
        },
      ],
      invites: [{ id: "i", company: "D", role: "admin", expiresAt: "2027-02-01T00:00:00Z" }],
    });
  });

  it("keeps hidden invitations and history apart from empty ones", () => {
    const base = { company: { id: "a", name: "A", revision: 1, legal_name: null }, role: "contributor", members: [] };
    const contributor = parseCompanyWorkspace({ ...base, invites: null, history: null });
    expect(contributor?.invites).toBeNull();
    expect(contributor?.history).toBeNull();
    expect(contributor?.company.legalName).toBe("");
    const admin = parseCompanyWorkspace({ ...base, role: "admin", invites: [], history: [] });
    expect(admin?.invites).toEqual([]);
    expect(admin?.history).toEqual([]);
    for (const odd of [null, {}, { ...base, role: "x" }, { ...base, company: { id: "a" } }])
      expect(parseCompanyWorkspace(odd)).toBeNull();
  });

  it("does not name people who have left", () => {
    const e = { actor: null, subject: null, from: null, to: null };
    expect(describeEvent({ ...e, event: "member_removed", actor: "a@example.test", from: "contributor" })).toBe(
      "a@example.test removed a contributor",
    );
    expect(describeEvent({ ...e, event: "member_left", from: "admin" })).toBe("An admin left");
    expect(describeEvent({ ...e, event: "member_left", from: "contributor" })).toBe("A contributor left");
    expect(describeEvent({ ...e, event: "member_joined", to: "contributor" })).toBe(
      "Someone who has left joined as a contributor",
    );
    expect(describeEvent({ ...e, event: "role_changed", from: "contributor", to: "owner" })).toBe(
      "Someone who has left changed someone who has left from a contributor to an owner",
    );
    expect(describeEvent({ ...e, event: "solution_submitted", actor: "a@example.test" })).toBe(
      "a@example.test submitted a solution to be checked",
    );
    // Our staff are not named, and do not look like somebody who has left.
    for (const event of ["changes_requested", "solution_published", "solution_removed", "company_checked", "company_check_removed", "objection_answered", "evidence_reviewed"])
      expect(describeEvent({ ...e, event })).toMatch(/^We /);
    expect(describeEvent({ ...e, event: "unknown" })).toBe("Something else changed");
  });

  it("reads the admin's list of invitations", () => {
    expect(parseCompanyInvitesAdmin({ companies: 2, invites: [{ id: "i", email: "a@example.test", expired: true }, {}] })).toEqual({
      companies: 2,
      invites: [{ id: "i", email: "a@example.test", expiresAt: "", expired: true }],
    });
    expect(parseCompanyInvitesAdmin({ companies: 2 })).toBeNull();
  });
});

describe("checking what people type", () => {
  it("needs a name and a country for a new company", () => {
    expect(parseNewCompany(reader({ name: "  Example   Robotics ", country: "GB" }))).toEqual({
      ok: true,
      name: "Example Robotics",
      country: "GB",
    });
    const bad = parseNewCompany(reader({ name: "x", country: "" }));
    expect(bad.ok ? [] : Object.keys(bad.fieldErrors)).toEqual(["name", "country"]);
  });

  it("tidies a profile and keeps its line breaks", () => {
    const p = parseProfile(
      reader({ ...PROFILE, description: " One.\r\nTwo. ", contactEmail: "Sales@Example.test", websiteUrl: "https://example.test/about?x=1" }),
    );
    expect(p.ok && p.revision).toBe(3);
    expect(p.ok && p.profile.description).toBe("One.\nTwo.");
    expect(p.ok && p.profile.contactEmail).toBe("sales@example.test");
    expect(p.ok && p.profile.legalName).toBe("");
  });

  it("accepts https websites only", () => {
    const refused = [
      "http://example.test",
      "https://user@example.test",
      "https://localhost",
      "javascript:alert(1)",
      'https://example.test/"x',
      "https://example.test/<b>",
      "example.test",
    ];
    for (const websiteUrl of refused) {
      const p = parseProfile(reader({ ...PROFILE, websiteUrl }));
      expect(p.ok ? websiteUrl : Object.keys(p.fieldErrors)).toEqual(["websiteUrl"]);
    }
    for (const websiteUrl of ["https://example.test", "https://www.example.test/a/b#c", "https://example.test:8443/"])
      expect(parseProfile(reader({ ...PROFILE, websiteUrl })).ok).toBe(true);
  });

  it("refuses long entries, a bad address and a form without its revision", () => {
    const p = parseProfile(
      reader({ ...PROFILE, summary: "x".repeat(301), description: "x".repeat(4001), town: "x".repeat(101), contactEmail: "nobody" }),
    );
    expect(p.ok ? [] : Object.keys(p.fieldErrors).sort()).toEqual(["contactEmail", "description", "summary", "town"]);
    expect(parseProfile(reader({ ...PROFILE, revision: undefined })).ok).toBe(false);
  });

  it("explains refusals without repeating what the database said", () => {
    expect(companyErrorMessage({ message: "last_owner: a company needs an owner" })).toMatch(/Make someone else an owner/);
    expect(companyErrorMessage({ message: "invalid_email: enter one email address" })).toMatch(/one email address/);
    expect(companyErrorMessage({ message: "invalid_town: too long" })).toMatch(/too long/);
    expect(companyErrorMessage({ message: "company_not_checked: check the company first" })).toMatch(/^Check the company/);
    expect(companyErrorMessage({ message: "changed_since: this has changed" })).toMatch(/read it again/);
    expect(companyErrorMessage(new Error("relation marketplace.companies is broken"))).toBe(
      "The change was not saved. Please try again.",
    );
    expect(companyErrorMessage(null)).toBe("The change was not saved. Please try again.");
  });
});

describe("countries", () => {
  it("offers each code once, by name", () => {
    const options = countryOptions();
    expect(options.length).toBe(249);
    expect(new Set(options.map((o) => o.value)).size).toBe(249);
    expect(countryName("GB")).toBe("United Kingdom");
    expect(options.every((o) => /^[A-Z]{2}$/.test(o.value) && o.label !== o.value)).toBe(true);
  });
});
