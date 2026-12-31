import { describe, expect, it } from "vitest";
import { buildConnections, layoutGraph } from "./connections";
import type { ProfileClaim, ProfileSnapshot } from "./profile/snapshot";

const ref = {
  publisher: "Maker",
  title: null,
  url: "https://example.test",
  publishedOn: null,
  retrievedOn: null,
  fetchModeLabel: "",
  archivedUrl: null,
  quote: "a verbatim quote",
  locator: null,
};

function claim(over: Partial<ProfileClaim>): ProfileClaim {
  return {
    id: Math.random().toString(36),
    property: "capability",
    value: "Walks",
    unit: null,
    evidenceClass: "MD",
    confidence: "medium",
    unverified: false,
    disputed: false,
    inference: false,
    lastVerified: null,
    reverifyDue: null,
    taskGroup: null,
    capabilityStatus: "claimed",
    capabilityClass: { slug: "legged-locomotion", name: "Legged locomotion" },
    references: [ref],
    ...over,
  };
}

const profile = (slug: string, name: string, claims: ProfileClaim[]) =>
  ({ slug, name, claims }) as unknown as ProfileSnapshot;

describe("connections", () => {
  const profiles = [
    profile("go2", "Go2", [
      claim({}),
      claim({ property: "payload_kg", capabilityClass: null, capabilityStatus: null }),
    ]),
    profile("anymal", "ANYmal", [
      claim({ capabilityStatus: "demonstrated" }),
      claim({
        capabilityClass: { slug: "sensing-inspection", name: "Sensing and inspection" },
        value: "Inspects",
      }),
      claim({ capabilityClass: null, value: "Not classed yet" }),
    ]),
  ];

  it("groups classed capability claims by class, robots and classes in name order", () => {
    const data = buildConnections(profiles);
    expect(data.total).toBe(3);
    expect(data.capabilities.map((c) => c.name)).toEqual([
      "Legged locomotion",
      "Sensing and inspection",
    ]);
    expect(data.capabilities[0]!.connections.map((c) => c.robot.name)).toEqual(["ANYmal", "Go2"]);
    expect(data.robots).toEqual([
      { slug: "anymal", name: "ANYmal", capabilities: 2 },
      { slug: "go2", name: "Go2", capabilities: 1 },
    ]);
    expect(data.capabilities[0]!.connections[0]).toMatchObject({
      status: "demonstrated",
      quote: "a verbatim quote",
    });
  });

  it("leaves out a disputed allegation (EVD-07)", () => {
    expect(buildConnections([profile("go2", "Go2", [claim({ disputed: true })])]).total).toBe(0);
  });

  it("leaves out claims with no source, no class or no status", () => {
    const data = buildConnections([
      profile("x", "X", [claim({ references: [] }), claim({ capabilityStatus: null })]),
    ]);
    expect(data).toEqual({ capabilities: [], robots: [], total: 0 });
  });

  it("lays out two columns with solid lines only for demonstrated capabilities", () => {
    const layout = layoutGraph(buildConnections(profiles));
    expect(layout.capabilities.every((c) => c.x < layout.width / 2)).toBe(true);
    expect(layout.robots.every((r) => r.x > layout.width / 2)).toBe(true);
    expect(layout.edges.map((e) => e.dashed).sort()).toEqual([false, true, true]);
    expect(layout.height).toBeGreaterThan(0);
  });
});
