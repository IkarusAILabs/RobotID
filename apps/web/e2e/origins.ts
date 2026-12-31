import { expect, type Page } from "@playwright/test";

/**
 * SEC-08, in a real browser: everything the page has loaded so far came from this site or the
 * configured Supabase project. tools/origin-check.mjs reads the build; this also sees pages made
 * on request, and addresses put together at run time.
 */
export async function expectOwnOriginsOnly(page: Page): Promise<void> {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const allowed = [new URL(page.url()).origin, ...(supabase ? [new URL(supabase).origin] : [])];
  const loaded = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name));
  const outside = loaded.filter((url) => /^(https?|wss?):/.test(url) && !allowed.includes(new URL(url).origin));
  expect(outside, "loaded from another site").toEqual([]);
}
