import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";
import { storedNames } from "./storage";

test("a visitor who only reads gets no cookie and nothing in local storage", async ({ page }) => {
  test.setTimeout(ROUTES.length * 3_000);
  for (const route of ROUTES) {
    await page.goto(route);
    const { cookies, local, session } = await storedNames(page);
    expect({ route, cookies, local }).toEqual({ route, cookies: [], local: [] });
    // The home page's opening animation notes that it has played, in this tab only.
    expect(session.filter((name) => name !== "hero-intro-seen")).toEqual([]);
  }
});
