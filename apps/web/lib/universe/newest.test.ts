import { describe, expect, it } from "vitest";
import type { PublishedChange } from "../observatory";
import type { ProfileSnapshot } from "../profile/snapshot";
import { newestRobots } from "./newest";

const profile = (slug: string) => ({ slug, name: slug.toUpperCase() }) as unknown as ProfileSnapshot;
const version = (slug: string, version_no: number, published_at: string) => ({ slug, version_no, published_at }) as unknown as PublishedChange;

describe("new robots", () => {
  const profiles = [profile("a"), profile("b"), profile("c"), profile("d")];
  const changes = [
    version("a", 1, "2026-12-01T10:00:00+00:00"),
    version("a", 2, "2026-12-31T10:00:00+00:00"),
    version("b", 1, "2026-12-20T10:00:00+00:00"),
    version("c", 1, "2026-12-20T10:00:00+00:00"),
    version("withdrawn", 1, "2026-12-30T10:00:00+00:00"),
  ];

  it("orders by first publication, then name; an update does not make a robot new again", () => {
    expect(newestRobots(profiles, changes, 3).map((r) => [r.profile.slug, r.addedOn])).toEqual([
      ["b", "2026-12-20"],
      ["c", "2026-12-20"],
      ["a", "2026-12-01"],
    ]);
  });

  it("respects the limit and shows nothing when the dates cannot be read", () => {
    expect(newestRobots(profiles, changes, 1)).toHaveLength(1);
    expect(newestRobots(profiles, null, 3)).toEqual([]);
  });
});
