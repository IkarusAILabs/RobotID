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

  it("do not count an address of the hosting, which would be everybody's", () => {
    for (const inside of ["10.0.0.4", "172.20.1.1", "192.168.1.9", "::ffff:10.0.0.4", "fd12::1"])
      for (let i = 0; i < 61; i += 1) expect(allowSearch(inside, 5_000_000)).toBe(true);
    for (const outside of ["172.15.0.1", "100.20.0.1", "2001:db8::10"]) {
      for (let i = 0; i < 60; i += 1) allowSearch(outside, 5_000_000);
      expect(allowSearch(outside, 5_000_000)).toBe(false);
    }
  });

  it("allow twenty questions for an answer in ten minutes", () => {
    const t = 1_000_000;
    for (let i = 0; i < 20; i += 1) expect(allowAnswer("a", t + i)).toBe(true);
    expect(allowAnswer("a", t + 100)).toBe(false);
    expect(allowAnswer("a", t + 600_100)).toBe(true);
  });
});
