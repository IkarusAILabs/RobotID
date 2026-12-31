import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// This suite has no database, so the list of robots is stubbed.
const ROBOTS = [
  { slug: "neo", name: "NEO", maker: "1X Technologies", model: null, kinds: ["Humanoid"], status: "Pilot" },
  { slug: "go2", name: "Go2", maker: "Unitree Robotics", model: null, kinds: ["Four-legged robot", "dog"], status: "Commercially available" },
  { slug: "g1", name: "G1", maker: "Unitree Robotics", model: null, kinds: ["Humanoid"], status: "Commercially available" },
];
const stub = (page: Page, robots: unknown = ROBOTS) =>
  page.route("**/universe/search-index", (route) => route.fulfill({ json: { robots } }));

/** Types into a box that came with the page: tried again until its script is running and answers. */
async function type(page: Page, box: Locator, text: string) {
  await expect(async () => {
    await box.fill("");
    await box.fill(text);
    await expect(page.getByTestId("robot-search-status")).not.toBeEmpty({ timeout: 1000 });
  }).toPass();
}

test("the header search finds a robot from any page and opens its profile with the keyboard", async ({ page }) => {
  await stub(page);
  await page.goto("/methods");
  const toggle = page.getByRole("banner").getByRole("button", { name: "Search" }).first();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const box = page.getByRole("combobox", { name: "Search robots" });
  await expect(box).toBeFocused();

  await box.fill("unitree");
  await expect(page.getByRole("option")).toHaveCount(2);
  await expect(page.getByTestId("robot-search-status")).toHaveText("2 robots match.");
  await box.press("ArrowDown");
  await expect(page.getByRole("option", { name: /G1/ })).toHaveAttribute("aria-selected", "true");
  await expect(box).toHaveAttribute("aria-activedescendant", /g1$/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const axe = await new AxeBuilder({ page })
    .include("#site-search")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await box.press("Enter");
  await expect(page).toHaveURL(/\/universe\/g1$/);
  await expect(page.getByRole("combobox", { name: "Search robots" })).toHaveCount(0);
});

test("Escape closes the list, then the search, and gives the focus back", async ({ page }) => {
  await stub(page);
  await page.goto("/methods");
  const toggle = page.getByRole("banner").getByRole("button", { name: "Search" }).first();
  await toggle.click();
  const box = page.getByRole("combobox", { name: "Search robots" });
  await box.fill("neo");
  await expect(page.getByRole("listbox", { name: "Matching robots" })).toBeVisible();
  await box.press("Escape");
  await expect(page.getByRole("listbox", { name: "Matching robots" })).toBeHidden();
  await expect(box).toHaveValue("neo");
  await box.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

test("the home search opens a clicked robot, and several matches go to the list", async ({ page }) => {
  await stub(page);
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Find a robot" });
  await type(page, box, "robot dog");
  await page.getByRole("option", { name: /Go2/ }).click();
  await expect(page).toHaveURL(/\/universe\/go2$/);

  await page.goto("/universe");
  await type(page, page.getByRole("combobox", { name: "Find a robot" }), "humanoid");
  await expect(page.getByRole("option")).toHaveCount(2);
  await page.getByRole("combobox", { name: "Find a robot" }).press("Enter");
  await expect(page).toHaveURL(/\/universe\?q=humanoid#profiles-title$/);
});

test("the search says so when nothing matches, nothing is published or the list fails", async ({ page }) => {
  await stub(page);
  await page.goto("/universe");
  const box = page.getByRole("combobox", { name: "Find a robot" });
  const status = page.getByTestId("robot-search-status");
  await type(page, box, "zzzz");
  await expect(status).toContainText("No published robot matches");

  await stub(page, null);
  await page.reload();
  await type(page, box, "neo");
  await expect(status).toContainText("could not be loaded");

  await page.unroute("**/universe/search-index");
  await page.reload();
  await type(page, box, "neo");
  await expect(status).toHaveText("No robot profiles are published yet.");
});

test("without published robots there are no new or changing sections", async ({ page }) => {
  for (const path of ["/", "/universe"]) {
    await page.goto(path);
    await expect(page.getByTestId("new-robots")).toHaveCount(0);
    await expect(page.getByTestId("universe-changing")).toHaveCount(0);
  }
});
