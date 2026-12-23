import { describe, expect, it } from "vitest";
import { parseSourceTypes, sourcesSummary } from "./source-types";

const a = { url: "https://example.test/sheet" };
const b = { url: "https://example.test/news" };
const types = parseSourceTypes([
  { ...a, tier: "T2", state_linked: false },
  { ...b, tier: "T4", state_linked: true },
]);

describe("source types", () => {
  it("names the kind of a single source", () => {
    expect(sourcesSummary([a], types)).toBe("Source: Maker’s technical document");
    expect(sourcesSummary([b], types)).toBe("Source: Trade or general press, state-linked media");
  });

  it("says when one of several sources is state-linked", () => {
    expect(sourcesSummary([a, b], types)).toBe("Sources (2), including state-linked media");
    expect(sourcesSummary([a, a], types)).toBe("Sources (2)");
  });

  it("still labels sources whose kind is unknown or cannot be read", () => {
    expect(parseSourceTypes(null).size).toBe(0);
    expect(parseSourceTypes([{ url: "x", tier: "T9", state_linked: false }]).size).toBe(0);
    expect(sourcesSummary([a], new Map())).toBe("Source");
    expect(sourcesSummary([{ url: null }], types)).toBe("Source");
  });
});
