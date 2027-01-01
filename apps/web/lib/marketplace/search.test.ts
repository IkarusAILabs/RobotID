import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EVIDENCE_LEVELS, parseFound, parseSearch, searchHref } from "./search";

const SQL = readFileSync(join(__dirname, "../../../../supabase/migrations/20270205000001_marketplace_search.sql"), "utf8");

describe("reading a search from its address", () => {
  it("uses only names that the database knows", () => {
    const { filters, used, ignored } = parseSearch({
      q: "  warehouse   inspection ",
      problem: "site_inspection",
      industry: "logistics",
      type: "mobile_robot",
      stage: ["pilot", "production", "pilot"],
      topic: "autonomy",
      standard: "iso_12100",
      evidence: "document_supplied",
      price: "12,500",
      currency: "GBP",
      model: "purchase",
      region: "asia",
      weeks: "10",
      output: "40",
      measure: "payload",
      least: "5",
      most: "10.5",
      unstated: "yes",
    });
    expect(filters).toEqual({
      problem: "site_inspection",
      industry: "logistics",
      robot_type: "mobile_robot",
      stages: ["pilot", "production"],
      topics: ["autonomy"],
      framework: "iso_12100",
      evidence: "document_supplied",
      price_most: 12500,
      currency: "GBP",
      pricing_model: "purchase",
      region: "asia",
      weeks_most: 10,
      output_least: 40,
      measure: "payload",
      measure_least: 5,
      measure_most: 10.5,
      unstated: true,
    });
    expect([used, ignored]).toEqual([12, []]);
    expect([...Object.keys(filters), ...Object.keys(EVIDENCE_LEVELS)].filter((k) => !SQL.includes(`'${k}'`))).toEqual([]);
  });

  it("says what it could not use, and sends none of it", () => {
    const s = parseSearch({ price: "cheap", currency: "GBP", weeks: "soon", output: "-3", measure: "payload", least: "x" });
    expect([s.filters, s.used, s.ignored.length]).toEqual([{}, 0, 4]);
    expect(parseSearch({ price: "500", currency: "GBP" }).ignored).toHaveLength(1);
    expect(parseSearch({ least: "5" }).ignored).toHaveLength(1);
  });

  it("drops what nobody could have chosen", () => {
    const { form, filters } = parseSearch({
      q: "x".repeat(500),
      problem: "'; drop",
      stage: "toString",
      evidence: "certified",
      region: "moon",
      s: ["arm", "../etc", "arm"],
      page: "0",
    });
    expect(filters).toEqual({});
    expect([form.q.length, form.s, form.page]).toEqual([200, ["arm"], 1]);
  });

  it("writes the address again, from the first page unless told otherwise", () => {
    const { form } = parseSearch({ q: "a b", stage: ["pilot", "production"], page: "3", s: "arm", unstated: "yes" });
    expect(searchHref(form)).toBe("/solutions?q=a+b&stage=pilot&stage=production&unstated=yes&s=arm");
    expect(searchHref(form, { page: 2, unstated: false })).toContain("s=arm&page=2");
    expect(parseSearch(Object.fromEntries(new URLSearchParams(searchHref(form, { page: 2 }).split("?")[1]))).form.page).toBe(2);
    expect(searchHref(parseSearch({}).form)).toBe("/solutions");
  });
});

describe("reading what was found", () => {
  it("counts pages and keeps what is not said apart", () => {
    const found = parseFound({
      words: 2,
      page: 2,
      size: 24,
      total: 49,
      unstated: 3,
      results: [
        { slug: "arm", name: "Arm", stage: "odd", company: "A", terms: [{ kind: "problem", code: "assembly", name: "Assembly" }, { kind: "industry", name: "X" }], matched: 1, unstated: true },
        { name: "No address" },
      ],
      terms: [{ code: "assembly", kind: "problem", name: "Assembly", listings: 4, unit: null }],
      frameworks: null,
    });
    expect(found).toMatchObject({ pages: 3, total: 49, unstated: 3, frameworks: [] });
    expect(found?.results).toMatchObject([{ slug: "arm", stage: null, problems: ["Assembly"], matched: 1, unstated: true, commercial: { offer: null } }]);
    expect(found?.choices).toEqual([{ code: "assembly", kind: "problem", name: "Assembly", unit: "", listings: 4 }]);
    for (const odd of [null, [], {}, { results: [] }]) expect(parseFound(odd)).toBeNull();
  });
});
