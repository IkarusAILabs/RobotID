import "server-only";
import { cache } from "react";
import { SLUG_PATTERN } from "../studio/parse";
import { createSupabasePublicClient } from "../supabase/public";
import {
  parseConceptCards,
  parsePublishedConcept,
  parseWithdrawnConcept,
  type ConceptCard,
  type PublishedConcept,
  type WithdrawnConcept,
} from "./concepts";

interface PublicRpcClient {
  rpc(fn: "published_concepts"): PromiseLike<{ data: unknown; error: unknown }>;
  rpc(fn: "published_concept" | "withdrawn_concept", args: { p_slug: string }): PromiseLike<{ data: unknown; error: unknown }>;
}

/** The published copy of one concept; null when there is none or it cannot be read. */
export const loadConcept = cache(async (slug: string): Promise<PublishedConcept | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("published_concept", { p_slug: slug });
  return error ? null : parsePublishedConcept(data);
});

/** The notice for a concept that was taken off the site; null when it never was, or is back. */
export const loadWithdrawnConcept = cache(async (slug: string): Promise<WithdrawnConcept | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const supabase = createSupabasePublicClient();
  if (!supabase) return null;
  const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("withdrawn_concept", { p_slug: slug });
  return error ? null : parseWithdrawnConcept(data);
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

/** The published copy of every concept; one that cannot be read is left out. */
export async function loadConcepts(): Promise<PublishedConcept[]> {
  const cards = await loadConceptCards();
  const loaded = await Promise.all(cards.map((c) => loadConcept(c.slug).catch(() => null)));
  return loaded.filter((c): c is PublishedConcept => c !== null);
}
