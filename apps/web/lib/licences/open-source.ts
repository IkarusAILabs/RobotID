import { z } from "zod";

/** What tools/open-source-notices.mjs writes before each build (TRU-06). */
const NoticesSchema = z.object({
  packages: z.array(
    z.object({
      name: z.string().min(1),
      version: z.string().nullable(),
      licence: z.string().nullable(),
      includedIn: z.string().nullable(),
    }),
  ),
});
export type OpenSourcePackage = z.infer<typeof NoticesSchema>["packages"][number];

/** The packages in the generated file; none when the file is missing or damaged. */
export function parseOpenSource(json: string | null): OpenSourcePackage[] {
  if (json === null) return [];
  try {
    const parsed = NoticesSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data.packages : [];
  } catch {
    return [];
  }
}
