import { describe, expect, it } from "vitest";
import { createLimit, knownVisitor } from "./visitor-limit";

const from = (values: Record<string, string>) => knownVisitor({ get: (name) => values[name] ?? null });

describe("visitor limits", () => {
  it("counts per key and frees up after the window", () => {
    const limit = createLimit(2, 1000);
    expect([limit.take("a", 0), limit.take("a", 1), limit.take("a", 2)]).toEqual([true, true, false]);
    expect(limit.take("b", 2)).toBe(true);
    expect(limit.take("a", 1000)).toBe(true);
  });

  it("gives an attempt back", () => {
    const limit = createLimit(1, 1000);
    limit.take("a", 0);
    limit.giveBack("a");
    limit.giveBack("nobody");
    expect(limit.take("a", 0)).toBe(true);
  });

  it("knows a visitor by address, but not this computer or a missing address", () => {
    expect(from({ "x-forwarded-for": "203.0.113.9" })).toBe("203.0.113.9");
    expect(from({ "x-real-ip": "198.51.100.2" })).toBe("198.51.100.2");
    for (const ip of ["::1", "127.0.0.1", "::ffff:127.0.0.1"]) expect(from({ "x-forwarded-for": ip })).toBeNull();
    expect(from({})).toBeNull();
  });

  it("does not believe an address that a visitor claims", () => {
    for (const claimed of ["198.51.100.1", "198.51.100.2, 198.51.100.3", "127.0.0.1", "unknown", ""])
      expect(from({ "x-forwarded-for": `${claimed}, 203.0.113.9`, "x-real-ip": "198.51.100.4" }), claimed).toBe("203.0.113.9");
  });
});
