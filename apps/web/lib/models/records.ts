import { z } from "zod";

/**
 * Licensed 3D models of real robots: what the Studio RPC and the public RPC return
 * (migration 20261229000001_model_assets.sql), parsed defensively.
 */

export const STORAGE_BUCKET = "assets-3d";
export const MODEL_PATH_PATTERN = /^models\/[0-9a-f]{64}\.glb$/;
export const FALLBACK_PATH_PATTERN = /^fallbacks\/[0-9a-f]{64}\.(png|webp|jpg)$/;
export const SHA256_PATTERN = /^[0-9a-f]{64}$/;

/** SPDX ids the database accepts (studio_save_asset_licence). */
export const SPDX_ALLOWED = ["BSD-3-Clause", "BSD-2-Clause", "MIT", "Apache-2.0", "CC-BY-4.0", "CC0-1.0"] as const;

export const CHECK_LABELS: Record<string, string> = { pending: "Not checked", pass: "Passed", fail: "Failed" };
export const LICENCE_STATUS_LABELS: Record<string, string> = {
  incomplete: "Waiting for review",
  complete: "Reviewed and complete",
  under_counsel_review: "With counsel",
  rejected: "Rejected",
};
export const FIDELITY_LABELS: Record<string, string> = {
  genuine_model: "The maker's own model",
  derived_from_open_model: "Converted from an open model",
  illustrative_asset: "Illustrative",
};

/** Public address of a file in the models bucket, or null for a path that is not ours. */
export function storageUrl(supabaseUrl: string | null | undefined, path: string): string | null {
  if (!supabaseUrl || !(MODEL_PATH_PATTERN.test(path) || FALLBACK_PATH_PATTERN.test(path))) return null;
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${STORAGE_BUCKET}/${path}`;
}

const nullableText = z.string().nullable().optional().transform((v) => v ?? null);
const nullableInt = z.number().int().nullable().optional().transform((v) => v ?? null);
const fallbackSchema = z
  .object({ storage_path: z.string(), alt_text: z.string() })
  .nullable()
  .optional()
  .transform((v) => (v ? { storagePath: v.storage_path, altText: v.alt_text } : null));

const licenceSchema = z.object({
  id: z.string(),
  status: z.string(),
  source_repo: nullableText,
  pinned_version: nullableText,
  spdx_id: nullableText,
  licence_file_sha256: nullableText,
  licence_text_sha256: nullableText,
  licence_text: nullableText,
  attribution: nullableText,
  notice_text: nullableText,
  statement_of_changes: nullableText,
  trademark_notes: nullableText,
  logo_removed: z.boolean().nullable().optional().transform((v) => v ?? null),
  rights_holder: nullableText,
  reviewed_on: nullableText,
  written_by_me: z.boolean().nullable().optional().transform((v) => v === true),
  reviewed_by_me: z.boolean().nullable().optional().transform((v) => v === true),
  models: z.number().int().nonnegative(),
});
export type StudioLicence = z.output<typeof licenceSchema>;

const modelSchema = z.object({
  id: z.string(),
  status: z.string(),
  archived: z.boolean(),
  entity_id: z.string(),
  entity_name: z.string(),
  entity_slug: z.string(),
  entity_published: z.boolean(),
  licence_id: z.string(),
  licence_status: z.string(),
  spdx_id: nullableText,
  attribution: nullableText,
  storage_path: z.string(),
  fidelity_label: z.string(),
  fidelity_note: nullableText,
  triangle_count: nullableInt,
  draw_calls: nullableInt,
  file_size_bytes: nullableInt,
  named_nodes: z.array(z.string()),
  device_budget_result: z.string(),
  content_policy_check: z.string(),
  fallback: fallbackSchema,
  uploaded_by_me: z.boolean().nullable().optional().transform((v) => v === true),
});
export type StudioModel = z.output<typeof modelSchema>;

export interface ModelBudget {
  triangles: number;
  drawCalls: number;
  fileSizeBytes: number;
}

export interface StudioModels {
  canReview: boolean;
  budget: ModelBudget;
  licences: StudioLicence[];
  models: StudioModel[];
}

const DEFAULT_BUDGET: ModelBudget = { triangles: 150_000, drawCalls: 100, fileSizeBytes: 15 * 1024 * 1024 };

function each<T extends z.ZodType>(schema: T, raw: unknown): z.output<T>[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const p = schema.safeParse(r);
    return p.success ? [p.data] : [];
  });
}

export function parseStudioModels(raw: unknown): StudioModels {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const b = o.budget && typeof o.budget === "object" ? (o.budget as Record<string, unknown>) : {};
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    canReview: o.can_review === true,
    budget: {
      triangles: num(b.triangles, DEFAULT_BUDGET.triangles),
      drawCalls: num(b.draw_calls, DEFAULT_BUDGET.drawCalls),
      fileSizeBytes: num(b.file_size_bytes, DEFAULT_BUDGET.fileSizeBytes),
    },
    licences: each(licenceSchema, o.licences),
    models: each(modelSchema, o.models),
  };
}

/** True when the measured model is within the hard budget the database enforces at "pass". */
export function withinBudget(m: Pick<StudioModel, "triangle_count" | "draw_calls" | "file_size_bytes">, b: ModelBudget): boolean {
  return (
    m.triangle_count !== null &&
    m.draw_calls !== null &&
    m.file_size_bytes !== null &&
    m.triangle_count <= b.triangles &&
    m.draw_calls <= b.drawCalls &&
    m.file_size_bytes <= b.fileSizeBytes
  );
}

const publishedSchema = z.object({
  slug: z.string(),
  name: z.string(),
  storage_path: z.string().regex(MODEL_PATH_PATTERN),
  fidelity_label: z.string(),
  fidelity_note: nullableText,
  attribution: z.string(),
  spdx_id: z.string(),
  rights_holder: nullableText,
  source_repo: z.string(),
  pinned_version: z.string(),
  statement_of_changes: z.string(),
  notice_text: nullableText,
  licence_text: z.string(),
  fallback: fallbackSchema,
});
export type PublishedModel = z.output<typeof publishedSchema>;

/** Live models; one without a published 2D fallback is left out (the 2D view must exist). */
export function parsePublishedModels(raw: unknown): PublishedModel[] {
  return each(publishedSchema, raw).filter((m) => m.fallback !== null && FALLBACK_PATH_PATTERN.test(m.fallback.storagePath));
}

/** Anchor for a model's entry on the licences page. */
export function licenceAnchor(slug: string): string {
  return `model-${slug}`;
}
