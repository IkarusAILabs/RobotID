import { z } from "zod";
import type { EvidenceClass, Maturity } from "@platform/ui";
import type { AutonomyAssessment } from "./autonomy";
import { parseAutonomy } from "./autonomy-parse";

/**
 * Parser for `public.evidence_profiles.snapshot_json`: the immutable published version built
 * by editorial.build_entity_snapshot. Pages render only from this, never from live rows
 * (J04 step 1). Unknown fields are ignored; a malformed claim or reference is dropped rather
 * than crashing the page.
 */
const isoDay = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return m ? (m[1] ?? null) : null;
};

const referenceSchema = z.object({
  publisher: z.string().nullish(),
  title: z.string().nullish(),
  url: z.string().nullish(),
  published_at: z.string().nullish(),
  retrieved_at: z.string().nullish(),
  fetch_mode: z.string().nullish(),
  archived_url: z.string().nullish(),
  quote_verbatim: z.string(),
  locator: z.string().nullish(),
});

const claimSchema = z.object({
  id: z.string(),
  property: z.string(),
  value_raw_text: z.string(),
  unit: z.string().nullish(),
  evidence_class: z.enum(["IV", "MD", "RD", "PR", "UC"]),
  confidence_band: z.enum(["high", "medium", "low"]).nullish(),
  show_unverified_label: z.boolean().nullish(),
  is_allegation_disputed: z.boolean().nullish(),
  inference: z.boolean().nullish(),
  last_verified_at: z.string().nullish(),
  reverify_due_at: z.string().nullish(),
  capability_status: z.enum(["demonstrated", "claimed", "target"]).nullish(),
  capability: z.object({ slug: z.string(), name: z.string() }).nullish(),
  qualifiers_json: z.record(z.string(), z.unknown()).nullish(),
  references: z.array(z.unknown()).nullish(),
});

const entitySchema = z.object({
  slug: z.string(),
  canonical_name: z.string(),
  kind: z.string().nullish(),
  model: z.string().nullish(),
  generation: z.string().nullish(),
  variant: z.string().nullish(),
  deployment_status: z.string().nullish(),
  deployment_status_name: z.string().nullish(),
  deployment_status_evidenced_on: z.string().nullish(),
  maturity_label: z.string().nullish(),
  summary: z.string().nullish(),
  non_affiliation_name: z.string().nullish(),
  last_verified_at: z.string().nullish(),
  categories: z.array(z.string()).nullish(),
  body_form: z.string().nullish(),
});

const snapshotSchema = z.object({
  entity: entitySchema,
  claims: z.array(z.unknown()).nullish(),
  autonomy: z.unknown().optional(),
  content_note: z.string().nullish(),
});

export interface ProfileReference {
  publisher: string | null;
  title: string | null;
  url: string | null;
  publishedOn: string | null;
  retrievedOn: string | null;
  fetchModeLabel: string;
  archivedUrl: string | null;
  quote: string;
  locator: string | null;
}

export interface ProfileClaim {
  id: string;
  property: string;
  value: string;
  unit: string | null;
  evidenceClass: EvidenceClass;
  confidence: "high" | "medium" | "low" | null;
  unverified: boolean;
  /** An allegation someone contests (EVD-07). Always shown with DISPUTED_LABEL, never as a fact. */
  disputed: boolean;
  /** For a disputed claim: who disputes it and what they say. */
  disputeNote?: string | null;
  inference: boolean;
  lastVerified: string | null;
  /** When the claim is next due for re-verification (POL-14), from the snapshot. */
  reverifyDue: string | null;
  /** Kind of work this claim is about (readiness, #DL170), when an editor tagged it. */
  taskGroup: string | null;
  /** For capability claims: demonstrated, claimed or target. */
  capabilityStatus: "demonstrated" | "claimed" | "target" | null;
  /** For capability claims an editor classed (Connections, EP-17). */
  capabilityClass: { slug: string; name: string } | null;
  references: ProfileReference[];
}

export interface ProfileSnapshot {
  slug: string;
  name: string;
  modelLine: string | null;
  deploymentStatus: string | null;
  /** content.deployment_statuses code, e.g. "commercially_available". */
  deploymentStatusCode: string | null;
  deploymentStatusDiscontinued: boolean;
  deploymentEvidencedOn: string | null;
  maturity: Maturity | null;
  summary: string | null;
  nonAffiliationName: string | null;
  /** The profile's own date, or else the oldest claim check (the conservative reading). */
  lastVerified: string | null;
  /** The earliest re-verification date among the claims, if any snapshot carries one. */
  nextCheckDue: string | null;
  /** Universe category codes set on the profile in the Studio (lib/universe/categories.ts). */
  categories: string[];
  /** Body plan code set in the Studio (lib/universe/body-forms.ts), or null. */
  bodyForm: string | null;
  /** Flagged "2D only" in the Studio. Not in the snapshot: the loaders fill it in (two-d-only.ts). */
  twoDOnly: boolean;
  /** Per mode and context (EVD-05); empty for versions published before it was assessed. */
  autonomy: AutonomyAssessment[];
  /** What readers are told before the page, when it mentions something distressing (STU-11). */
  contentNote: string | null;
  claims: ProfileClaim[];
}

