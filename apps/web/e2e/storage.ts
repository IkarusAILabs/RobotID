import { expect, type Page } from "@playwright/test";
import { isListedStorage } from "../lib/storage-inventory";

/** Names only: values can be sign-in tokens, and a failed test prints what it compared. */
export async function storedNames(page: Page): Promise<{ cookies: string[]; local: string[]; session: string[] }> {
  const cookies = (await page.context().cookies()).map((c) => c.name);
  const stored = await page.evaluate(() => ({
    local: Object.keys(window.localStorage),
    session: Object.keys(window.sessionStorage),
  }));
  return { cookies, ...stored };
}

/** Everything this browser holds for the site is listed on /cookies. */
export async function expectOnlyListedStorage(page: Page): Promise<void> {
  const { cookies, local, session } = await storedNames(page);
  const unlisted = [
    ...cookies.filter((n) => !isListedStorage("Cookie", n)),
    ...local.filter((n) => !isListedStorage("Local storage", n)),
    ...session.filter((n) => !isListedStorage("Session storage", n)),
  ];
  expect(unlisted, "kept in the browser but not listed on /cookies").toEqual([]);
}
