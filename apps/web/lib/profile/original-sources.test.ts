import { describe, expect, it } from "vitest";
import { makerPage, originalSources } from "./original-sources";
import { parseClaim, type ProfileClaim } from "./snapshot";
import { parseSourceTypes } from "./source-types";

const PRODUCT = "https://www.maker.test/bot";
const NEWS = "https://maker.test/news";
const PRESS = "https://press.test/story";

const reference = (url: string | null, publisher: string, retrieved_at = "2026-01-01T00:00:00Z") => ({
  url,
  publisher,
  title: "A page",
  retrieved_at,
  fetch_mode: "full",
  quote_verbatim: "a quote",
});
function claim(id: string, references: unknown[]): ProfileClaim {
  const c = parseClaim({ id, property: "payload", value_raw_text: "12", evidence_class: "MD", references });
  if (!c) throw new Error("the test claim does not parse");
  return c;
}
const types = parseSourceTypes([
  { url: PRODUCT, tier: "T2", state_linked: false },
  { url: NEWS, tier: "T3", state_linked: false },
  { url: PRESS, tier: "T4", state_linked: false },
]);

describe("originalSources", () => {
  it("lists each page once, the most quoted first, with its latest reading", () => {
    const list = originalSources(
      [
        claim("1", [reference(PRESS, "Press"), reference(NEWS, "Maker")]),
        claim("2", [reference(NEWS, "Maker", "2026-03-01T00:00:00Z")]),
      ],
      types,
    );
    expect(list.map((s) => [s.host, s.quotes, s.retrievedOn])).toEqual([
      ["maker.test", 2, "2026-03-01"],
      ["press.test", 1, "2026-01-01"],
    ]);
  });

  it("leaves out sources without a web address", () => {
    expect(originalSources([claim("1", [reference(null, "Maker"), reference("javascript:x", "Maker")])], types)).toEqual([]);
  });
});

describe("makerPage", () => {
  const sources = originalSources(
    [claim("1", [reference(NEWS, "Maker"), reference(PRESS, "Press")]), claim("2", [reference(NEWS, "Maker"), reference(PRODUCT, "Maker")])],
    types,
  );

  it("prefers the maker's technical page to its news", () => {
    expect(makerPage(sources, " maker ")?.url).toBe(PRODUCT);
    expect(makerPage(sources, "Maker")?.host).toBe("maker.test");
  });

  it("never offers someone else's page as the maker's", () => {
    expect(makerPage(sources, "Another company")).toBeNull();
    expect(makerPage(sources, null)).toBeNull();
  });
});
