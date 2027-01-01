import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CURRENCIES,
  leadText,
  NUMBER_ANSWERS,
  OPENNESS,
  orderText,
  OUTPUT_ANSWERS,
  OUTPUT_KINDS,
  outputText,
  parseCommercial,
  parseOffer,
  parseOpenness,
  parseProduction,
  parseTermsForm,
  PARTS,
  PERIODS,
  PRICE_ANSWERS,
  priceText,
  PRICING_MODELS,
  REGIONS,
  TERM_FIELDS,
  UPKEEP,
} from "./commercial";
import { parseSolutionDocument } from "./solutions";

const reader = (values: Record<string, unknown>) => (name: string) => values[name] ?? null;
const errorsOf = (r: { ok: boolean; fieldErrors?: Record<string, string> }) => Object.keys(r.fieldErrors ?? {});
const SQL = readFileSync(join(__dirname, "../../../../supabase/migrations/20270204000001_marketplace_commercial.sql"), "utf8");
const TODAY = "2027-01-15";

const offer = {
  id: 7,
  at: "2027-01-02T10:00:00Z",
  old: false,
  pricing_model: "purchase",
  price_answer: "stated",
  price_min: 12000.5,
  price_max: 18000,
  currency: "GBP",
  min_order_answer: "stated",
  min_order: 2,
  lead_time_answer: "stated",
  lead_weeks_min: 6,
  lead_weeks_max: 10,
};
const read = (o: Record<string, unknown>) => parseCommercial({ offer: { ...offer, ...o } }).offer;

describe("lists", () => {
  it("offers only codes that the database knows", () => {
    const lists = [PRICING_MODELS, PRICE_ANSWERS, NUMBER_ANSWERS, PERIODS, REGIONS, OPENNESS, UPKEEP, PARTS];
    const codes = [...lists.flatMap((l) => Object.keys(l)), ...CURRENCIES, ...OUTPUT_KINDS, ...TERM_FIELDS.map((f) => f.name)];
    expect(codes.filter((c) => !SQL.includes(`'${c}'`))).toEqual([]);
    expect(Object.keys(OUTPUT_ANSWERS)).toEqual(["stated", "not_disclosed", "not_applicable"]);
  });
});

describe("reading the numbers", () => {
  it("writes a price with what it is for, and never as an offer", () => {
    expect(priceText(read({}))).toBe("About GBP 12,000.50 to 18,000 for one unit, without tax");
    expect(priceText(read({ price_max: null, price_min: 900, pricing_model: "service_month" }))).toBe("About GBP 900 a month, without tax");
    expect(priceText(read({ price_answer: "on_request", price_min: null }))).toBe("On request");
    expect(priceText(read({ price_answer: "not_disclosed" }))).toBe("Not disclosed");
  });

  it("tells not provided and not disclosed apart", () => {
    for (const o of [null, read({ price_answer: null, min_order_answer: null, lead_time_answer: null }), read({ price_answer: "odd", min_order_answer: "odd", lead_time_answer: "odd" })])
      expect([priceText(o), orderText(o), leadText(o)]).toEqual(["", "", ""]);
    expect([orderText(read({ min_order_answer: "not_disclosed" })), leadText(read({ lead_time_answer: "not_disclosed" }))]).toEqual(["Not disclosed", "Not disclosed"]);
    expect([orderText(read({})), orderText(read({ min_order: 1 }))]).toEqual(["2 units", "1 unit"]);
    expect([leadText(read({})), leadText(read({ lead_weeks_max: null })), leadText(read({ lead_weeks_min: 0, lead_weeks_max: null }))]).toEqual([
      "Usually 6 to 10 weeks",
      "Usually about 6 weeks",
      "Usually less than a week",
    ]);
  });

  it("keeps the three kinds of output apart, with their dates", () => {
    const c = parseCommercial({
      offer: null,
      production: [
        { id: 1, kind: "current", answer: "stated", units: 1, per: "week", at: "a" },
        { id: 3, kind: "planned", answer: "stated", units: 2000, per: "year", on_date: "2026-01-01", passed: true, old: true },
        { id: 4, kind: "dreamt", answer: "stated", units: 9 },
      ],
    });
    expect(c.production.map((p) => [p.kind, outputText(p), p.passed, p.old])).toEqual([
      ["current", "1 unit a week", false, false],
      ["planned", "2,000 units a year", true, true],
    ]);
    expect([outputText(undefined), outputText({ ...c.production[0]!, answer: "not_disclosed" })]).toEqual(["", "Not disclosed"]);
    for (const odd of [undefined, null, [], { offer: {}, production: {} }]) expect(parseCommercial(odd)).toEqual({ offer: null, production: [] });
  });

  it("reads terms and openness from format 3, and says when an older copy was never asked", () => {
    const d = parseSolutionDocument({
      format: 3,
      name: "Arm",
      warranty: "Two years.",
      support: null,
      manufacturing_country: "GB",
      sales_regions: ["asia", "moon"],
      openness: [{ part: "software", openness: "open", licence: "MIT" }, { part: "cloud", openness: "open" }, { part: "firmware", openness: "secure" }],
    });
    expect(d?.commercialTerms).toMatchObject({ texts: { warranty: "Two years.", support: "" }, country: "GB", regions: ["asia"] });
    expect(d?.openness).toMatchObject([{ part: "software", openness: "open", licence: "MIT", repositoryUrl: "" }]);
    expect(parseSolutionDocument({ format: 2, name: "Arm" })).toMatchObject({ claims: [], commercialTerms: null, openness: null });
  });
});

