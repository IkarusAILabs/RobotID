import { describe, expect, it } from "vitest";
import { isKnownRoute } from "../testing/routes";
import { allMissions, PATHWAYS } from "./pathways";

describe("readiness pathways", () => {
  it("has paths A, B and C, one per readiness area", () => {
    expect(PATHWAYS.map((p) => [p.letter, p.area])).toEqual([
      ["A", "work"],
      ["B", "home"],
      ["C", "security"],
    ]);
  });

  it("links every mission to an activity that exists", () => {
    for (const p of PATHWAYS) {
      expect(isKnownRoute(p.href), p.href).toBe(true);
      for (const m of p.missions) expect(isKnownRoute(m.href), m.href).toBe(true);
    }
  });

  it("lists each mission once across pathways", () => {
    const hrefs = allMissions().map((m) => m.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("states missions as outcomes, never as points or time", () => {
    const text = JSON.stringify(PATHWAYS).toLowerCase();
    for (const word of ["points", "xp", "streak", "leaderboard", "minutes"])
      expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
  });
});
