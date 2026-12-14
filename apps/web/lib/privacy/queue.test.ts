import { describe, expect, it } from "vitest";
import { isUnderageReason, nextStatuses, parseQueue, queueErrorMessage, queueTab, rowFlags, validateLog } from "./queue";

const row = {
  id: "r1",
  reference: "DP-0123456789AB",
  kind: "complaint",
  channel: "web_form",
  status: "received" as const,
  requested_at: "2026-12-01T12:00:00Z",
  acknowledge_by: "2026-12-31T12:00:00Z",
  acknowledged_at: null,
  due_by: "2027-01-01T12:00:00Z",
  extended_until: null,
  extension_reason: null,
  responded_at: null,
  completed_at: null,
  contact_email: null,
  details: "Text",
  outcome_note: null,
  has_account: false,
  account_pending_deletion: false,
  ack_overdue: false,
  overdue: false,
  due_soon: false,
};

describe("data-rights queue", () => {
  it("defaults to the complaints tab", () => {
    expect(queueTab("requests")).toBe("requests");
    expect(queueTab("nope")).toBe("complaints");
    expect(queueTab(undefined)).toBe("complaints");
  });

  it("parses rows and refuses malformed ones", () => {
    expect(parseQueue([row])).toHaveLength(1);
    expect(parseQueue([{ ...row, status: "lost" }])).toEqual([]);
  });

  it("only offers forward moves", () => {
    expect(nextStatuses("acknowledged")).toEqual(["acknowledged", "in_progress", "responded", "closed"]);
    expect(nextStatuses("closed")).toEqual(["closed"]);
  });

  it("flags overdue and soon-due rows", () => {
    expect(rowFlags(row)).toEqual([]);
    expect(rowFlags({ ...row, ack_overdue: true, overdue: true })).toEqual(["Acknowledgement overdue", "Response overdue"]);
    expect(rowFlags({ ...row, due_soon: true })).toEqual(["Due within 7 days"]);
  });

  it("validates logged requests", () => {
    const base = { kind: "complaint", channel: "email", receivedOn: "2026-12-10", details: "About my data", contactEmail: "", accountEmail: "" };
    expect(validateLog(base, "2026-12-14")).toEqual({});
    expect(validateLog({ ...base, receivedOn: "2026-12-20" }, "2026-12-14")).toHaveProperty("log-received");
    expect(validateLog({ ...base, kind: "erasure" }, "2026-12-14")).toHaveProperty("log-details");
    expect(validateLog({ ...base, kind: "erasure", details: "", contactEmail: "a@b.co" }, "2026-12-14")).toHaveProperty("log-contact");
    expect(validateLog({ ...base, accountEmail: "nope" }, "2026-12-14")).toHaveProperty("log-account");
  });

  it("words database errors", () => {
    expect(queueErrorMessage({ message: "status_backwards: x" })).toMatch(/cannot move back/);
    expect(queueErrorMessage({ message: "staff_accounts_are_offboarded_by_admins" })).toMatch(/staff role/);
    expect(queueErrorMessage(null)).toMatch(/not saved/);
  });

  it("accepts only listed underage reasons", () => {
    expect(isUnderageReason("reported_by_parent")).toBe(true);
    expect(isUnderageReason("because")).toBe(false);
  });
});
