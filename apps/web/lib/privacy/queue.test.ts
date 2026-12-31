import { describe, expect, it } from "vitest";
import { historyText, isUnderageReason, nextStatuses, parseQueue, queueErrorMessage, queueTab, rowFlags, validateLog } from "./queue";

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
  identity_status: "not_checked" as const,
  identity_method: null,
  response_channel: null,
  owner_email: null,
  mine: false,
  history: [],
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
    expect(parseQueue([])).toEqual([]);
    expect(parseQueue([{ ...row, status: "lost" }])).toBeNull();
    expect(parseQueue(null)).toBeNull();
  });

  it("only offers forward moves", () => {
    expect(nextStatuses("acknowledged")).toEqual(["acknowledged", "in_progress", "responded", "closed"]);
    expect(nextStatuses("closed")).toEqual(["closed"]);
  });

  it("flags overdue and soon-due rows", () => {
    expect(rowFlags(row)).toEqual([]);
    expect(rowFlags({ ...row, ack_overdue: true, overdue: true })).toEqual(["Acknowledgement overdue", "Response overdue"]);
    expect(rowFlags({ ...row, due_soon: true })).toEqual(["Due within 7 days"]);
    expect(rowFlags({ ...row, kind: "access" })).toEqual(["Identity not confirmed"]);
    expect(rowFlags({ ...row, kind: "access", identity_status: "confirmed" })).toEqual([]);
  });

  it("tells the history in words", () => {
    const step = { at: "2026-12-31T12:00:00Z", by: null, status: "received", status_before: "received", identity: "asked",
      identity_before: "not_checked", owner_changed: true, extended: false };
    expect(historyText(step)).toBe("identity: we have asked for more; owner changed");
    expect(historyText({ ...step, status: "responded", identity_before: "asked", owner_changed: false })).toBe("moved to responded");
    expect(historyText({ ...step, status_before: null, identity: "not_checked", identity_before: null, owner_changed: false })).toBe("logged");
    expect(historyText({ ...step, identity: null, identity_before: null, owner_changed: false })).toBe("details updated");
  });

  it("validates logged requests", () => {
    const base = { kind: "complaint", channel: "email", receivedOn: "2026-12-10", details: "About my data", contactEmail: "", accountEmail: "" };
    expect(validateLog(base, "2026-12-14")).toEqual({});
    expect(validateLog({ ...base, receivedOn: "2026-12-20" }, "2026-12-14")).toHaveProperty("log-received");
    expect(validateLog({ ...base, kind: "erasure" }, "2026-12-14")).toHaveProperty("log-details");
    expect(validateLog({ ...base, kind: "erasure", details: "", contactEmail: "a@b.co" }, "2026-12-14")).toEqual({});
    expect(validateLog({ ...base, kind: "objection" }, "2026-12-14")).toEqual({});
    expect(validateLog({ ...base, kind: "export" }, "2026-12-14")).toHaveProperty("log-kind");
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
