import "server-only";
import { cache } from "react";
import { SLUG_PATTERN } from "../studio/parse";
import { createSupabasePublicClient } from "../supabase/public";
import { parseConceptCards, parsePublishedConcept, type ConceptCard, type PublishedConcept } from "./concepts";

interface PublicRpcClient {
  rpc(fn: "published_concepts"): PromiseLike<{ data: unknown; error: unknown }>;
  rpc(fn: "published_concept", args: { p_slug: string }): PromiseLike<{ data: unknown; error: unknown }>;
}

/** The published copy of one concept; null when there is none or it cannot be read. */
export const loadConcept = cache(async (slug: string): Promise<PublishedConcept | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("published_concept", { p_slug: slug });
  return error ? null : parsePublishedConcept(data);
});

/** Every published concept; empty when they cannot be read, so the hub still renders. */
export async function loadConceptCards(): Promise<ConceptCard[]> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return [];
  try {
    const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("published_concepts");
    return error ? [] : parseConceptCards(data);
  } catch {
    return [];
  }
}
