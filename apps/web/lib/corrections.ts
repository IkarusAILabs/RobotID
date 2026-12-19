import "server-only";
import { z } from "zod";
import { createSupabasePublicClient } from "./supabase/public";

/** One row of public.corrections_log: a correction (public once the next version is out) or a withdrawal. */
export interface CorrectionEntry {
  id: string;
  kind: "correction" | "withdrawal";
  slug: string | null;
  name: string;
  summary: string;
  correctedVersionNo: number | null;
  newVersionNo: number | null;
  loggedOn: string | null;
}

const rowSchema = z.object({
  id: z.string(),
  kind: z.enum(["correction", "withdrawal"]),
  slug: z.string().nullish(),
  name: z.string().nullish(),
  summary: z.string(),
  corrected_version_no: z.number().nullish(),
  new_version_no: z.number().nullish(),
  logged_at: z.string().nullish(),
});

export type CorrectionsLog = { kind: "not_configured" } | { kind: "error" } | { kind: "ok"; entries: CorrectionEntry[] };

export function parseCorrections(rows: unknown): CorrectionEntry[] {
  if (!Array.isArray(rows)) return [];
  const out: CorrectionEntry[] = [];
  for (const raw of rows) {
    const r = rowSchema.safeParse(raw);
    if (!r.success) continue;
    out.push({
      id: r.data.id,
      kind: r.data.kind,
      slug: r.data.slug ?? null,
      name: r.data.name ?? "A profile",
      summary: r.data.summary,
      correctedVersionNo: r.data.corrected_version_no ?? null,
      newVersionNo: r.data.new_version_no ?? null,
      loggedOn: r.data.logged_at ? r.data.logged_at.slice(0, 10) : null,
    });
  }
  return out.sort((a, b) => (b.loggedOn ?? "").localeCompare(a.loggedOn ?? ""));
}

interface LogQuery extends PromiseLike<{ data: unknown; error: unknown }> {
  eq(column: "slug", value: string): LogQuery;
  limit(count: number): LogQuery;
}
interface LogClient {
  from(view: "corrections_log"): { select(columns: string): LogQuery };
}

/** The public corrections log, newest first; with a slug, only that profile's entries. */
export async function loadCorrections(slug?: string): Promise<CorrectionsLog> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return { kind: "not_configured" };
  try {
    const client = supabase as unknown as LogClient;
    let query = client
      .from("corrections_log")
      .select("id, kind, slug, name, summary, corrected_version_no, new_version_no, logged_at")
      .limit(500);
    if (slug) query = query.eq("slug", slug);
    const { data, error } = await query;
    if (error) return { kind: "error" };
    return { kind: "ok", entries: parseCorrections(data) };
  } catch {
    return { kind: "error" };
  }
}

export function formatDay(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** The latest withdrawal of the profile at this address, if it was withdrawn (STU-12). */
export function withdrawalFor(entries: readonly CorrectionEntry[], slug: string): CorrectionEntry | null {
  return (
    entries
      .filter((e) => e.kind === "withdrawal" && e.slug === slug)
      .sort((a, b) => (b.loggedOn ?? "").localeCompare(a.loggedOn ?? ""))[0] ?? null
  );
}
