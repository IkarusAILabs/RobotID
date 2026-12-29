import "server-only";
import { createSupabasePublicClient } from "../supabase/public";
import { parseFeaturedCase, type FeaturedCase } from "./studies";

interface PublicRpcClient {
  rpc(fn: "featured_case_study"): PromiseLike<{ data: unknown; error: unknown }>;
}

/** The case an editor chose for the home page (HOME-04); null when there is none or it can't be read. */
export async function loadFeaturedCase(): Promise<FeaturedCase | null> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  try {
    const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("featured_case_study");
    return error ? null : parseFeaturedCase(data);
  } catch {
    return null;
  }
}
