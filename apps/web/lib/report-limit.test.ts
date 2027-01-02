import { beforeEach, describe, expect, it } from "vitest";
import { allowReport, resetReportLimit, visitorKey } from "./report-limit";

describe("error report limit", () => {
  beforeEach(() => resetReportLimit());

  it("allows five reports per visitor in ten minutes", () => {
    const t = 1_000_000;
    for (let i = 0; i < 5; i += 1) expect(allowReport("a", t + i)).toBe(true);
    expect(allowReport("a", t + 10)).toBe(false);
    expect(allowReport("b", t + 10)).toBe(true);
    expect(allowReport("a", t + 10 * 60 * 1000 + 1)).toBe(true);
  });

  it("keys on the last forwarded address, which the host adds", () => {
    expect(visitorKey("198.51.100.1, 203.0.113.9", null)).toBe("203.0.113.9");
    expect(visitorKey(null, " 198.51.100.2 ")).toBe("198.51.100.2");
    expect(visitorKey(null, null)).toBe("unknown");
  });
});
