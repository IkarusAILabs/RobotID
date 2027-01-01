import { describe, expect, it } from "vitest";
import { decideAccess, protectedAreaOf } from "./gate";

const base = { search: "", hasUser: true, isStaff: false, aal: "aal1" as const };

describe("protectedAreaOf", () => {
  it("classifies paths", () => {
    expect(protectedAreaOf("/")).toBeNull();
    expect(protectedAreaOf("/profiles")).toBeNull();
    expect(protectedAreaOf("/profile")).toBe("profile");
    expect(protectedAreaOf("/studio")).toBe("studio");
    expect(protectedAreaOf("/studio/admin/roles")).toBe("studio");
    expect(protectedAreaOf("/studio/mfa")).toBe("studio_mfa");
    expect(protectedAreaOf("/studio/guide")).toBe("studio_mfa");
    expect(protectedAreaOf("/studio/guidex")).toBe("studio");
    expect(protectedAreaOf("/studiox")).toBeNull();
    expect(protectedAreaOf("/workspace")).toBe("workspace");
    expect(protectedAreaOf("/workspace/mfa")).toBe("workspace");
    expect(protectedAreaOf("/workspaces")).toBeNull();
    // These decide for themselves, because visitors may read them once the marketplace is open.
    for (const p of ["/solutions", "/solutions/an-arm", "/solutions/an-arm/card", "/solutions/industries", "/solutions/reports", "/solutions/an-arm/report", "/trust"]) expect(protectedAreaOf(p)).toBeNull();
    expect(protectedAreaOf("/solutions/an-arm/enquire")).toBe("workspace");
    expect(protectedAreaOf("/solutions/an-arm/enquire/")).toBe("workspace");
    expect(protectedAreaOf("/solutions/an-arm/enquired")).toBeNull();
    expect(protectedAreaOf("/ready/members")).toBe("members");
    expect(protectedAreaOf("/ready/members/cases/x")).toBe("members");
    expect(protectedAreaOf("/ready/membersx")).toBeNull();
    expect(protectedAreaOf("/ready/cases")).toBeNull();
  });
});

describe("decideAccess", () => {
  it("lets any signed-in reader into members pages and sends others to sign in", () => {
    expect(decideAccess({ ...base, pathname: "/ready/members/home-safety" })).toEqual({ kind: "allow" });
    expect(decideAccess({ ...base, pathname: "/ready/members/home-safety", hasUser: false })).toEqual({
      kind: "redirect",
      to: "/auth/sign-in?next=%2Fready%2Fmembers%2Fhome-safety",
    });
  });

  it("allows public paths without a session", () => {
    expect(decideAccess({ ...base, pathname: "/universe", hasUser: false })).toEqual({ kind: "allow" });
  });

  it("sends signed-out visitors to sign-in with a next parameter", () => {
    expect(decideAccess({ ...base, pathname: "/profile", hasUser: false })).toEqual({
      kind: "redirect",
      to: "/auth/sign-in?next=%2Fprofile",
    });
    expect(decideAccess({ ...base, pathname: "/studio", search: "?a=1", hasUser: false })).toEqual({
      kind: "redirect",
      to: "/auth/sign-in?next=%2Fstudio%3Fa%3D1",
    });
  });

  it("lets any signed-in user see their profile and ask for the workspace", () => {
    expect(decideAccess({ ...base, pathname: "/profile" })).toEqual({ kind: "allow" });
    expect(decideAccess({ ...base, pathname: "/workspace" })).toEqual({ kind: "allow" });
    expect(decideAccess({ ...base, pathname: "/workspace/x", hasUser: false })).toEqual({
      kind: "redirect",
      to: "/auth/sign-in?next=%2Fworkspace%2Fx",
    });
  });

  it("sends non-staff away from every studio path, including /studio/mfa", () => {
    expect(decideAccess({ ...base, pathname: "/studio" })).toEqual({ kind: "redirect", to: "/profile" });
    expect(decideAccess({ ...base, pathname: "/studio/mfa" })).toEqual({ kind: "redirect", to: "/profile" });
    expect(decideAccess({ ...base, pathname: "/studio/guide" })).toEqual({ kind: "redirect", to: "/profile" });
  });

  it("sends staff at aal1 to /studio/mfa", () => {
    expect(decideAccess({ ...base, pathname: "/studio", isStaff: true })).toEqual({
      kind: "redirect",
      to: "/studio/mfa?next=%2Fstudio",
    });
    expect(decideAccess({ ...base, pathname: "/studio/mfa", isStaff: true })).toEqual({ kind: "allow" });
    expect(decideAccess({ ...base, pathname: "/studio/guide", isStaff: true })).toEqual({ kind: "allow" });
  });

  it("allows staff at aal2", () => {
    expect(decideAccess({ ...base, pathname: "/studio/admin/roles", isStaff: true, aal: "aal2" })).toEqual({
      kind: "allow",
    });
  });
});
