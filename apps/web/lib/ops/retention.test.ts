import { describe, expect, it } from "vitest";
import { KIND_LABELS, needsAttention, parsePeriods, parseReason, parseRetention, retentionErrorMessage } from "./retention";

const payload = {
  enabled: false,
  approved_by: null,
  approved_on: null,
  reason: "Proposed periods.",
  kinds: [{ kind: "error_report", unit: "months", min: 1, max: 84, period: 12, waiting: 3 }],
  health: {
    overdue_accounts: 0,
    stuck_sign_ins: 0,
    overdue_requests: 0,
    jobs: [{ job: "purge_auth_users", state: "ok", last_run: "2026-12-31T03:47:00Z", rows: 0, error: null }],
  },
};

describe("retention settings", () => {
  it("reads the settings and a clean bill of health", () => {
    const r = parseRetention(payload)!;
    expect(r).toMatchObject({ enabled: false, approvedBy: null, problems: [] });
    expect(r.kinds[0]).toMatchObject({ label: KIND_LABELS.error_report, period: 12, waiting: 3 });
    expect(needsAttention(r)).toBe(false);
  });

  it("refuses a payload it does not understand, rather than showing defaults", () => {
    for (const odd of [null, [], "x", {}, { ...payload, enabled: "no" }, { ...payload, kinds: [] }, { ...payload, health: null },
      { ...payload, kinds: [{ ...payload.kinds[0], period: null }] }])
      expect(parseRetention(odd)).toBeNull();
  });

  it("says when rows could not be counted", () => {
    expect(parseRetention({ ...payload, kinds: [{ ...payload.kinds[0], waiting: null }] })!.kinds[0]!.waiting).toBeNull();
  });

  it("reports late deletions and jobs", () => {
    const late = parseRetention({ ...payload, health: { ...payload.health, overdue_accounts: 1, stuck_sign_ins: 2 } })!;
    expect(late.problems).toEqual([
      "1 account should have been erased and is still here.",
      "2 erased accounts still have a sign-in record.",
    ]);
    expect(needsAttention(late)).toBe(true);
    const job = (state: unknown) => parseRetention({ ...payload, health: { ...payload.health, jobs: [{ job: "purge_expired", state }] } })!;
    expect(needsAttention(job("late"))).toBe(true);
    expect(needsAttention(job("waiting"))).toBe(false);
    expect(needsAttention(job("something new"))).toBe(true);
  });

  it("does not read a missing count as none", () => {
    expect(needsAttention(parseRetention({ ...payload, health: { jobs: [] } })!)).toBe(true);
  });
});

describe("the forms", () => {
  it("needs a whole number for every period", () => {
    const all = Object.fromEntries(Object.keys(KIND_LABELS).map((k) => [k, " 30 "]));
    const good = parsePeriods((n) => all[n]);
    expect(good.ok && good.periods.error_report).toBe(30);
    for (const bad of ["", "-1", "1.5", "12 months", "99999", null]) {
      const r = parsePeriods((n) => (n === "auth_log" ? bad : all[n]));
      expect(!r.ok && Object.keys(r.fieldErrors)).toEqual(["auth_log"]);
    }
  });

  it("needs a reason", () => {
    expect(parseReason("  Agreed on 3 January  ")).toEqual({ ok: true, reason: "Agreed on 3 January" });
    expect(parseReason("short").ok).toBe(false);
    expect(parseReason("x".repeat(501)).ok).toBe(false);
  });

  it("explains refusals without repeating database text", () => {
    expect(retentionErrorMessage({ message: "approval_required: record" })).toMatch(/who approved/);
    expect(retentionErrorMessage({ message: "invalid_period: auth_log must be 30 to 730 days" })).toBe(
      "Sign-in log, including email addresses: must be 30 to 730 days.",
    );
    expect(retentionErrorMessage({ message: "relation ops.secret" })).toBe("The change was not saved. Please try again.");
  });
});
