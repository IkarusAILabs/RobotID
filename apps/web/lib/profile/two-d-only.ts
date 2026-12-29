import "server-only";
import { cache } from "react";
import { createSupabasePublicClient } from "../supabase/public";

interface PublicRpcClient {
  rpc(fn: "two_d_only_profiles"): PromiseLike<{ data: unknown; error: unknown }>;
}

/**
 * Slugs of published robots flagged "2D only" in the Studio (STU-11). Read live rather than from
 * the published version, so a new flag counts at once. Empty when it cannot be read; the database
 * itself never serves a flagged robot's own 3D model.
 */
export const loadTwoDOnly = cache(async (): Promise<ReadonlySet<string>> => {
  const supabase = createSupabasePublicClient();
  if (!supabase) return new Set();
  const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("two_d_only_profiles");
  return new Set(error || !Array.isArray(data) ? [] : data.filter((s): s is string => typeof s === "string"));
});
