import "server-only";
import { loadTwoDOnly } from "./profile/two-d-only";
import { parseProfileSnapshot, type ProfileSnapshot } from "./profile/snapshot";
import { createSupabasePublicClient } from "./supabase/public";

/** Every published profile's latest immutable snapshot, for pages that read across robots. */
export type PublishedProfiles =
  | { kind: "not_configured" }
  | { kind: "error" }
  | { kind: "ok"; profiles: ProfileSnapshot[] };

interface PublicViewClient {
  from(view: "evidence_profiles"): {
    select(columns: string): {
      limit(count: number): PromiseLike<{ data: unknown; error: unknown }>;
    };
  };
}

export async function loadPublishedProfiles(): Promise<PublishedProfiles> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return { kind: "not_configured" };
  try {
    const client = supabase as unknown as PublicViewClient;
    const [{ data, error }, twoDOnly] = await Promise.all([
      client.from("evidence_profiles").select("slug, snapshot_json").limit(500),
      loadTwoDOnly(),
    ]);
    if (error || !Array.isArray(data)) return { kind: "error" };
    const profiles: ProfileSnapshot[] = [];
    for (const row of data as { snapshot_json?: unknown }[]) {
      const p = parseProfileSnapshot(row.snapshot_json);
      if (p) profiles.push({ ...p, twoDOnly: twoDOnly.has(p.slug) });
    }
    return { kind: "ok", profiles };
  } catch {
    return { kind: "error" };
  }
}
