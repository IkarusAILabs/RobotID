import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home renders the hero headline, the product name and the endorsement line", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Discover robotics solutions. Understand their evidence." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Enter the Robotics Universe" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Compare robots" })).toHaveAttribute("href", "/universe/compare");
  await expect(page.getByRole("main")).toContainText("RobotID");
  await expect(page.getByRole("contentinfo")).toContainText("an Ikarus AI Labs initiative");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
});

test("home shows the readiness pathways and is honest about what is published", async ({ page }) => {
  await page.goto("/");
  const ready = page.getByTestId("readiness-areas");
  for (const path of ["Workforce readiness", "Personal safety readiness", "Societal and security readiness"]) {
    await expect(ready.getByRole("heading", { level: 3, name: path })).toBeVisible();
  }
  await expect(page.getByTestId("home-featured")).toContainText("The first robot profiles are in editorial review");
  await expect(page.getByTestId("profile-card")).toHaveCount(0);
  await expect(page.getByTestId("home-daily-question")).toHaveCount(0);
  await expect(page.getByTestId("home-upkeep")).toHaveCount(0);
  await expect(page.getByTestId("home-featured-case")).toHaveCount(0);
});

test("the home safety question leads to its guide from the main pages", async ({ page }) => {
  const question = "How can I be sure that a robot is safe when bringing it into my home?";
  for (const path of ["/", "/ready"]) {
    await page.goto(path);
    const card = page.getByTestId("home-safety-question");
    await expect(card.getByRole("heading", { level: 2, name: question })).toBeVisible();
    await expect(card.getByRole("link", { name: "Five things to check first" })).toHaveAttribute("href", "/ready/home-robot-safety");
  }
  await page.goto("/universe/category/domestic");
  await expect(page.getByRole("main")).toContainText(question);
  await page.goto("/universe");
  await page.getByRole("link", { name: question }).click();
  await expect(page.getByRole("heading", { level: 1, name: question })).toBeVisible();
  await expect(page.getByTestId("safety-checks").locator(":scope > li")).toHaveCount(5);
  await expect(page.getByTestId("safety-disclaimer")).toContainText("does not test, certify or guarantee");
  await expect(page.getByTestId("safety-record")).toContainText("We do not test robots, rate them or rank them by safety.");
});

test("the continue-learning card is only for a signed-in browser", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await expect(page.getByTestId("home-dod")).toBeVisible();
  await expect(page.getByTestId("continue-learning")).toHaveCount(0);

  // A session cookie and the server's answer (stubbed: this suite has no database).
  await context.addCookies([{ name: "sb-test-auth-token", value: "stub", url: baseURL ?? "http://localhost:3000" }]);
  let body: unknown = {
    signedIn: true,
    step: { title: "Reading a robot claim", text: "Lesson 2 of 5.", href: "/ready/work/path/reading-a-claim", action: "Open the lesson" },
  };
  await page.route("**/journey/next", (route) => route.fulfill({ json: body }));
  await page.reload();
  const card = page.getByTestId("continue-learning");
  await expect(card.getByRole("heading", { level: 3, name: "Reading a robot claim" })).toBeVisible();
  await expect(card.getByRole("link", { name: "Open the lesson" })).toHaveAttribute("href", "/ready/work/path/reading-a-claim");
  await expect(card.getByRole("link", { name: "Open My Journey" })).toHaveAttribute("href", "/journey");
  const axe = await new AxeBuilder({ page })
    .include('[data-testid="continue-learning"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  // An expired session: the server's answer wins and the card goes away.
  body = { signedIn: false, step: null };
  const answered = page.waitForResponse("**/journey/next");
  await page.reload();
  await answered;
  await expect(card).toHaveCount(0);
});

test("Be ready hub and Demo or deployment? work without a data source", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try Demo or deployment?" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Demo or deployment?" })).toBeVisible();
  await expect(page.getByTestId("dod-empty")).toBeVisible();
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Readiness Academy" }).click();
  await expect(page).toHaveURL(/\/ready$/);
  await expect(page.getByRole("heading", { level: 1, name: "Readiness Academy" })).toBeVisible();
  const areas = page.getByTestId("ready-areas");
  for (const path of ["Workforce readiness", "Personal safety readiness", "Societal and security readiness"]) {
    await expect(areas.getByRole("heading", { level: 3, name: path })).toBeVisible();
  }
  await expect(page.getByTestId("rank-catalogue")).toContainText("not a professional qualification");
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Readiness Academy" })).toHaveAttribute(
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

  // Saving is opt-in, needs every answer, and is unavailable without an account service.
  const save = page.getByRole("button", { name: "Save my answers to My Journey" });
  await save.click();
  await expect(page.getByTestId("practice-save-status")).toContainText("Answer every question first (1 to go)");
  await page.getByTestId("retrieval-question").nth(1).getByLabel("Piloted").check();
  await save.click();
  await expect(page.getByTestId("practice-save-status")).toContainText("not available on this copy of the site");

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
    "/cookies",
    "/terms",
    "/acceptable-use",
  ]) {
    await expect(trust.locator(`a[href="${href}"]`)).toHaveCount(1);
  }
});

