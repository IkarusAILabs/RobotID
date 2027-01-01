import { describe, expect, it } from "vitest";
import { parseListing } from "./listings";
import type { Choice } from "./search";
import { disallowed, industriesWithListings, listingData, marketplacePages, scriptJson, short } from "./seo";

const BASE = new URL("https://example.test");
const choice = (code: string, kind: string, listings: number): Choice => ({ code, kind, name: code, unit: "", listings });

describe("what search engines get", () => {
  it("lists published solutions and only industries that have one", () => {
    const industries = industriesWithListings([choice("logistics", "industry", 2), choice("mining", "industry", 0), choice("picking", "problem", 2)]);
    const pages = marketplacePages(BASE, [{ slug: "an-arm", published_at: "2027-01-02T10:00:00Z" }, { slug: "odd", published_at: "x" }, { name: "no address" }, null], industries);
    expect(pages.map((p) => p.url.replace(BASE.origin, ""))).toEqual([
      "/solutions",
      "/solutions/industries",
      "/solutions/for-developers",
      "/trust",
      "/solutions/industries/logistics",
      "/solutions/an-arm",
      "/solutions/odd",
    ]);
    expect(pages[5]?.lastModified).toEqual(new Date("2027-01-02T10:00:00Z"));
    expect(pages[6]).not.toHaveProperty("lastModified");
    expect(marketplacePages(BASE, null, [])).toHaveLength(4);
  });

  it("keeps listings out until the marketplace is open, and its forms always", () => {
    const prefixes = ["/studio", "/solutions", "/trust"];
    expect(disallowed(prefixes, false)).toEqual(["/studio/", "/solutions/", "/trust/", "/studio", "/solutions", "/trust"]);
    const open = disallowed(prefixes, true);
    expect(open).toContain("/studio");
    // Not "/solutions/compare" either: the rule would also cover a listing whose address starts like that.
    for (const p of ["/solutions", "/solutions/", "/trust", "/solutions?", "/solutions/compare"]) expect(open).not.toContain(p);
    for (const p of ["/solutions/*/enquire", "/solutions/*/report"]) expect(open).toContain(p);
  });

  it("cuts a text at a word", () => {
    expect(short("  Sorts \n parts. ")).toBe("Sorts parts.");
    expect(short("Sorts parts, and packs them.", 14)).toBe("Sorts parts…");
    expect(short("x".repeat(40), 10)).toBe(`${"x".repeat(9)}…`);
  });

  it("describes a listing as the company's text, without a price or rating, and cannot break out of its element", () => {
    const listing = parseListing({
      state: "published",
      version: 1,
      published_at: "2027-01-02T10:00:00Z",
      solution: { format: 3, name: "Arm </script><script>", summary: "Sorts parts." },
      company: { format: 2, name: "Example Ltd" },
    });
    if (!listing || typeof listing === "string") throw new Error("expected a listing");
    const json = scriptJson(listingData(BASE, "an-arm", listing));
    expect(json).not.toContain("<");
    const [page, trail] = (JSON.parse(json) as { "@graph": Record<string, unknown>[] })["@graph"];
    expect(page).toMatchObject({ "@type": "ItemPage", url: "https://example.test/solutions/an-arm", author: { "@type": "Organization", name: "Example Ltd" } });
    expect(trail).toMatchObject({ "@type": "BreadcrumbList" });
    expect(json).not.toMatch(/offers|price|rating|review|certif/i);
  });
});
