import { describe, expect, it } from "vitest";
import { budgetText, CONSENT, parseEnquiry, parseEnquiryForm, parseEnquiryList, parseMyEnquiries, parseReceived } from "./enquiries";

const GOOD: Record<string, string> = {
  contact_name: "  Sam   Example ",
  country_code: "GB",
  problem: "We sort parts by hand\r\nat night.",
  consent: CONSENT,
};
const form = (more: Record<string, string> = {}) => {
  const all = { ...GOOD, ...more };
  return parseEnquiryForm((name) => all[name] ?? null, "2027-01-01");
};
const errors = (more: Record<string, string>) => {
  const r = form(more);
  return r.ok ? [] : Object.keys(r.fieldErrors);
};

describe("the enquiry form", () => {
  it("needs a name, a country, a problem and the agreement, and nothing else", () => {
    const r = form();
    expect(r.ok && r.value).toMatchObject({ contact_name: "Sam Example", problem: "We sort parts by hand\nat night.", quantity: "", currency: "" });
    const empty = parseEnquiryForm(() => null, "2027-01-01");
    expect(empty.ok ? [] : Object.keys(empty.fieldErrors)).toEqual(["contact_name", "country_code", "problem", "consent"]);
    expect(errors({ consent: "yes" })).toEqual(["consent"]);
  });

  it("checks what is optional when it is there", () => {
    expect(errors({ quantity: "2.5" })).toEqual(["quantity"]);
    expect(errors({ quantity: "0" })).toEqual(["quantity"]);
    for (const day of ["2026-12-31", "2027-02-30", "2037-01-01", "soon"]) expect(errors({ needed_by: day })).toEqual(["needed_by"]);
    expect(errors({ needed_by: "2027-01-01" })).toEqual([]);
    expect(errors({ requirements: "x".repeat(2001) })).toEqual(["requirements"]);
  });

  it("needs a currency with a budget, and drops one without", () => {
    const r = form({ budget_min: "10,000", budget_max: "25000.50", currency: "GBP" });
    expect(r.ok && r.value).toMatchObject({ budget_min: "10000", budget_max: "25000.50", currency: "GBP" });
    expect(errors({ budget_max: "500" })).toEqual(["currency"]);
    expect(errors({ budget_min: "30000", budget_max: "20000", currency: "EUR" })).toEqual(["budget_max"]);
    expect(errors({ budget_min: "a lot", currency: "EUR" })).toEqual(["budget_min"]);
    const none = form({ currency: "EUR" });
    expect(none.ok && none.value.currency).toBe("");
  });
});

describe("reading enquiries", () => {
  const row = { id: "a", at: "2027-01-01T10:00:00Z", company: "Arms Ltd", solution: "Arm One", contact_name: "Sam", status: "replied", quantity: 3 };

  it("keeps what was left out empty", () => {
    expect(parseEnquiry(row)).toMatchObject({ quantity: 3, budgetMin: null, neededBy: "", organisation: "", status: "replied", contactEmail: "" });
    expect(parseEnquiry({ ...row, status: "toString" })?.status).toBe("new");
    for (const odd of [null, [], "x", {}]) expect(parseEnquiry(odd)).toBeNull();
  });

  it("reads the lists, and nothing else", () => {
    expect(parseMyEnquiries([{ ...row, slug: "arm-one" }, { id: 4 }])?.map((e) => e.slug)).toEqual(["arm-one"]);
    expect(parseMyEnquiries({})).toBeNull();
    expect(parseReceived({ ...row, company_id: "c", reported: true })).toMatchObject({ companyId: "c", reported: true });
    expect(parseReceived(null)).toBeNull();
    expect(parseEnquiryList({ page: 2, size: 50, total: 51, items: [row, null] })).toMatchObject({ page: 2, pages: 2, total: 51 });
    expect(parseEnquiryList({ page: 1, size: 50, total: 0, items: [] })?.pages).toBe(1);
    expect(parseEnquiryList([])).toBeNull();
  });

  it("writes a budget as the buyer gave it", () => {
    const b = (budgetMin: number | null, budgetMax: number | null) => budgetText({ budgetMin, budgetMax, currency: "GBP" });
    expect([b(10000, 25000.5), b(10000, null), b(null, 500), b(5, 5), b(null, null)]).toEqual([
      "GBP 10,000 to 25,000.50",
      "From GBP 10,000",
      "Up to GBP 500",
      "GBP 5",
      "",
    ]);
  });
});
