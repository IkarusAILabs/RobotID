import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePublishedModels, parseStudioModels, SPDX_ALLOWED, storageUrl, withinBudget } from "./records";

const hash = "a".repeat(64);
const published = {
  slug: "model-bot",
  name: "Model Bot",
  storage_path: `models/${hash}.glb`,
  fidelity_label: "derived_from_open_model",
  fidelity_note: null,
  attribution: "Test Maker",
  spdx_id: "BSD-3-Clause",
  rights_holder: "Test Maker",
  source_repo: "https://example.test/bot",
  pinned_version: "abc123",
  statement_of_changes: "Converted to GLB.",
  notice_text: null,
  licence_text: "Permission is granted.",
  fallback: { storage_path: `fallbacks/${hash}.png`, alt_text: "Model Bot standing." },
};

describe("storageUrl", () => {
  it("builds public addresses only for our own content-hashed paths", () => {
    expect(storageUrl("https://db.example.test/", `models/${hash}.glb`)).toBe(
      `https://db.example.test/storage/v1/object/public/assets-3d/models/${hash}.glb`,
    );
    expect(storageUrl("https://db.example.test", "../secrets.glb")).toBeNull();
    expect(storageUrl(null, `models/${hash}.glb`)).toBeNull();
  });
});

describe("parsePublishedModels", () => {
  it("keeps complete models and drops any without a 2D image or with a foreign path", () => {
    expect(parsePublishedModels([published])).toHaveLength(1);
    expect(parsePublishedModels([{ ...published, fallback: null }])).toEqual([]);
    expect(parsePublishedModels([{ ...published, storage_path: "https://elsewhere.test/m.glb" }])).toEqual([]);
    expect(parsePublishedModels("nope")).toEqual([]);
  });
});

describe("parseStudioModels", () => {
  it("reads the budget and tolerates a missing or odd payload", () => {
    const s = parseStudioModels({ can_review: true, budget: { triangles: 1, draw_calls: 2, file_size_bytes: 3 }, licences: [{}], models: [] });
    expect(s.canReview).toBe(true);
    expect(s.budget).toEqual({ triangles: 1, drawCalls: 2, fileSizeBytes: 3 });
    expect(s.licences).toEqual([]);
    expect(parseStudioModels(null).budget.triangles).toBe(150_000);
  });
});

describe("withinBudget", () => {
  const b = { triangles: 150_000, drawCalls: 100, fileSizeBytes: 15 * 1024 * 1024 };
  it("passes only measured models inside every limit", () => {
    expect(withinBudget({ triangle_count: 99_000, draw_calls: 33, file_size_bytes: 1_200_000 }, b)).toBe(true);
    expect(withinBudget({ triangle_count: 400_000, draw_calls: 33, file_size_bytes: 1_200_000 }, b)).toBe(false);
    expect(withinBudget({ triangle_count: null, draw_calls: 33, file_size_bytes: 1_200_000 }, b)).toBe(false);
  });
});

describe("the database rules", () => {
  const sql = readFileSync(join(__dirname, "../../../../supabase/migrations/20261229000001_model_assets.sql"), "utf8");
  it("accepts the same licences as the Studio form", () => {
    const list = /v_spdx not in \(([^)]*)\)/.exec(sql)?.[1] ?? "";
    expect(list.split(",").map((s) => s.trim().replace(/'/g, ""))).toEqual([...SPDX_ALLOWED]);
  });
  it("has the budget the Studio shows by default", () => {
    expect(sql).toContain('{"triangles": 150000, "draw_calls": 100, "file_size_bytes": 15728640}');
  });
});
