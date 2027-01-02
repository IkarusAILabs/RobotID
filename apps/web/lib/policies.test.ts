import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { trustLinks } from "@platform/ui";
import { describe, expect, it } from "vitest";
import { POLICIES, policyNote, policyProblems, type Policy } from "./policies";
import { PUBLIC_ROUTES } from "./seo/site";
import { BROWSER_STORAGE, INTRO_KEY, isListedStorage } from "./storage-inventory";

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

  it("say what the marketplace does not do, and have one place for each link", () => {
    const source = readFileSync(join(import.meta.dirname, "../components/marketplace/AboutTexts.tsx"), "utf8");
    const text = source.replace(/\s+/g, " ");
    for (const s of ["We do not test, certify or approve robots.", "We do not check that what it says about the product is true.", "Nobody can pay for a place"])
      expect(text).toContain(s);
    expect(text).not.toMatch(/NEEDS FACT|TODO|TBC|before launch/);
    const methods = readFileSync(join(import.meta.dirname, "../app/methods/page.tsx"), "utf8");
    const ids = [...(source + methods).matchAll(/^ +id: "([a-z-]+)"/gm)].map((m) => m[1]);
    expect(ids).toContain("how-we-check");
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("what is kept in the browser", () => {
  it("uses the key the home page really sets", () => {
    const hero = readFileSync(join(import.meta.dirname, "../components/home/HeroStage.tsx"), "utf8");
    expect(hero).toContain(`INTRO_KEY = "${INTRO_KEY}"`);
  });

  it("recognises the names Supabase gives its cookies, and nothing else", () => {
    for (const name of [
      "sb-abc-auth-token",
      "sb-abc-auth-token.0",
      "sb-abc-auth-token-code-verifier",
      "sb-abc-auth-token-flows-code-verifier",
      "sb-abc-auth-token-flow-0123456789abcdef-code-verifier",
      "auth_next",
    ]) {
      expect(isListedStorage("Cookie", name), name).toBe(true);
    }
    for (const name of ["_ga", "sb-auth-token", "sb-abc-auth-token-user", "auth_next2"]) {
      expect(isListedStorage("Cookie", name), name).toBe(false);
    }
    expect(isListedStorage("Local storage", "auth_next")).toBe(false);
  });

  it("is written in the code under the listed names only", () => {
    // Add the constant here, an entry to BROWSER_STORAGE and a row to the cookie inventory together.
    const known = [
      "AGE_SCREEN_HOLD_COOKIE",
      "GUIDE_PROGRESS_KEY",
      "INTRO_KEY",
      "NEXT_COOKIE",
      "PREFERENCES_KEY",
      "SIGN_UP_COOKIE",
      "name", // Supabase's own cookies, passed through in lib/supabase/server.ts
    ];
    const web = join(import.meta.dirname, "..");
    const found = new Set<string>();
    for (const folder of ["app", "components", "lib"]) {
      for (const entry of readdirSync(join(web, folder), { recursive: true, encoding: "utf8" })) {
        if (!/\.tsx?$/.test(entry) || /\.test\.tsx?$/.test(entry)) continue;
        const source = readFileSync(join(web, folder, entry), "utf8");
        expect(source, entry).not.toMatch(/document\.cookie\s*=[^=]|indexedDB\.open|caches\.open/);
        for (const m of source.matchAll(/(?:Storage\.setItem|cookieStore\.set)\(\s*([^,\s]+)/g)) found.add(m[1] ?? "");
      }
    }
    expect([...found].sort()).toEqual([...known].sort());
  });

  it("is assessed, item by item, in the cookie inventory", () => {
    const doc = readFileSync(join(import.meta.dirname, "../../../docs/compliance/cookie-inventory.md"), "utf8");
    for (const s of BROWSER_STORAGE) expect(doc, s.name).toContain(`| \`${s.name}\` |`);
  });

  it("is listed once each, with a purpose, a duration and a way to remove it", () => {
    expect(new Set(BROWSER_STORAGE.map((s) => s.name)).size).toBe(BROWSER_STORAGE.length);
    for (const s of BROWSER_STORAGE) {
      for (const field of [s.purpose, s.duration, s.remove]) expect(field.length, s.name).toBeGreaterThan(5);
    }
  });
});
