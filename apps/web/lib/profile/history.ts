import { z } from "zod";
import { claimValueText } from "./format";

/** What changed between published versions of a profile (EVD-03), from public.profile_history. */
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/)
  .transform((s) => s.slice(0, 10));
const change = z.object({
  id: z.string(),
  property: z.string(),
  // Null for a retired allegation: we do not repeat it.
  value: z.string().nullable(),
  unit: z.string().nullish(),
});
const versionSchema = z.object({
  version_no: z.number(),
  published_at: day,
  status_from: z.string().nullish(),
  status_to: z.string().nullish(),
  added: z.array(change),
  retired: z.array(change.extend({ published_from: day })),
});

export interface HistoryClaim {
  id: string;
  property: string;
  value: string | null;
}

export interface ProfileVersion {
  versionNo: number;
  publishedOn: string;
  statusChange: { from: string; to: string } | null;
  added: HistoryClaim[];
  /** Values no longer published, with the day each first appeared; it ended on publishedOn. */
  retired: (HistoryClaim & { publishedFrom: string })[];
}

const claim = (c: z.infer<typeof change>): HistoryClaim => ({
  id: c.id,
  property: c.property,
  value: c.value === null ? null : claimValueText({ value: c.value, unit: c.unit ?? null }),
});

/** Newest first; empty when the history cannot be read. */
export function parseHistory(raw: unknown): ProfileVersion[] {
  const parsed = z.array(versionSchema).safeParse(raw);
  if (!parsed.success) return [];
  return parsed.data.map((v) => ({
    versionNo: v.version_no,
    publishedOn: v.published_at,
    statusChange:
      v.status_from && v.status_to && v.status_from !== v.status_to ? { from: v.status_from, to: v.status_to } : null,
    added: v.added.map(claim),
    retired: v.retired.map((c) => ({ ...claim(c), publishedFrom: c.published_from })),
  }));
}
