import { describe, expect, it } from "vitest";
import { parseListing, parseListings, parseModeration, parseModerationItem } from "./listings";
import { NOTE_MAX, parseCompanyDocument, parseListingState, parseRefusal, REASONS } from "./submission";

const solution = { format: 1, name: "Arm", stage: "pilot" };
const company = { format: 1, name: "Arms Ltd", country_code: "GB", summary: null };
const published = { state: "published", version: 2, published_at: "2027-01-01", solution, company, check: null, topics: [{ code: "ai", name: "Use of AI" }] };

describe("reading what is published", () => {
  it("tells a listing, a withdrawn one and no listing apart", () => {
    const l = parseListing(published);
    expect(l).toMatchObject({ version: 2, check: null, company: { name: "Arms Ltd", summary: "" }, topics: [{ code: "ai", name: "Use of AI" }] });
    expect(parseListing({ ...published, check: { register: "Companies House", at: "x" } })).toMatchObject({ check: { register: "Companies House" } });
    expect(parseListing({ state: "withdrawn" })).toBe("withdrawn");
    expect(parseListing(null)).toBe("none");
  });

  it("reads statements with their labels, and copies from before we asked", () => {
    const claim = { id: "c", subject: "framework", code: "iso_12100", name: "ISO 12100", answer: "declared", basis: "followed", documents: [] };
    const l = parseListing({
      ...published,
      solution: { ...solution, format: 2, claims: [claim] },
      company: { ...company, format: 2, claims: [] },
      security_topics: [{ code: "sbom", name: "List of components" }],
      assurance: [{ claim: "c", label: "supplier_declared", documents: [] }],
    });
    if (!l || typeof l === "string") throw new Error("not read");
    expect(l.solution.claims?.map((c) => c.name)).toEqual(["ISO 12100"]);
    expect(l.company.claims).toEqual([]);
    expect(l.securityTopics).toEqual([{ code: "sbom", name: "List of components" }]);
    expect(l.assurance.get("c")?.label).toBe("supplier_declared");
    const old = parseListing(published);
    expect(old && typeof old !== "string" && [old.solution.claims, old.company.claims, old.assurance.size]).toEqual([null, null, 0]);
  });

  it("does not guess at another format or state", () => {
    expect(parseCompanyDocument({ ...company, format: 3 })).toBeNull();
    for (const odd of [{}, [], "x", { ...published, state: "submitted" }, { ...published, solution: { ...solution, format: 3 } }])
      expect(parseListing(odd)).toBeNull();
    expect(parseListings({})).toBeNull();
    expect(parseListings([{ slug: "arm", name: "Arm", stage: "odd", company: "A", country_code: "GB" }, {}])).toEqual([
      { slug: "arm", name: "Arm", summary: "", stage: null, company: "A", countryCode: "GB" },
    ]);
  });
});

describe("reading what moderators see", () => {
  const item = {
    id: "v",
    state: "submitted",
    version: 2,
    at: "x",
    content_hash: "h",
    solution,
    company,
    changed: null,
    identity: { company_id: "c", revision: 3, name: "Arms Ltd", legal_name: null },
    check: null,
    earlier: [{ version: 1, state: "changes_requested", at: "x", reasons: ["unclear"], note: "Say more, please." }],
    topics: [],
  };

  it("keeps no comparison and no difference apart", () => {
    expect(parseModerationItem(item)).toMatchObject({ changed: null, identity: { companyId: "c", revision: 3, legalName: "" } });
    expect(parseModerationItem({ ...item, changed: [] })?.changed).toEqual([]);
    for (const odd of [null, { ...item, state: "withdrawn" }, { ...item, identity: {} }, { ...item, content_hash: 1 }])
      expect(parseModerationItem(odd)).toBeNull();
  });

  it("reads both lists or neither", () => {
    expect(parseModeration({ waiting: [{ id: "v", name: "Arm", company: "A", version: 1, at: "x", company_checked: true }, {}], published: [] })).toEqual({
      waiting: [{ id: "v", name: "Arm", company: "A", version: 1, at: "x", companyChecked: true }],
      published: [],
    });
    expect(parseModeration({ waiting: [] })).toBeNull();
  });
});

describe("the state of a submission", () => {
  it("reads what is waiting, published and answered", () => {
    const s = parseListingState({
      content_hash: "h",
      company,
      company_gaps: ["company_legal_name"],
      submitted: { id: "v", version: 3, at: "x", changed: true },
      published: { version: 2, at: "x", slug: "arm", changed: false },
      answer: { id: "w", state: "removed", version: 1, at: "x", reasons: ["rights"], note: "Not your photo." },
      objections: [{ version_id: "w", version: 1, status: "rejected", details: "It is.", answer: "It is not." }, { status: "open" }],
    });
    expect(s?.submitted).toEqual({ id: "v", version: 3, at: "x", changed: true });
    expect(s?.published?.slug).toBe("arm");
    expect(s?.answer?.state).toBe("removed");
    expect(s?.objections.map((o) => [o.versionId, o.status, o.answer])).toEqual([["w", "rejected", "It is not."]]);
    expect(parseListingState({ content_hash: "h", company, answer: { state: "odd", version: 1 } })?.answer).toBeNull();
    expect(s?.company.name).toBe("Arms Ltd");
    expect(parseListingState({ content_hash: "h" })).toBeNull();
  });

  it("needs a known reason and a message to refuse", () => {
    expect(parseRefusal(["unclear", "unclear", "odd"], " Say\r\nmore, please. ")).toEqual({ ok: true, reasons: ["unclear"], note: "Say\nmore, please." });
    expect(parseRefusal(["toString"], "short")).toEqual({ ok: false, fieldErrors: { reasons: expect.any(String), note: expect.any(String) } });
    expect(parseRefusal(["other"], "x".repeat(NOTE_MAX + 1)).ok).toBe(false);
    expect(Object.keys(REASONS)).toContain("other");
  });
});
