import { readFileSync } from "node:fs";
import { join } from "node:path";
import { trustLinks } from "@platform/ui";
import { describe, expect, it } from "vitest";
import { POLICIES, policyNote, policyProblems, type Policy } from "./policies";
import { PUBLIC_ROUTES } from "./seo/site";
import { BROWSER_STORAGE, INTRO_KEY } from "./storage-inventory";

const all = Object.entries(POLICIES) as [string, Policy][];

describe("policy pages", () => {
  it("have consistent records", () => {
    expect(all.flatMap(([key, p]) => policyProblems(key, p))).toEqual([]);
  });

  it("need an approver and a date to be published", () => {
    const base = { path: "/x", version: "2027-01-10" };
    expect(policyProblems("x", { ...base, status: "published" })).toHaveLength(1);
    expect(policyProblems("x", { ...base, status: "published", approval: { by: "A person", on: "2027-01-09" } })).toHaveLength(1);
    expect(policyProblems("x", { ...base, status: "published", approval: { by: "A person", on: "2027-01-11" } })).toEqual([]);
    expect(policyProblems("x", { ...base, status: "draft", approval: { by: "A person", on: "2027-01-11" } })).toHaveLength(1);
  });

  it("say plainly when they are not final", () => {
    expect(policyNote({ path: "/x", version: "2027-01-10", status: "draft" }).label).toBe("Draft.");
    expect(policyNote({ path: "/x", version: "2027-01-10", status: "pending_review" }).text).toContain("not final");
  });

  it("are all in the footer and the sitemap", () => {
    for (const [, p] of all) {
      if (p.status === "archived") continue;
      expect(trustLinks.map((l) => l.href)).toContain(p.path);
      expect(PUBLIC_ROUTES.map((r) => r.path)).toContain(p.path);
    }
  });

  it("have no missing facts and no promise to publish the rules later", () => {
    for (const [key, p] of all) {
      const source = readFileSync(join(import.meta.dirname, "../app", p.path, "page.tsx"), "utf8");
      expect(source, key).not.toMatch(/NEEDS FACT|TODO|TBC/);
      expect(source.replace(/\s+/g, " "), key).not.toMatch(/before launch|before accounts open/);
    }
  });
});

describe("what is kept in the browser", () => {
  it("uses the key the home page really sets", () => {
    const hero = readFileSync(join(import.meta.dirname, "../components/home/HeroStage.tsx"), "utf8");
    expect(hero).toContain(`INTRO_KEY = "${INTRO_KEY}"`);
  });

  it("is listed once each, with a purpose, a duration and a way to remove it", () => {
    expect(new Set(BROWSER_STORAGE.map((s) => s.name)).size).toBe(BROWSER_STORAGE.length);
    for (const s of BROWSER_STORAGE) {
      for (const field of [s.purpose, s.duration, s.remove]) expect(field.length, s.name).toBeGreaterThan(5);
    }
  });
});
