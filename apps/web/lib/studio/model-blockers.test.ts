import { describe, expect, it } from "vitest";
import { parseStudioModels } from "../models/records";
import { blockingModels } from "./model-blockers";

const model = (over: Record<string, unknown> = {}) => ({
  id: "m1",
  status: "draft",
  archived: false,
  entity_id: "e1",
  entity_name: "Test Bot",
  entity_slug: "test-bot",
  entity_published: false,
  licence_id: "l1",
  licence_status: "complete",
  storage_path: "models/x.glb",
  fidelity_label: "derived_from_open_model",
  named_nodes: [],
  device_budget_result: "pass",
  content_policy_check: "pass",
  uploaded_by_me: false,
  ...over,
});
const state = (m: Record<string, unknown>, over: { can_review?: boolean; written_by_me?: boolean } = {}) =>
  parseStudioModels({
    can_review: over.can_review ?? true,
    licences: [{ id: "l1", status: "incomplete", written_by_me: over.written_by_me ?? false, models: 1 }],
    models: [model(m)],
  });

describe("blockingModels", () => {
  it("is empty when the model is finished, taken off or on another profile", () => {
    expect(blockingModels(state({}), "e1")).toEqual([]);
    expect(blockingModels(state({ licence_status: "incomplete", archived: true }), "e1")).toEqual([]);
    expect(blockingModels(state({ licence_status: "incomplete" }), "e2")).toEqual([]);
  });

  it("says who can review the licence record, and links to it", () => {
    const first = (s: ReturnType<typeof state>) => blockingModels(s, "e1")[0]?.problems[0];
    const m = { licence_status: "incomplete" };
    expect(first(state(m))).toMatchObject({ mine: true, href: "/studio/models/licences#licence-l1" });
    expect(first(state(m, { written_by_me: true }))).toMatchObject({ mine: false });
    expect(first(state(m, { written_by_me: true }))?.fix).toContain("You wrote");
    expect(first(state(m, { can_review: false }))).toMatchObject({ mine: false });
    expect(first(state({ licence_status: "rejected" }))?.what).toContain("rejected");
  });

  it("names the checks that are missing, and tells a failed check apart", () => {
    const waiting = blockingModels(state({ device_budget_result: "pending", content_policy_check: "pending" }), "e1")[0];
    expect(waiting?.draft).toBe(true);
    expect(waiting?.problems).toHaveLength(1);
    expect(waiting?.problems[0]).toMatchObject({ mine: true, href: "/studio/models#model-m1" });
    expect(waiting?.problems[0]?.what).toContain("device budget and content check");
    expect(blockingModels(state({ device_budget_result: "pending", uploaded_by_me: true }), "e1")[0]?.problems[0]?.mine).toBe(false);
    expect(blockingModels(state({ content_policy_check: "fail" }), "e1")[0]?.problems[0]?.fix).toContain("Drop this model");
  });
});