const MATURITY = new Set<string>(["existing", "emerging", "speculative"]);

/** Public wording for how a source was read (mirrors public.claim_sources.fetch_mode_label). */
export function fetchModeLabel(mode: string | null | undefined): string {
  if (mode === "full") return "read in full";
  if (mode === "snippet_only") return "seen as search summary only";
  return "not read in full";
}

function parseReference(raw: unknown): ProfileReference | null {
  const r = referenceSchema.safeParse(raw);
  if (!r.success) return null;
  const url = r.data.url && /^https?:\/\//.test(r.data.url) ? r.data.url : null;
  const archived = r.data.archived_url && /^https?:\/\//.test(r.data.archived_url) ? r.data.archived_url : null;
  return {
    publisher: r.data.publisher ?? null,
    title: r.data.title ?? null,
    url,
    publishedOn: isoDay(r.data.published_at),
    retrievedOn: isoDay(r.data.retrieved_at),
    fetchModeLabel: fetchModeLabel(r.data.fetch_mode),
    archivedUrl: archived,
    quote: r.data.quote_verbatim,
    locator: r.data.locator ?? null,
  };
}

export function parseClaim(raw: unknown): ProfileClaim | null {
  const c = claimSchema.safeParse(raw);
  if (!c.success) return null;
  const references = (c.data.references ?? []).map(parseReference).filter((r): r is ProfileReference => r !== null);
  // Never show a claim without a source (RED guardrail 1), even if a snapshot somehow had one.
  if (references.length === 0) return null;
  const confidence = c.data.confidence_band ?? null;
  return {
    id: c.data.id,
    property: c.data.property,
    value: c.data.value_raw_text,
    unit: c.data.unit ?? null,
    evidenceClass: c.data.evidence_class,
    confidence,
    unverified: Boolean(c.data.show_unverified_label) || confidence === "low" || c.data.evidence_class === "UC",
    disputed: Boolean(c.data.is_allegation_disputed),
    ...(c.data.is_allegation_disputed && typeof c.data.qualifiers_json?.dispute_note === "string"
      ? { disputeNote: c.data.qualifiers_json.dispute_note }
      : {}),
    inference: Boolean(c.data.inference),
    lastVerified: isoDay(c.data.last_verified_at),
    reverifyDue: isoDay(c.data.reverify_due_at),
    taskGroup: typeof c.data.qualifiers_json?.task_group === "string" ? c.data.qualifiers_json.task_group : null,
    capabilityStatus: c.data.capability_status ?? null,
    capabilityClass: c.data.capability ?? null,
    references,
  };
}

export function parseProfileSnapshot(raw: unknown): ProfileSnapshot | null {
  const parsed = snapshotSchema.safeParse(raw);
  if (!parsed.success) return null;
  const e = parsed.data.entity;
  const claims = (parsed.data.claims ?? []).map(parseClaim).filter((c): c is ProfileClaim => c !== null);
  const claimDates = claims.map((c) => c.lastVerified).filter((d): d is string => d !== null).sort();
  const modelLine = [e.model, e.generation, e.variant].filter((v): v is string => Boolean(v)).join(" · ");
  return {
    slug: e.slug,
    name: e.canonical_name,
    modelLine: modelLine || null,
    deploymentStatus: e.deployment_status_name ?? null,
    deploymentStatusCode: e.deployment_status ?? null,
    deploymentStatusDiscontinued: e.deployment_status === "discontinued",
    deploymentEvidencedOn: isoDay(e.deployment_status_evidenced_on),
    maturity: e.maturity_label && MATURITY.has(e.maturity_label) ? (e.maturity_label as Maturity) : null,
    summary: e.summary ?? null,
    nonAffiliationName: e.non_affiliation_name ?? null,
    lastVerified: isoDay(e.last_verified_at) ?? claimDates[0] ?? null,
    nextCheckDue: claims.map((c) => c.reverifyDue).filter((d): d is string => d !== null).sort()[0] ?? null,
    categories: e.categories ?? [],
    bodyForm: e.body_form ?? null,
    twoDOnly: false,
    autonomy: parseAutonomy(parsed.data.autonomy),
    contentNote: parsed.data.content_note?.trim() || null,
    claims,
  };
}

/** "3 claims: 1 independently verified, 2 manufacturer documented" style counts, by class. */
export function evidenceMix(claims: readonly ProfileClaim[]): { evidenceClass: EvidenceClass; count: number }[] {
  const order: EvidenceClass[] = ["IV", "RD", "MD", "PR", "UC"];
  return order
    .map((evidenceClass) => ({ evidenceClass, count: claims.filter((c) => c.evidenceClass === evidenceClass).length }))
    .filter((x) => x.count > 0);
}

/**
 * The part of a profile that browser-side views (Universe search, Compare) use: every field
 * they show or filter on, without claim sources (titles, links, verbatim quotes) or the summary.
 * Those stay on the profile page, which renders them on the server. Keeps page payloads from
 * growing with the size of the evidence base.
 */
export function toBrowserProfile(p: ProfileSnapshot): ProfileSnapshot {
  return { ...p, summary: null, autonomy: p.autonomy.map((a) => ({ ...a, rationale: "" })), claims: p.claims.map((c) => ({ ...c, references: [] })) };
}

export { claimValueText } from "./format";
