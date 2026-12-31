import { describe, expect, it } from "vitest";
import type { ProfileSnapshot } from "../profile/snapshot";
import { oneSlipApart, parseSearchIndex, searchRobots, toSearchRobot, type SearchRobot } from "./search";

const robot = (name: string, maker: string, kinds: string[] = [], over: Partial<SearchRobot> = {}): SearchRobot => ({
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  maker,
  model: null,
  kinds,
  status: "Commercially available",
  ...over,
});

const ROBOTS = [
  robot("Figure 03", "Figure AI", ["Humanoid robots", "Humanoid"]),
  robot("Go2", "Unitree Robotics", ["Four-legged robot", "dog quadruped"]),
  robot("G1", "Unitree Robotics", ["Humanoid robots", "Humanoid"]),
  robot("Walker S2", "UBTECH Robotics", ["Humanoid robots", "Humanoid"]),
  robot("UR20", "Universal Robots", ["Robot arm", "cobot manipulator"]),
  robot("Starship robot", "Starship Technologies", ["Small wheeled delivery robot"]),
];
const names = (q: string) => searchRobots(ROBOTS, q).map((r) => r.name);

describe("robot search", () => {
  it("finds a robot by the start of its name, its maker or its kind", () => {
    expect(names("fig")).toEqual(["Figure 03"]);
    expect(names("unitree")).toEqual(["G1", "Go2"]);
    expect(names("delivery")).toEqual(["Starship robot"]);
  });

  it("puts name matches before maker and kind matches", () => {
    const list = [robot("Atlas", "Walker Labs"), robot("Walker S2", "UBTECH Robotics")];
    expect(searchRobots(list, "walker").map((r) => r.name)).toEqual(["Walker S2", "Atlas"]);
  });

  it("ignores case, accents, spaces and punctuation in names", () => {
    expect(names("ur-20")).toEqual(["UR20"]);
    expect(names("UR 20")).toEqual(["UR20"]);
    expect(names("walkers2")).toEqual(["Walker S2"]);
    expect(searchRobots([robot("Álpha", "Acme")], "alpha")).toHaveLength(1);
  });

  it("understands everyday words, and the word robot narrows nothing", () => {
    expect(names("robot dog")).toEqual(["Go2"]);
    expect(names("robots")).toHaveLength(ROBOTS.length);
  });

  it("forgives one slip in a word of four letters or more", () => {
    expect(names("figrue")).toEqual(["Figure 03"]);
    expect(names("unitre")).toEqual(["G1", "Go2"]);
    expect(names("walkr")).toEqual(["Walker S2"]);
    expect(oneSlipApart("walker", "wlaker")).toBe(true);
    expect(oneSlipApart("walker", "wlakre")).toBe(false);
  });

  it("needs every word to match, and finds nothing for blanks or punctuation", () => {
    expect(names("unitree humanoid")).toEqual(["G1"]);
    expect(names("unitree delivery")).toEqual([]);
    expect(names("  ")).toEqual([]);
    expect(names("!!")).toEqual([]);
  });

  it("builds an entry from a published profile, with its kind in everyday words", () => {
    const profile = {
      slug: "go2",
      name: "Go2",
      modelLine: null,
      nonAffiliationName: "Unitree Robotics",
      deploymentStatus: "Commercially available",
      categories: ["research"],
      bodyForm: "quadruped",
      claims: [],
    } as unknown as ProfileSnapshot;
    const entry = toSearchRobot(profile);
    expect(entry).toMatchObject({ slug: "go2", maker: "Unitree Robotics", status: "Commercially available" });
    expect(entry.kinds).toContain("Four-legged robot");
    expect(searchRobots([entry], "robot dog")).toHaveLength(1);
  });

  it("reads the index, drops malformed entries and reports a failed load", () => {
    expect(parseSearchIndex({ robots: [{ slug: "neo", name: "NEO", kinds: ["Humanoid", 3] }, { name: "No address" }] })).toEqual([
      { slug: "neo", name: "NEO", maker: null, model: null, kinds: ["Humanoid"], status: null },
    ]);
    expect(parseSearchIndex({ robots: null })).toBeNull();
    expect(parseSearchIndex(null)).toBeNull();
  });
});