describe("checking what people type", () => {
  it("takes numbers as people write them", () => {
    const r = parseOffer(
      reader({ pricing_model: "purchase", price_answer: "stated", price_min: "1,250,000", currency: "EUR", min_order_answer: "stated", min_order: "1" }),
    );
    expect(r.ok && [r.value.price_min, r.value.min_order, r.value.lead_time_answer]).toEqual(["1250000", "1", ""]);
    expect(parseOffer(reader({})).ok).toBe(true);
    const request = parseOffer(reader({ price_answer: "on_request", currency: "EUR" }));
    expect(request.ok && request.value.currency).toBe("");
  });

  it("needs a currency and a way of selling for a price, and drops nothing typed", () => {
    expect(errorsOf(parseOffer(reader({ price_answer: "stated", price_min: "12,50" })))).toEqual(["price_min", "currency", "pricing_model"]);
    expect(errorsOf(parseOffer(reader({ price_min: "5", min_order: "5", lead_weeks_max: "5" })))).toEqual(["price_answer", "min_order_answer", "lead_time_answer"]);
    expect(
      errorsOf(
        parseOffer(
          reader({
            pricing_model: "purchase",
            price_answer: "stated",
            price_min: "10",
            price_max: "10",
            currency: "GBP",
            min_order_answer: "stated",
            min_order: "0",
            lead_time_answer: "stated",
            lead_weeks_min: "6",
            lead_weeks_max: "4",
          }),
        ),
      ),
    ).toEqual(["price_max", "min_order", "lead_weeks_max"]);
  });

  it("puts what was reached in the past and a plan in the future", () => {
    const output = (kind: string, on_date: string) => ({ [`${kind}_answer`]: "stated", [`${kind}_units`]: "5", [`${kind}_per`]: "month", [`${kind}_on_date`]: on_date });
    expect(parseProduction(reader({ ...output("demonstrated", TODAY), ...output("planned", "2027-01-16") }), TODAY).ok).toBe(true);
    expect(errorsOf(parseProduction(reader({ ...output("demonstrated", "2027-01-16"), ...output("planned", TODAY) }), TODAY))).toEqual([
      "demonstrated_on_date",
      "planned_on_date",
    ]);
    expect(errorsOf(parseProduction(reader({ ...output("demonstrated", "2026-02-30"), current_answer: "stated", planned_units: "5" }), TODAY))).toEqual([
      "current_units",
      "current_per",
      "demonstrated_on_date",
      "planned_answer",
    ]);
  });

  it("takes worldwide alone, and only web addresses", () => {
    const r = parseTermsForm(reader({ warranty: " One.\r\nTwo. " }), ["asia", "asia", "moon", 3]);
    expect(r.ok && [r.value.regions, r.value.fields.warranty]).toEqual([["asia"], "One.\nTwo."]);
    expect(errorsOf(parseTermsForm(reader({ sales_url: "javascript:alert(1)", support: "x".repeat(1001) }), ["worldwide", "asia"]))).toEqual([
      "support",
      "sales_url",
      "sales_regions",
    ]);
  });

  it("lets a part be called open only with a licence and a place to find the source", () => {
    const ok = parseOpenness(
      reader({ software_openness: "open", software_licence: "MIT", software_repository_url: "https://code.example/arm", hardware_openness: "closed" }),
      TODAY,
    );
    expect(ok.ok && Object.keys(ok.value)).toEqual(["hardware", "software"]);
    expect(
      errorsOf(
        parseOpenness(
          reader({ software_openness: "open", firmware_openness: "partly", firmware_last_release_on: "2027-01-16", hardware_licence: "MIT" }),
          TODAY,
        ),
      ),
    ).toEqual(["hardware_openness", "firmware_detail", "firmware_last_release_on", "software_licence", "software_repository_url"]);
    expect(errorsOf(parseOpenness(reader({ hardware_openness: "closed", hardware_licence: "MIT", software_openness: "not_disclosed", software_detail: "x" }), TODAY))).toEqual([
      "hardware_openness",
      "software_detail",
    ]);
  });
});
