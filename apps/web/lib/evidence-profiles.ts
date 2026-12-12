import { z } from "zod";
import type { Maturity } from "@platform/ui";
import { parseProfileSnapshot } from "./profile/snapshot";

/**
 * Defensive parsing of rows from the `public.evidence_profiles` view. The view's final
 * column list is owned by supabase/ migrations; this accepts the likely names and ignores
 * anything else, so a column rename shows as missing data rather than a crash.
 */
const maturitySchema = z.enum(["existing", "emerging", "speculative"]);

const rowSchema = z.object({
  slug: z.string().min(1),
  canonical_name: z.string().nullish(),
  name: z.string().nullish(),
  display_name: z.string().nullish(),
  maturity: z.string().nullish(),
  maturity_label: z.string().nullish(),
  last_verified_at: z.string().nullish(),
  last_verified_on: z.string().nullish(),
  snapshot_json: z.unknown().optional(),
});

export interface EvidenceProfileSummary {
  slug: string;
  name: string;
  maturity: Maturity | null;
  lastVerified: string | null;
}

function isoDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? (match[1] ?? null) : null;
}

export function parseEvidenceProfiles(rows: unknown): EvidenceProfileSummary[] {
  if (!Array.isArray(rows)) return [];
  const out: EvidenceProfileSummary[] = [];
  for (const raw of rows) {
    const parsed = rowSchema.safeParse(raw);
    if (!parsed.success) continue;
    const row = parsed.data;
    const maturity = maturitySchema.safeParse(row.maturity ?? row.maturity_label);
    // public.evidence_profiles carries the labels inside the published snapshot.
    const snapshot = row.snapshot_json === undefined ? null : parseProfileSnapshot(row.snapshot_json);
    out.push({
      slug: row.slug,
      name: row.display_name ?? row.canonical_name ?? row.name ?? snapshot?.name ?? row.slug,
      maturity: maturity.success ? maturity.data : (snapshot?.maturity ?? null),
      lastVerified: isoDay(row.last_verified_at ?? row.last_verified_on) ?? snapshot?.lastVerified ?? null,
    });
  }
  return out;
}
