import { describe, expect, it } from "vitest";
import { allowAnswer, allowSearch } from "./limits";

describe("limits for visitors", () => {
  it("allow sixty searches a minute for each address", () => {
    const t = 1_000_000;
    for (let i = 0; i < 60; i += 1) expect(allowSearch("a", t + i)).toBe(true);
    expect(allowSearch("a", t + 100)).toBe(false);
    expect(allowSearch("b", t + 100)).toBe(true);
    expect(allowSearch("a", t + 60_100)).toBe(true);
  });

  it("allow twenty questions for an answer in ten minutes", () => {
    const t = 1_000_000;
    for (let i = 0; i < 20; i += 1) expect(allowAnswer("a", t + i)).toBe(true);
    expect(allowAnswer("a", t + 100)).toBe(false);
    expect(allowAnswer("a", t + 600_100)).toBe(true);
  });
});
