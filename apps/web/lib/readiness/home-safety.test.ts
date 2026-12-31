import { describe, expect, it } from "vitest";
import { PUBLIC_ROUTES } from "../seo/site";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION, HOME_SAFETY_SHORT_ANSWER } from "./home-question";
import { MARKS, SAFETY_CHECKS, STANDARDS } from "./home-safety";

describe("the home safety guide", () => {
  it("asks the question in full and never promises safety", () => {
    expect(HOME_SAFETY_QUESTION).toBe("How can I be sure that a robot is safe when bringing it into my home?");
    expect(HOME_SAFETY_SHORT_ANSWER).toMatch(/^Nobody can promise/);
  });

  it("is in the sitemap", () => {
    expect(PUBLIC_ROUTES.some((r) => r.path === HOME_SAFETY_PATH)).toBe(true);
  });

  it("gives every check a reason and a question to ask", () => {
    expect(SAFETY_CHECKS).toHaveLength(5);
    for (const c of SAFETY_CHECKS) {
      expect(c.why.length, c.title).toBeGreaterThan(20);
      expect(c.ask, c.title).toMatch(/\?/);
    }
  });

  it("links each mark and standard to its own page", () => {
    const links = [...MARKS, ...STANDARDS].map((m) => m.source.href);
    for (const href of links) expect(href).toMatch(/^https:\/\//);
    expect(new Set(links).size).toBe(links.length);
  });
});
