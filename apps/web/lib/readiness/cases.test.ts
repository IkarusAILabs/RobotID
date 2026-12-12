import { describe, expect, it } from "vitest";
import { READINESS_CASES, findCase } from "./cases";

describe("readiness cases", () => {
  it("each case has three decisions, each with exactly one strong option and unique ids", () => {
    expect(READINESS_CASES.length).toBeGreaterThanOrEqual(2);
    for (const c of READINESS_CASES) {
      expect(c.steps).toHaveLength(3);
      for (const s of c.steps) {
        expect(s.options.filter((o) => o.quality === "strong")).toHaveLength(1);
        expect(new Set(s.options.map((o) => o.id)).size).toBe(s.options.length);
      }
      expect(c.debrief.length).toBeGreaterThan(0);
      for (const l of c.links) expect(l.href.startsWith("/")).toBe(true);
    }
  });

  it("finds cases by slug", () => {
    expect(findCase("viral-robot-video")?.title).toBe("A viral robot video");
    expect(findCase("nope")).toBeNull();
  });

  it("keeps Home and Conflict cases out of the public code (they live in the database)", () => {
    for (const c of READINESS_CASES) expect(c.area).toBe("work");
  });

  it("follows the readiness content policy: no percentages or job scores", () => {
    const text = JSON.stringify(READINESS_CASES);
    expect(text).not.toMatch(/\d+\s?%|probability of|risk score/i);
  });
});
