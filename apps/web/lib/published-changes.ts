import "server-only";
import { parseChanges, type PublishedChange } from "./observatory";
import { createSupabasePublicClient } from "./supabase/public";

interface PublicRpcClient {
  rpc(fn: "published_changes"): PromiseLike<{ data: unknown; error: unknown }>;
}

/** Every published version of the live profiles, newest first; null when it cannot be read. */
export async function loadPublishedChanges(): Promise<PublishedChange[] | null> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  try {
    const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("published_changes");
    return error ? null : parseChanges(data);
  } catch {
    return null;
  }
}
