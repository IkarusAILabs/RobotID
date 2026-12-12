import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home renders the product name and the endorsement line", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "RobotID" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toContainText("an Ikarus AI Labs initiative");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
});

test("home leads with readiness and is honest about what is published", async ({ page }) => {
  await page.goto("/");
  const ready = page.getByTestId("readiness-areas");
  for (const area of ["Work and career", "Home and personal safety", "Conflict and security"]) {
    await expect(ready.getByRole("heading", { level: 3, name: area })).toBeVisible();
  }
  await expect(page.getByRole("main")).toContainText("not published yet");
});

test("Be ready hub and Demo or deployment? work without a data source", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try Demo or deployment?" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Demo or deployment?" })).toBeVisible();
  await expect(page.getByTestId("dod-empty")).toBeVisible();
  await page.getByRole("link", { name: "Be ready", exact: true }).first().click();
  await expect(page).toHaveURL(/\/ready$/);
  await expect(page.getByRole("heading", { level: 1, name: "Be ready" })).toBeVisible();
  const areas = page.getByTestId("ready-areas");
  for (const area of ["Work and career", "Home and personal safety", "Conflict and security"]) {
    await expect(areas.getByRole("heading", { level: 3, name: area })).toBeVisible();
  }
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Be ready" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByTestId("ready-today")).toHaveCount(0);
});

test("Work and career lists every kind of work and says when nothing is published", async ({ page }) => {
  await page.goto("/ready");
  await page.getByRole("link", { name: "See kinds of work" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Work and career" })).toBeVisible();
  await expect(page.getByTestId("work-empty")).toBeVisible();
  await expect(page.getByTestId("work-group")).toHaveCount(12);
  await expect(page.getByTestId("work-group").first()).toContainText("No evidence published yet");
  await expect(page.getByRole("main")).toContainText("We do not score jobs");
});

test("the Work and career path teaches five lessons with questions that check answers", async ({ page }) => {
  await page.goto("/ready/work");
  await page.getByTestId("work-path-link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Work and career: the learning path" })).toBeVisible();
  await expect(page.getByTestId("work-path-lessons").getByRole("listitem")).toHaveCount(5);
  await page.getByRole("link", { name: "Demo, pilot or deployment?" }).click();
  await expect(page.getByText("Lesson 1 of 5")).toBeVisible();

  const first = page.getByTestId("retrieval-question").first();
  await first.getByRole("button", { name: "Check my answer" }).click();
  await expect(first.getByRole("alert")).toContainText("Choose an answer first");
  await first.getByLabel("Deployed").check();
  await first.getByRole("button", { name: "Check my answer" }).click();
  await expect(first.getByTestId("retrieval-feedback")).toContainText("Not quite.");
  await expect(first.getByTestId("retrieval-feedback")).toBeFocused();
  await first.getByLabel("Only demonstrated").check();
  await first.getByRole("button", { name: "Check my answer" }).click();
  await expect(first.getByTestId("retrieval-feedback")).toContainText("Right.");

  await page.getByRole("link", { name: /^Next: Reading a robot claim/ }).click();
  await expect(page.getByText("Lesson 2 of 5")).toBeVisible();
});

test("a readiness case runs three decisions with feedback and a debrief", async ({ page }) => {
  await page.goto("/ready");
  await page.getByRole("link", { name: "readiness cases" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Readiness cases" })).toBeVisible();
  await page.getByRole("link", { name: "Your employer pilots warehouse robots" }).click();

  const step = page.getByTestId("case-step");
  await expect(step).toContainText("Decision 1 of 3");
  await step.getByRole("button", { name: "Decide" }).click();
  await expect(step.getByRole("alert")).toContainText("Choose an option first");
  await step.getByLabel(/^Start applying/).check();
  await step.getByRole("button", { name: "Decide" }).click();
  await expect(page.getByTestId("case-feedback").getByRole("heading")).toHaveText("Risky choice");
  await expect(page.getByTestId("case-feedback").getByRole("heading")).toBeFocused();
  await page.getByRole("button", { name: "Next decision" }).click();
  await expect(step).toContainText("Decision 2 of 3");
  await step.getByLabel(/^Volunteer/).check();
  await step.getByRole("button", { name: "Decide" }).click();
  await expect(page.getByTestId("case-feedback")).toContainText("Strong choice");
  await page.getByRole("button", { name: "Next decision" }).click();
  await step.getByLabel(/^Ask for the details/).check();
  await step.getByRole("button", { name: "Decide" }).click();
  await page.getByRole("button", { name: "See the debrief" }).click();

  const debrief = page.getByTestId("case-debrief");
  await expect(debrief.getByRole("heading", { level: 2, name: "Debrief" })).toBeFocused();
  await expect(debrief).toContainText("(Risky choice)");
  await expect(debrief).toContainText("(Strong choice)");
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await debrief.getByRole("button", { name: "Try the case again" }).click();
  await expect(page.getByTestId("case-step")).toContainText("Decision 1 of 3");
});

test("the corrections log says when there is nothing to show", async ({ page }) => {
  await page.goto("/corrections");
  await expect(page.getByRole("heading", { level: 2, name: "Corrections log" })).toBeVisible();
  await expect(page.getByTestId("corrections-empty")).toBeVisible();
  await page.getByTestId("report-link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Report an error" })).toBeVisible();
  const form = page.getByTestId("report-form");
  await expect(form.getByLabel("What is the error about?")).toHaveValue("site");
  await form.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByRole("alert", { name: "There is a problem" })).toContainText("Describe the error");
});

test("footer links to every trust page", async ({ page }) => {
  await page.goto("/");
  const trust = page.getByRole("navigation", { name: "Trust and policies" });
  for (const href of [
    "/about",
    "/methods",
    "/content-policy",
    "/corrections",
    "/accessibility",
    "/licences",
    "/privacy",
    "/terms",
  ]) {
    await expect(trust.locator(`a[href="${href}"]`)).toHaveCount(1);
  }
});

test("security headers are sent", async ({ request }) => {
  const response = await request.get("/");
  const headers = response.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["permissions-policy"]).toContain("camera=()");
});

test("privacy page has the analytics and complaint anchors", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.locator("#analytics")).toBeVisible();
  await expect(page.locator("#complaint")).toBeVisible();
});

test("universe shows an empty state without a data source", async ({ page }) => {
  await page.goto("/universe");
  await expect(page.getByTestId("universe-empty")).toBeVisible();
});

test("unknown routes show the not-found page", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});
