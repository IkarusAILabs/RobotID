import { z } from "zod";

export const REPORT_STATUS_LABELS: Record<string, string> = {
  new: "New",
  triaged: "Being looked at",
  actioned: "Done",
  declined: "No change needed",
};

const reportSchema = z.object({
  id: z.string(),
  status: z.enum(["new", "triaged", "actioned", "declined"]),
  body: z.string(),
  page_path: z.string().nullish(),
  created_at: z.string(),
  signed_in: z.boolean().nullish(),
  entity_id: z.string().nullish(),
  entity_name: z.string().nullish(),
  entity_slug: z.string().nullish(),
  handled_note: z.string().nullish(),
  handled_at: z.string().nullish(),
  handled_by_me: z.boolean().nullish(),
});

export type StudioErrorReport = z.infer<typeof reportSchema>;

/** Parses studio_error_reports(); malformed rows are dropped. */
export function parseErrorReports(data: unknown): StudioErrorReport[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    const r = reportSchema.safeParse(row);
    return r.success ? [r.data] : [];
  });
}