test("the licences page leads to the open-source list and its licence texts", async ({ page, request }) => {
  await page.goto("/licences");
  await page.getByRole("link", { name: "open-source software this site is built with" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Open-source software" })).toBeVisible();
  const list = page.getByTestId("open-source-packages");
  await expect(list).toContainText(/next \d+\.\d+\.\d+: MIT/);
  await expect(list).toContainText(/three \d+\.\d+\.\d+: MIT/);
  await expect(list).not.toContainText("@platform/");
  await expect(page.getByRole("link", { name: "Read every licence and notice" })).toHaveAttribute("href", "/licences/open-source.txt");
  const text = await request.get("/licences/open-source.txt");
  expect(text.status()).toBe(200);
  expect(await text.text()).toContain("Permission is hereby granted");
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

test("the complaint form validates and needs the account service", async ({ page }) => {
  await page.goto("/privacy#complaint");
  const form = page.getByTestId("complaint-form");
  await form.getByRole("button", { name: "Send my complaint" }).click();
  await expect(page.getByText("Tell us what your complaint is about").first()).toBeVisible();
  await page.getByLabel("Your complaint").fill("My account was not deleted when I asked.");
  await page.getByLabel("Email address for our reply (optional)").fill("not an email");
  await form.getByRole("button", { name: "Send my complaint" }).click();
  await expect(page.getByText("Enter an email address like name@example.com").first()).toBeVisible();
  await page.getByLabel("Email address for our reply (optional)").fill("");
  await form.getByRole("button", { name: "Send my complaint" }).click();
  await expect(page.getByText("Complaints cannot be sent from this copy of the site.")).toBeVisible();
});

test("the rights request form asks for words only when they are needed", async ({ page }) => {
  await page.goto("/privacy#request");
  const form = page.getByTestId("rights-form");
  const send = form.getByRole("button", { name: "Send my request" });
  await send.click();
  await expect(form.getByRole("link", { name: "Choose what you would like us to do." })).toBeVisible();
  await expect(form.locator("#request-details")).toHaveCount(0);
  await form.getByLabel("What would you like us to do?").selectOption("objection");
  await send.click();
  await expect(form.getByRole("link", { name: "Tell us in 10 to 4,000 characters." })).toBeVisible();
  await form.getByLabel("What would you like us to do?").selectOption("access");
  await expect(form.locator("#request-details")).toHaveCount(0);
  await send.click();
  await expect(form.getByText("Requests cannot be sent from this copy of the site.")).toBeVisible();
});

test("connections links from the universe and shows its empty state without a data source", async ({ page }) => {
  await page.goto("/universe");
  await page.getByRole("link", { name: "See how robots connect through their capabilities" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Connections" })).toBeVisible();
  await expect(page.getByTestId("connections-empty")).toContainText("No published relations yet");
});

test("universe shows the category guide and an empty state without a data source", async ({ page }) => {
  await page.goto("/universe");
  await expect(page.getByTestId("universe-empty")).toBeVisible();
  await expect(page.getByTestId("universe-categories").getByRole("listitem")).toHaveCount(12);
  await page.getByRole("link", { name: "Security and military systems" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Security and military systems" })).toBeVisible();
  await expect(page.getByTestId("policy-2d")).toContainText("Shown in 2D by policy");
  await expect(page.getByTestId("category-empty")).toBeVisible();
});

test("the explorer opens a hotspot, steps through hotspots and switches to 2D", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByRole("heading", { level: 1, name: "See how robots are built" })).toBeVisible();
  const hotspots = page.getByRole("complementary", { name: "Hotspots" });
  await hotspots.getByRole("button", { name: /Head: sensing and perception/ }).click();
  const panel = page.getByRole("region", { name: "Hotspot information" });
  await expect(panel.getByRole("heading", { level: 3 })).toHaveText("Head: sensing and perception");
  await expect(panel).toContainText("Not publicly documented");
  await panel.getByRole("button", { name: /Next hotspot/ }).click();
  await expect(panel.getByRole("heading", { level: 3 })).toHaveText("Arms and hands: manipulation");
  await expect(page).toHaveURL(/model=humanoid&part=arms/);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.getByRole("button", { name: "2. Arms and hands: manipulation" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("radio", { name: "Industrial arm" }).click();
  await expect(hotspots.getByRole("button", { name: /Safety: guarding and zones/ })).toBeVisible();
  await expect(page.getByText("Illustrative model: not a real product")).toBeVisible();
});

test("a shared explorer link opens that model and hotspot, and keeps the address", async ({ page }) => {
  await page.goto("/explore?model=industrial-arm&part=gripper");
  await expect(page.getByRole("radio", { name: "Industrial arm" })).toBeChecked();
  const panel = page.getByRole("region", { name: "Hotspot information" });
  await expect(panel.getByRole("heading", { level: 3 })).toContainText("Gripper");
  await expect(page).toHaveURL(/model=industrial-arm&part=gripper/);
  // An unknown part is ignored rather than breaking the page.
  await page.goto("/explore?model=humanoid&part=nonsense");
  await expect(page.getByRole("region", { name: "Hotspot information" })).toHaveAttribute("data-open", "false");
  await expect(page).toHaveURL(/model=humanoid$/);
});

// One test per model: each opens a full 3D page, which takes about six seconds on a CI machine, so
// looping over all of them inside one test runs past its time limit.
for (const [id, radio, part, title] of [
  ["quadruped", "Four-legged", "legs", "Legs: walking on rough ground"],
  ["mobile-manipulator", "Mobile arm", "gripper", "Gripper: holding boxes"],
  ["delivery-robot", "Delivery robot", "visibility", "Visibility: being seen"],
  ["drone", "Drone", "link", "Link: the pilot behind the drone"],
  ["field-robot", "Field robot", "guidance", "Guidance: finding the row"],
  ["floor-cleaner", "Floor cleaner", "sensors", "Sensors: mapping your home"],
  ["field-implement", "Towed implement", "cameras", "Cameras: telling crop from weed"],
  ["underwater-vehicle", "Underwater vehicle", "link", "Link: cable or no cable"],
  ["planetary-rover", "Planetary rover", "antenna", "Antenna: the long call home"],
  ["free-flyer", "Free flyer", "propulsion", "Propulsion: moving without weight"],
  ["capsule-robot", "In-body capsule", "control", "Control: who is steering"],
  ["personal-transporter", "Personal transporter", "stop", "Stop: the rider's control"],
] as const) {
  test(`the ${id} model opens from a shared link, in 3D and 2D`, async ({ page }) => {
    await page.goto(`/explore?model=${id}&part=${part}`);
    await expect(page.getByRole("radio", { name: radio })).toBeChecked();
    const panel = page.getByRole("region", { name: "Hotspot information" });
    await expect(panel.getByRole("heading", { level: 3 })).toHaveText(title);
    await page.getByRole("button", { name: "2D", exact: true }).click();
    await expect(page.getByRole("button", { name: new RegExp(`\\d\\. ${title}`) })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Illustrative model: not a real product")).toBeVisible();
  });
}

test("Dreams & Nightmares carries the fiction label and publishes no unreviewed scenario", async ({ page }) => {
  await page.goto("/dreams-nightmares");
  await expect(page.getByRole("region", { name: "Fiction notice" })).toContainText("SPECULATIVE CONCEPT — FICTIONAL");
  await expect(page.getByText("In editorial review")).toHaveCount(4);
});

test("the labels of futures and fiction are explained, one step from the hub (DNM-10)", async ({ page }) => {
  await page.goto("/dreams-nightmares");
  await page.getByRole("link", { name: "How we label futures and fiction" }).click();
  await expect(page).toHaveURL(/\/methods#futures-and-concepts$/);
  await expect(page.getByRole("heading", { level: 2, name: "How we label futures and fiction" })).toBeInViewport();
  await expect(page.getByTestId("tier-guide").getByRole("term")).toHaveCount(5);
});

test("the safeguards index is one step from the hub and says when it is empty (DNM-08)", async ({ page }) => {
  await page.goto("/dreams-nightmares");
  await page.getByRole("main").getByRole("link", { name: "Human safeguards" }).click();
  await expect(page).toHaveURL(/\/dreams-nightmares\/safeguards$/);
  await expect(page.getByRole("heading", { level: 1, name: "Human safeguards" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Fiction notice" })).toContainText("SPECULATIVE CONCEPT — FICTIONAL");
  await expect(page.getByText("There are none to show yet.")).toBeVisible();
});

test("technology foundations are one step from the hub (DNM-07)", async ({ page }) => {
  await page.goto("/dreams-nightmares");
  await page.getByRole("link", { name: "Technology foundations" }).click();
  await expect(page).toHaveURL(/\/dreams-nightmares\/foundations$/);
  await expect(page.getByRole("heading", { level: 1, name: "Technology foundations" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Fiction notice" })).toContainText("SPECULATIVE CONCEPT — FICTIONAL");
  await expect(page.getByText("There are none to show yet.")).toBeVisible();
});

test("Future Robotics leads to Dreams & Nightmares", async ({ page, request }) => {
  const response = await request.get("/future-robotics", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  await page.goto("/future-robotics");
  await expect(page).toHaveURL(/\/dreams-nightmares$/);
});

test("My Journey shows the map and records nothing personal", async ({ page }) => {
  await page.goto("/journey");
  await expect(page.getByRole("heading", { level: 1, name: "My Journey" })).toBeVisible();
  await expect(page.getByTestId("journey-status")).toContainText("Nothing about what you read is recorded");
  await expect(page.getByTestId("journey-practice")).toHaveCount(0);
});

test("unknown routes show the not-found page", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});
