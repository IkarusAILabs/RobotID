import "server-only";
import { cache } from "react";
import { getSupabaseEnv } from "../supabase/env";
import { createSupabasePublicClient } from "../supabase/public";
import { parsePublishedModels, storageUrl, type PublishedModel } from "./records";

export interface LiveModel extends PublishedModel {
  modelUrl: string;
  fallbackUrl: string;
}

interface PublicRpcClient {
  rpc(fn: "published_models"): PromiseLike<{ data: unknown; error: unknown }>;
}

/** Every live licensed model, with the addresses of its files. Empty when nothing is live. */
export const loadLiveModels = cache(async (): Promise<LiveModel[]> => {
  const supabase = createSupabasePublicClient();
  const env = getSupabaseEnv();
  if (!supabase || !env) return [];
  const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("published_models");
  if (error) return [];
  return parsePublishedModels(data).flatMap((m) => {
    const modelUrl = storageUrl(env.url, m.storage_path);
    const fallbackUrl = m.fallback ? storageUrl(env.url, m.fallback.storagePath) : null;
    return modelUrl && fallbackUrl ? [{ ...m, modelUrl, fallbackUrl }] : [];
  });
});

export async function liveModelFor(slug: string): Promise<LiveModel | null> {
  return (await loadLiveModels()).find((m) => m.slug === slug) ?? null;
}
