import "server-only";
import { cache } from "react";
import { SLUG_PATTERN } from "../studio/parse";
import { createSupabasePublicClient } from "../supabase/public";
import { loadTwoDOnly } from "./two-d-only";
import { parseProfileSnapshot, type ProfileSnapshot } from "./snapshot";

interface PublicViewClient {
  from(view: "evidence_profiles"): {
    select(columns: string): {
      eq(column: string, value: string): {
        maybeSingle(): PromiseLike<{ data: unknown; error: unknown }>;
      };
    };
  };
}

export interface LoadedProfile {
  profile: ProfileSnapshot;
  versionNo: number | null;
  publishedOn: string | null;
}

/** The latest published version of one profile; null when there is none or it cannot be read. */
export const loadProfile = cache(async (slug: string): Promise<LoadedProfile | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  const client = supabase as unknown as PublicViewClient;
  const [{ data, error }, twoDOnly] = await Promise.all([
    client.from("evidence_profiles").select("slug, version_no, published_at, snapshot_json").eq("slug", slug).maybeSingle(),
    loadTwoDOnly(),
  ]);
  if (error || !data || typeof data !== "object") return null;
  const row = data as { version_no?: unknown; published_at?: unknown; snapshot_json?: unknown };
  const profile = parseProfileSnapshot(row.snapshot_json);
  if (!profile) return null;
  return {
    profile: { ...profile, twoDOnly: twoDOnly.has(slug) },
    versionNo: typeof row.version_no === "number" ? row.version_no : null,
    publishedOn: typeof row.published_at === "string" ? row.published_at.slice(0, 10) : null,
  };
});
