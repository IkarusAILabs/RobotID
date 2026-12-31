import { z } from "zod";

/** Parsers for the Studio RPCs (public.studio_entity, public.studio_sources). */

const referenceSchema = z.object({
  id: z.string(),
  quote: z.string(),
  verified: z.boolean(),
  locator: z.string().nullish(),
  publisher: z.string().nullish(),
  title: z.string().nullish(),
  url: z.string(),
  retrieved_at: z.string().nullish(),
  fetch_mode: z.string().nullish(),
});

const claimSchema = z.object({
  id: z.string(),
  property: z.string(),
  value_raw_text: z.string(),
  unit: z.string().nullish(),
  evidence_class: z.enum(["IV", "MD", "RD", "PR", "UC"]),
  confidence: z.number().nullish(),
  confidence_band: z.enum(["high", "medium", "low"]).nullish(),
  show_unverified_label: z.boolean().nullish(),
  capability_status: z.string().nullish(),
  rank: z.string(),
  status: z.string(),
  last_verified_at: z.string().nullish(),
  reverify_due_at: z.string().nullish(),
  written_by_me: z.boolean().nullish(),
  qualifiers_json: z.record(z.string(), z.unknown()).nullish(),
  deprecation_reason: z.string().nullish(),
  references: z.array(referenceSchema).default([]),
});

const entitySchema = z.object({
  id: z.string(),
  kind: z.string(),
  canonical_name: z.string(),
  slug: z.string(),
  model: z.string().nullish(),
  generation: z.string().nullish(),
  variant: z.string().nullish(),
  deployment_status_code: z.string().nullish(),
  deployment_status_evidenced_on: z.string().nullish(),
  maturity_label_code: z.string().nullish(),
  maturity_label_derived_code: z.string().nullish(),
  maturity_override_rationale: z.string().nullish(),
  summary: z.string().nullish(),
  non_affiliation_name: z.string().nullish(),
  status: z.string(),
  published_version_id: z.string().nullish(),
  created_by_me: z.boolean().nullish(),
  live_version_no: z.number().nullish(),
});

const gateSchema = z.object({
  submitted_by: z.string().nullish(),
  requires_policy: z.boolean(),
  requires_second: z.boolean(),
  editorial_ok: z.boolean(),
  policy_ok: z.boolean(),
  second_ok: z.boolean(),
  // STU-14; the defaults cover a database that does not have external reviews yet.
  requires_external: z.boolean().default(false),
  /** Claims marked as disputed allegations (EVD-07): they keep the external review compulsory. */
  disputed_claims: z.array(z.string()).default([]),
  external_ok: z.boolean().default(false),
  external_failed: z.boolean().default(false),
  external_reviews: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().nullish(),
        role: z.string().nullish(),
        scope: z.string().nullish(),
        reviewed_on: z.string().nullish(),
        document: z.string().nullish(),
        decision: z.string(),
        current: z.boolean(),
      }),
    )
    .default([]),
  // STU-11: every content-policy flag the profile has or had, active ones first.
  policy_flags: z
    .array(
      z.object({
        id: z.string(),
        flag: z.string(),
        reason: z.string(),
        reader_note: z.string().nullish(),
        set_on: z.string(),
        cleared_on: z.string().nullish(),
        cleared_reason: z.string().nullish(),
      }),
    )
    .default([]),
});

const studioEntitySchema = z.object({
  entity: entitySchema,
  claims: z.array(claimSchema).default([]),
  corrections: z
    .array(
      z.object({
        id: z.string(),
        summary: z.string(),
        logged_at: z.string(),
        corrected_version_no: z.number().nullish(),
        new_version_no: z.number().nullish(),
      }),
    )
    .default([]),
  gate: gateSchema,
  submitted_by_me: z.boolean().default(false),
  last_checks: z
    .object({ decision: z.string(), decided_at: z.string(), failures: z.array(z.string()).nullish() })
    .nullish(),
  reviews: z
    .array(
      z.object({
        stage: z.string(),
        decision: z.string(),
        notes: z.string().nullish(),
        decided_at: z.string(),
        by_me: z.boolean().nullish(),
        current: z.boolean().nullish(),
      }),
    )
    .default([]),
  versions: z
    .array(z.object({ version_no: z.number(), created_at: z.string(), change_summary: z.string().nullish() }))
    .default([]),
});

export type StudioEntity = z.infer<typeof studioEntitySchema>;
export type StudioClaim = z.infer<typeof claimSchema>;

export function parseStudioEntity(raw: unknown): StudioEntity | null {
  const parsed = studioEntitySchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const snapshotSchema = z.object({
  id: z.string(),
  retrieved_at: z.string(),
  fetch_mode: z.string(),
  archived_url: z.string().nullish(),
  text_length: z.number(),
  excerpt: z.string(),
});

const sourceSchema = z.object({
  id: z.string(),
  url: z.string(),
  publisher: z.string().nullish(),
  title: z.string().nullish(),
  tier: z.string(),
  state_linked: z.boolean().default(false),
  published_at: z.string().nullish(),
  snapshots: z.array(snapshotSchema).default([]),
});

export type StudioSource = z.infer<typeof sourceSchema>;

export function parseStudioSources(raw: unknown): StudioSource[] {
  const parsed = z.array(sourceSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** "Maker — Title (retrieved 2 Dec 2026)" for snapshot pickers. */
export function snapshotOptionLabel(source: StudioSource, snapshot: StudioSource["snapshots"][number]): string {
  const name = [source.publisher, source.title].filter(Boolean).join(" — ") || source.url;
  return `${name} (read ${snapshot.retrieved_at.slice(0, 10)})`;
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Atlas X 2" → "atlas-x-2". */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
