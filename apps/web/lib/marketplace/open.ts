import "server-only";
import { revalidatePath, unstable_cache } from "next/cache";
import { cache } from "react";
import { createSupabasePublicClient } from "../supabase/public";
import { parseFound, type Found } from "./search";

/*
 * Whether the marketplace is open to everybody (ADR-029). The database decides what anyone can read;
 * this decides which home page, menu and search-engine rules go with it. When it cannot be read, as
 * before the migration has run, the answer is "closed".
 */

/** PostgREST: the function does not exist, because the website went live before its migration. */
const NO_FUNCTION = "PGRST202";

async function ask(): Promise<boolean> {
  const supabase = createSupabasePublicClient({ expected: [NO_FUNCTION] });
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("marketplace_open");
  if (error?.code === NO_FUNCTION) return false;
  // Any other error is thrown, so that it is not kept for five minutes like an answer.
  if (error) throw new Error(`marketplace_open: ${error.code}`);
  return data === true;
}

/** The answer of this moment. For pages that are made for each request. */
export const isOpenNow = cache(async (): Promise<boolean> => ask().catch(() => false));

const kept = unstable_cache(ask, ["marketplace-open"], { revalidate: 300 });

/**
 * For the page frame and for pages that are kept. Asked again on the first visit after five minutes (that visit
 * still gets the old answer), and at once after refreshPublicPages().
 */
export const marketplaceOpen = cache(async (): Promise<boolean> => kept().catch(() => false));

/** After something was published, hidden or switched: the home page, the menu, the sitemap, robots.txt and the shared picture. */
export function refreshPublicPages(): void {
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  revalidatePath("/robots.txt");
  revalidatePath("/opengraph-image");
}

/** What visitors can read, for pages that are kept: every published listing, and everything there is to choose from. */
export async function openMarketplace(): Promise<{ found: Found | null; listings: unknown }> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return { found: null, listings: null };
  try {
    const [search, all] = await Promise.all([
      supabase.rpc("search_solutions", { p_query: "", p_filters: {}, p_page: 1 }),
      supabase.rpc("marketplace_listings"),
    ]);
    return { found: search.error ? null : parseFound(search.data), listings: all.error ? null : (all.data as unknown) };
  } catch {
    return { found: null, listings: null };
  }
}
