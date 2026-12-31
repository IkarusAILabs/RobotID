import { describe, expect, it } from "vitest";
import { parseProfileSnapshot, type ProfileSnapshot } from "../profile/snapshot";
import { bandCounts, buildExerciseItems, deploymentBand, itemOfTheDay, type ExerciseItem } from "./bands";

const ref = (quote: string) => ({
  publisher: "Maker",
  title: "Spec page",
  url: "https://example.test/spec",
  fetch_mode: "full",
  quote_verbatim: quote,
});

function profile(slug: string, name: string, status: string, maturity = "existing", claims: unknown[] = []): ProfileSnapshot {
  const p = parseProfileSnapshot({
    entity: {
      slug,
      canonical_name: name,
      deployment_status: status,
      deployment_status_name: status,
      deployment_status_evidenced_on: "2026-12-10",
      maturity_label: maturity,
    },
    claims,
  });
  if (!p) throw new Error("fixture did not parse");
  return p;
}

describe("deploymentBand", () => {
  it("maps reviewed deployment statuses to bands", () => {
    expect(deploymentBand("commercially_available")).toBe("deployed");
    expect(deploymentBand("operational")).toBe("deployed");
    expect(deploymentBand("pilot")).toBe("piloted");
    expect(deploymentBand("testing")).toBe("piloted");
    expect(deploymentBand("prototype")).toBe("demonstrated");
    expect(deploymentBand("announced")).toBe("demonstrated");
  });

  it("gives no band where the question would not be fair", () => {
    expect(deploymentBand("discontinued")).toBeNull();
    expect(deploymentBand("status_unclear")).toBeNull();
    expect(deploymentBand(null)).toBeNull();
    expect(deploymentBand("something_new")).toBeNull();
  });
});

describe("buildExerciseItems", () => {
  const claims = [
    { id: "p", property: "payload_kg", value_raw_text: "14 kg", evidence_class: "MD", references: [ref("14 kg")] },
    { id: "l", property: "limitation", value_raw_text: "Needs flat ground", evidence_class: "MD", references: [ref("flat ground")] },
    { id: "d", property: "deployment", value_raw_text: "Industrial inspection", evidence_class: "MD",
      references: [ref("industrial inspection")] },
  ];

  it("keeps banded robots in name order, with use-related evidence first", () => {
    const items = buildExerciseItems([
      profile("walker", "Walker", "prototype", "emerging"),
      profile("arm", "Arm", "commercially_available", "existing", claims),
      profile("gone", "Gone", "discontinued"),
      profile("idea", "Idea", "concept", "speculative"),
    ]);
    expect(items.map((i) => i.slug)).toEqual(["arm", "walker"]);
    const arm = items[0];
    expect(arm?.band).toBe("deployed");
    expect(arm?.evidence.map((e) => e.id)).toEqual(["d", "l"]);
    expect(arm?.evidence[0]?.quote).toBe("industrial inspection");
    expect(arm?.evidence[0]?.sourceUrl).toBe("https://example.test/spec");
  });

  it("does not put a disputed allegation in the question (EVD-07)", () => {
    const [arm] = buildExerciseItems([
      profile("arm", "Arm", "commercially_available", "existing", [{ ...claims[1], is_allegation_disputed: true }, claims[2]]),
    ]);
    expect(arm?.evidence.map((e) => e.id)).toEqual(["d"]);
  });

  it("leaves out a robot whose page opens with a content note", () => {
    const noted = { ...profile("noted", "Noted", "pilot"), contentNote: "This page mentions an injury at work." };
    expect(buildExerciseItems([noted, profile("plain", "Plain", "pilot")]).map((i) => i.slug)).toEqual(["plain"]);
  });

  it("counts robots per band, never people or jobs", () => {
    expect(
      bandCounts([
        profile("a", "A", "operational"),
        profile("b", "B", "pilot"),
        profile("c", "C", "research", "emerging"),
        profile("d", "D", "status_unclear"),
      ]),
    ).toEqual({ deployed: 1, piloted: 1, demonstrated: 1 });
  });
});

describe("the robot of the day", () => {
  const item = (slug: string, quote: string) => ({ slug, evidence: [{ quote }] }) as unknown as ExerciseItem;
  const items = [item("a", "at work"), item("b", ""), item("c", "in use")];

  it("changes daily, comes round again, and skips robots with nothing quoted", () => {
    const days = ["2026-12-28", "2026-12-29", "2026-12-30"].map((d) => itemOfTheDay(items, d)?.slug);
    expect(new Set(days)).toEqual(new Set(["a", "c"]));
    expect(days[0]).toBe(days[2]);
    expect(days[0]).not.toBe(days[1]);
  });

  it("falls back to robots without a quote, and is null when there is nothing to ask about", () => {
    expect(itemOfTheDay([], "2026-12-28")).toBeNull();
    expect(itemOfTheDay([item("b", "")], "2026-12-28")?.slug).toBe("b");
    expect(itemOfTheDay(items, "not a date")).toBeNull();
  });
});
