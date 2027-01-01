import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { companyErrorMessage } from "./workspace";
import {
  CHECKS,
  CONTROLS,
  DOCUMENT_TYPES,
  evidenceKind,
  formatSize,
  labelOf,
  LABELS,
  OPINIONS,
  parseAssurance,
  parseClaims,
  parseCompanyAssurance,
  parseDocumentInput,
  parseEvidenceItem,
  parseEvidenceList,
  parseFrameworks,
  parseReview,
  parseSecurity,
  parseStatement,
  REVIEW_STATES,
  STANCES,
} from "./assurance";

const reader = (values: Record<string, unknown>) => (name: string) => values[name] ?? null;
const errorsOf = (r: { ok: boolean; fieldErrors?: Record<string, string> }) => Object.keys(r.fieldErrors ?? {});
const SQL = readFileSync(join(__dirname, "../../../../supabase/migrations/20270203000001_marketplace_assurance.sql"), "utf8");

const claim = {
  id: "c",
  subject: "framework",
  code: "iso_12100",
  name: "ISO 12100",
  answer: "declared",
  basis: "third_party",
  documents: [{ id: "d", type: "certificate", title: "Certificate", issuer: "Example", scope: "The arm", issued_on: "2026-01-01" }],
};

describe("labels", () => {
  it("has a meaning for every label, and no wording that promises more than a check of a document", () => {
    for (const l of ["supplier_declared", "document_supplied", "document_verified", "independently_assessed", "not_disclosed", "not_applicable", "expired", "review_required", "withdrawn"])
      expect(LABELS[l]?.means.length).toBeGreaterThan(20);
    expect(JSON.stringify(LABELS)).not.toMatch(/certified|approved|guarantee|compliant|score|trusted/i);
  });

  it("never turns an unknown label into a good one", () => {
    for (const odd of [undefined, "", "verified", "toString", "certified"]) expect(labelOf(odd).name).toBe("Needs review");
  });

  it("offers only codes that the database knows", () => {
    const codes = [
      ...Object.keys(LABELS),
      ...Object.keys(DOCUMENT_TYPES),
      ...Object.values(STANCES).flatMap((s) => [s.answer, s.basis]),
      ...Object.keys(CONTROLS),
      ...Object.keys(OPINIONS),
      ...Object.keys(REVIEW_STATES),
    ];
    expect(codes.filter((c) => c && !SQL.includes(`'${c}'`))).toEqual([]);
    for (const c of Object.keys(CHECKS)) expect(SQL).toMatch(new RegExp(`[{,']${c}[,}']`));
  });
});

