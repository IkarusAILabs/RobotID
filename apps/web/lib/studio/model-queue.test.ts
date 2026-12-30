import { describe, expect, it } from "vitest";
import { parseStudioModels } from "../models/records";
import { licenceGaps, liveModelsUsing, modelQueue, modelSteps, nextForLicence, nextForModel } from "./model-queue";

const HASH = "a".repeat(64);
const licence = (over: Record<string, unknown> = {}) => ({
  id: "l1",
  status: "incomplete",
  source_repo: "https://example.test/repo",
  pinned_version: "v1",
  spdx_id: "MIT",
  licence_file_sha256: HASH,
  licence_text_sha256: HASH,
  licence_text: "Text",
  attribution: "Test Lab",
  statement_of_changes: "Converted",
  logo_removed: true,
  models: 1,
  ...over,
});
const model = (over: Record<string, unknown> = {}) => ({
  id: "m1",
  status: "draft",
  archived: false,
  entity_id: "e1",
  entity_name: "Test Bot",
  entity_slug: "test-bot",
  entity_published: true,
  licence_id: "l1",
  licence_status: "complete",
  storage_path: "models/x.glb",
  fidelity_label: "derived_from_open_model",
  triangle_count: 1000,
  draw_calls: 10,
  file_size_bytes: 1000,
  named_nodes: [],
  device_budget_result: "pass",
  content_policy_check: "pass",
  fallback: { storage_path: "fallbacks/x.png", alt_text: "A robot" },
  ...over,
});
const state = (l: Record<string, unknown>[] = [], m: Record<string, unknown>[] = [], canReview = true) =>
  parseStudioModels({ can_review: canReview, licences: l.map(licence), models: m.map(model) });
const licenceStep = (over: Record<string, unknown>, canReview = true) => nextForLicence(state([over]).licences[0]!, canReview);
const modelStep = (over: Record<string, unknown>, canReview = true) => nextForModel(state([], [over]).models[0]!, state([], [], canReview));

describe("licence records", () => {
  it("lists what the database would refuse", () => {
    expect(licenceGaps(state([{}]).licences[0]!)).toEqual([]);
    expect(licenceGaps(state([{ spdx_id: null, logo_removed: null }]).licences[0]!)).toEqual([
      "the licence",
      "confirmation that logos and decals are gone",
    ]);
    expect(licenceGaps(state([{ licence_text_sha256: "b".repeat(64) }]).licences[0]!)).toEqual(["a licence text that matches its hash"]);
  });

  it("gives the review to a reviewer who did not write it", () => {
    expect(licenceStep({})).toMatchObject({ title: "Review the licence record", mine: true });
    expect(licenceStep({ written_by_me: true })).toMatchObject({ mine: false });
    expect(licenceStep({}, false)).toMatchObject({ mine: false });
    expect(licenceStep({ status: "complete" })).toBeNull();
    expect(licenceStep({ status: "rejected" }, false)).toMatchObject({ mine: true });
  });

  it("leaves an unfinished record to its writer, so the reviewer can still review it", () => {
    expect(licenceStep({ attribution: null })).toMatchObject({ title: "Finish the licence record", mine: false });
    expect(licenceStep({ attribution: null }, false)).toMatchObject({ mine: true });
  });
});

describe("models", () => {
  it("names one next step, in working order", () => {
    const pending = { device_budget_result: "pending", content_policy_check: "pending" };
    expect(modelStep({ fallback: null, ...pending })?.title).toBe("Add the 2D image");
    expect(modelStep(pending)).toMatchObject({ title: "Record the checks", mine: true });
    expect(modelStep({ ...pending, uploaded_by_me: true })).toMatchObject({ title: "Wait for the checks", mine: false });
    expect(modelStep({ ...pending, triangle_count: 9_000_000 })?.title).toBe("Replace the model");
    expect(modelStep({ content_policy_check: "fail" })?.title).toBe("Replace the model");
    expect(modelStep({ licence_status: "incomplete" })).toMatchObject({ title: "Wait for its licence record", mine: false });
    expect(modelStep({ entity_published: false })?.title).toBe("Wait for the profile");
    expect(modelStep({})).toMatchObject({ title: "Publish the model", mine: true });
    expect(modelStep({}, false)).toMatchObject({ title: "Wait for publishing", mine: false });
    expect(modelStep({ status: "published" })).toBeNull();
  });

  it("shows five steps with a failed check apart", () => {
    const s = state([], [{ content_policy_check: "fail", entity_published: false }]);
    expect(modelSteps(s.models[0]!, s.budget).map((x) => x.state)).toEqual(["done", "done", "done", "failed", "todo"]);
  });
});

describe("modelQueue", () => {
  it("links each item to its own page, and leaves out what is finished or taken off", () => {
    const s = state([{}, { id: "l2", status: "complete" }], [{}, { id: "m2", archived: true }, { id: "m3", status: "published" }]);
    expect(modelQueue(s).map((i) => i.href)).toEqual(["/studio/models/licences#licence-l1", "/studio/models#model-m1"]);
    expect(liveModelsUsing(s, "l1").map((m) => m.id)).toEqual(["m1", "m3"]);
  });
});
