import { describe, expect, it } from "vitest";
import { parseAnswer, parseCompaniesAdmin, parseMyReports, parseReport, parseReports, reportSubject } from "./reports";

describe("reports", () => {
  it("needs a reason from the list and an explanation", () => {
    expect(parseReport("harmful", "  It tips over.\r\nTwice.  ")).toEqual({ ok: true, reason: "harmful", details: "It tips over.\nTwice." });
    const bad = parseReport("toString", "short");
    expect(bad.ok ? null : Object.keys(bad.fieldErrors)).toEqual(["reason", "details"]);
    expect(parseReport("other", "x".repeat(2001)).ok).toBe(false);
  });

  it("needs a decision and an answer", () => {
    expect(parseAnswer("no", "It can stay as it is.")).toEqual({ ok: true, acted: false, answer: "It can stay as it is." });
    const bad = parseAnswer(null, "no");
    expect(bad.ok ? null : Object.keys(bad.fieldErrors)).toEqual(["acted", "answer"]);
  });

  it("reads what the database returns, and nothing else", () => {
    for (const odd of [null, {}, "x"]) expect(parseMyReports(odd)).toBeNull();
    expect(parseMyReports([{ id: "a", reason: "rights", solution: null, status: "acted", answer: "Removed." }, { reason: "x" }])).toEqual([
      { id: "a", at: "", company: "", solution: "", reason: "It uses someone's work or name without permission", status: "acted", answer: "Removed.", enquiry: false },
    ]);
    for (const odd of [null, [], { open: [] }]) expect(parseReports(odd)).toBeNull();
    const r = parseReports({ open: [{ id: "a", details: "Text", version_id: null }, { id: "b", version_id: "v" }], closed: [] });
    expect(r?.open.map((o) => o.versionId)).toEqual([null, "v"]);
    const about = parseReports({ open: [{ id: "a", company: "A", enquiry: true }, { id: "b", company: "A", solution: "Arm" }, { id: "c", company: "A" }], closed: [] });
    expect(about?.open.map(reportSubject)).toEqual(["An enquiry to A", "Arm, A", "Inside A"]);
  });

  it("reads the companies an admin can suspend", () => {
    expect(parseCompaniesAdmin(null)).toBeNull();
    expect(
      parseCompaniesAdmin({ open_reports: 2, open_objections: 1, companies: [{ id: "a", name: "A", status: "suspended", members: 1, note: "Why", mine: true }, { id: "b", status: "odd" }] }),
    ).toEqual({
      openReports: 2,
      openObjections: 1,
      companies: [{ id: "a", name: "A", status: "suspended", members: 1, createdAt: "", note: "Why", mine: true }],
    });
  });
});