describe("refusals", () => {
  it("has words for every refusal of the database", () => {
    const codes = [...new Set([...SQL.matchAll(/raise exception '([a-z_]+)/g)].map((m) => m[1]!))];
    expect(codes.length).toBeGreaterThan(25);
    const fallback = companyErrorMessage(null);
    // Only somebody who is past the website meets a row that cannot be changed.
    expect(codes.filter((c) => c !== "locked_row" && companyErrorMessage({ message: `${c}: x` }) === fallback)).toEqual([]);
  });

  it("does not mix up codes that start alike", () => {
    const say = (code: string) => companyErrorMessage({ message: `${code}: x` });
    expect(say("incomplete_document")).not.toBe(say("incomplete"));
    expect(say("too_many_documents_for_claim")).not.toBe(say("too_many_documents"));
    expect(say("company_changed_status")).not.toBe(say("company_changed"));
  });
});

describe("reading statements", () => {
  it("reads what it knows and leaves out the rest", () => {
    const claims = parseClaims([claim, { ...claim, subject: "score" }, { ...claim, answer: "certified" }, null]);
    expect(claims).toHaveLength(1);
    expect(claims[0]).toMatchObject({ basis: "third_party", edition: "", documents: [{ title: "Certificate", expiresOn: "", reference: "" }] });
    expect(parseClaims(undefined)).toEqual([]);
  });

  it("keeps the label of a statement and of each document apart", () => {
    const a = parseAssurance([{ claim: "c", label: "expired", replaced_by: null, documents: [{ id: "d", label: "withdrawn", reviewed_at: null }] }]);
    expect(a.get("c")).toMatchObject({ label: "expired", replacedBy: "" });
    expect(a.get("c")?.documents.get("d")).toEqual({ label: "withdrawn", reviewedAt: "" });
    expect(labelOf(a.get("gone")?.label).name).toBe("Needs review");
  });

  it("reads what a company works with", () => {
    const data = {
      revision: 3,
      can_edit: true,
      claims: [claim],
      assurance: [],
      frameworks: [{ code: "iso_9001", name: "ISO 9001", applies_to: "organisation" }, {}],
      documents: [{ id: "d", title: "T", file_size: 2000, can_withdraw: true, published: true, used: 2 }],
      answers: [{ document: "T", opinion: "not_accepted", note: "Page 2 is missing." }],
    };
    expect(parseCompanyAssurance(data)).toMatchObject({
      revision: 3,
      canEdit: true,
      frameworks: [{ code: "iso_9001", appliesTo: "organisation" }],
      documents: [{ id: "d", fileSize: 2000, canWithdraw: true, published: true, used: 2, withdrawnAt: "" }],
      answers: [{ opinion: "not_accepted", note: "Page 2 is missing.", solution: "" }],
    });
    for (const odd of [null, {}, { ...data, documents: null }, { ...data, frameworks: null }]) expect(parseCompanyAssurance(odd)).toBeNull();
    expect(parseFrameworks({})).toBeNull();
  });

  it("reads the reviewers' list and one document", () => {
    expect(parseEvidenceList([{ version_id: "v", claim_id: "c", document_id: "d", state: "new", mine: true }, {}])).toMatchObject([
      { versionId: "v", state: "new", mine: true, aboutCompany: false },
    ]);
    expect(parseEvidenceList({})).toBeNull();
    const item = {
      version_id: "v",
      review_hash: "h",
      claim,
      identity: { legal_name: "Arms Limited" },
      document: { id: "d", file_hash: "f" },
      status: { label: "document_supplied" },
      reviews: [{ opinion: "document_verified", mine: true, exact: true }, { opinion: "not_accepted", detail: "Other words." }],
    };
    expect(parseEvidenceItem(item)).toMatchObject({ label: "document_supplied", own: false, identity: { legalName: "Arms Limited" }, reviews: [{ mine: true, exact: true }, { mine: false, exact: false, detail: "Other words." }] });
    for (const odd of [null, { ...item, claim: {} }, { ...item, document: null }, { ...item, review_hash: 1 }]) expect(parseEvidenceItem(odd)).toBeNull();
  });
});

describe("statements about standards", () => {
  const good = { framework: "iso_12100", stance: "followed", edition: "2010", detail: "The arm\r\nand its tray." };

  it("turns one choice into an answer and how it is known", () => {
    expect(parseStatement(reader(good), true)).toEqual({
      ok: true,
      value: { framework: "iso_12100", name: "", answer: "declared", basis: "followed", edition: "2010", detail: "The arm\nand its tray." },
    });
    const none = parseStatement(reader({ name: "EN 1", stance: "not_applicable", detail: "It has no wheels." }), true);
    expect(none.ok && [none.value.name, none.value.answer, none.value.basis]).toEqual(["EN 1", "not_applicable", ""]);
  });

  it("asks which one only when adding", () => {
    expect(errorsOf(parseStatement(reader({ ...good, framework: "" }), true))).toEqual(["framework"]);
    expect(errorsOf(parseStatement(reader({ ...good, name: "EN 1" }), true))).toEqual(["name"]);
    const changed = parseStatement(reader({ ...good, framework: "iso_9001" }), false);
    expect(changed.ok && changed.value.framework).toBe("");
  });

  it("needs a reason, and does not drop what was typed", () => {
    expect(errorsOf(parseStatement(reader({ ...good, stance: "toString" }), true))).toEqual(["stance"]);
    expect(errorsOf(parseStatement(reader({ ...good, detail: " " }), true))).toEqual(["detail"]);
    expect(errorsOf(parseStatement(reader({ framework: "x", stance: "not_applicable" }), true))).toEqual(["detail"]);
    expect(errorsOf(parseStatement(reader({ ...good, stance: "not_disclosed" }), true))).toEqual(["edition", "detail"]);
  });
});

describe("cybersecurity answers", () => {
  it("leaves a topic without an answer out, and asks for the words that an answer needs", () => {
    expect(parseSecurity(reader({ answer_a: "implemented", detail_a: "Signed.", answer_c: "not_implemented" }), ["a", "b", "c"])).toEqual({
      ok: true,
      value: { a: { answer: "implemented", detail: "Signed." }, c: { answer: "not_implemented", detail: "" } },
    });
    const bad = { answer_a: "implemented", answer_b: "partially_implemented", answer_c: "not_applicable", answer_d: "not_disclosed", detail_d: "x", detail_e: "x" };
    expect(errorsOf(parseSecurity(reader(bad), ["a", "b", "c", "d", "e"]))).toEqual(["detail_a", "detail_b", "detail_c", "detail_d", "answer_e"]);
  });
});

describe("documents", () => {
  const bytes = (s: string) => Uint8Array.from(Buffer.from(s, "latin1"));

  it("goes by the content and not by the name", () => {
    expect(evidenceKind(bytes("%PDF-1.7\n"))).toBe("pdf");
    expect(evidenceKind(bytes("\x89PNG\r\n\x1a\n."))).toBe("png");
    expect(evidenceKind(bytes("\xff\xd8\xff\xe0"))).toBe("jpg");
    for (const odd of ["", "%PDF-", "MZ\x90\0", "PK\x03\x04", "<html>%PDF-", "RIFF0000WEBP "]) expect(evidenceKind(bytes(odd))).toBeNull();
  });

  const good = { type: "certificate", title: "Certificate", issuer: "Example", scope: "The arm, version 2.", issued_on: "2026-02-28", rights: "yes" };
  const check = (change: Record<string, unknown>) => errorsOf(parseDocumentInput(reader({ ...good, ...change }), "2027-01-01"));

  it("checks what is known about a document before the file is sent on", () => {
    expect(parseDocumentInput(reader(good), "2027-01-01")).toMatchObject({ ok: true, value: { reference: "", expires_on: "" } });
    expect(check({ issued_on: "2027-01-02" })).toEqual(["issued_on"]);
    expect(check({ issued_on: "2026-02-30" })).toEqual(["issued_on"]);
    expect(check({ expires_on: "2026-02-27" })).toEqual(["expires_on"]);
    expect(check({ expires_on: "soon" })).toEqual(["expires_on"]);
    expect(check({ type: "seal", title: "x", issuer: "", scope: "All", rights: "" })).toEqual(["type", "title", "issuer", "scope", "rights"]);
  });

  it("shows sizes as people read them", () => {
    expect([formatSize(200), formatSize(2048), formatSize(1572864)]).toEqual(["1 KB", "2 KB", "1.5 MB"]);
  });
});

describe("a review", () => {
  const four = ["identity", "complete", "dates", "scope"];

  it("needs every check that the opinion rests on", () => {
    expect(parseReview("document_verified", [...four, "scope", "odd"], "")).toEqual({ ok: true, value: { opinion: "document_verified", checks: four, note: "" } });
    expect(errorsOf(parseReview("document_verified", four.slice(1), ""))).toEqual(["checks"]);
    expect(errorsOf(parseReview("independently_assessed", four, ""))).toEqual(["checks"]);
    expect(parseReview("independently_assessed", Object.keys(CHECKS), "").ok).toBe(true);
  });

  it("tells the company why a document is not accepted", () => {
    expect(errorsOf(parseReview("not_accepted", [], " "))).toEqual(["note"]);
    expect(errorsOf(parseReview("not_accepted", [], "Too short"))).toEqual(["note"]);
    expect(parseReview("not_accepted", [], "Page 2 is missing.").ok).toBe(true);
    expect(errorsOf(parseReview(null, [], ""))).toEqual(["opinion"]);
  });
});
