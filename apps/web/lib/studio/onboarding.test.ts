import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  GUIDE_PERMISSIONS,
  GUIDE_ROLES,
  guideRoleFor,
  guideSteps,
  isGuideRole,
  knownDoneSteps,
} from "./onboarding";

const APP = path.resolve(__dirname, "../../app");

describe("staff guide", () => {
  it("gives every role a path of distinct, complete steps", () => {
    for (const role of GUIDE_ROLES) {
      const steps = guideSteps(role);
      expect(steps.length).toBeGreaterThanOrEqual(6);
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
      for (const s of steps) {
        expect(s.title).not.toBe("");
        expect(s.actions.length).toBeGreaterThan(0);
        expect(s.done).not.toBe("");
      }
    }
  });

  it("starts every path with the account, then the role, then two-step verification", () => {
    for (const role of GUIDE_ROLES) {
      const ids = guideSteps(role).map((s) => s.id);
      expect(ids[0]).toBe("account");
      expect(["role", "firstAdmin"]).toContain(ids[1]);
      expect(ids[2]).toBe("mfa");
    }
  });

  it("links only to pages that exist", () => {
    for (const role of GUIDE_ROLES) {
      for (const s of guideSteps(role)) {
        if (!s.whereHref) continue;
        const route = s.whereHref.split(/[?#]/)[0] ?? "";
        expect(existsSync(path.join(APP, route, "page.tsx")), s.whereHref).toBe(true);
      }
    }
  });

  it("opens on the reader's own role", () => {
    expect(guideRoleFor("editor")).toBe("editor");
    expect(guideRoleFor("senior_editor")).toBe("senior");
    expect(guideRoleFor("admin")).toBe("admin");
    expect(isGuideRole("senior")).toBe(true);
    expect(isGuideRole("senior_editor")).toBe(false);
  });

  it("ticks two-step verification only at aal2", () => {
    expect(knownDoneSteps(false)).not.toContain("mfa");
    expect(knownDoneSteps(true)).toContain("mfa");
    expect(knownDoneSteps(false)).toEqual(expect.arrayContaining(["account", "role"]));
  });

  it("keeps the sensitive-profile limits the database enforces", () => {
    const second = GUIDE_PERMISSIONS.find((p) => p.task.startsWith("Second approval"));
    expect(second).toMatchObject({ editor: "no", senior: "not_own", admin: "no" });
    const staff = GUIDE_PERMISSIONS.find((p) => p.task === "Manage staff roles");
    expect(staff).toMatchObject({ editor: "no", senior: "no", admin: "yes" });
  });
});
