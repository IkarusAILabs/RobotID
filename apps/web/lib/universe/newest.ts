import type { PublishedChange } from "../observatory";
import type { ProfileSnapshot } from "../profile/snapshot";

export interface NewRobot {
  profile: ProfileSnapshot;
  /** The day its first version was published: "2026-12-30". */
  addedOn: string;
}

/**
 * The robots added to the site most recently, newest first. "New" means new here, not newly
 * launched, and the pages say so. Editors publishing an update does not make a robot new again.
 */
export function newestRobots(
  profiles: readonly ProfileSnapshot[],
  changes: readonly PublishedChange[] | null,
  limit: number,
): NewRobot[] {
  const first = new Map((changes ?? []).filter((c) => c.version_no === 1).map((c) => [c.slug, c.published_at]));
  return profiles
    .flatMap((profile) => {
      const at = first.get(profile.slug);
      return at ? [{ profile, at }] : [];
    })
    .sort((a, b) => b.at.localeCompare(a.at) || a.profile.name.localeCompare(b.profile.name, "en-GB"))
    .slice(0, limit)
    .map(({ profile, at }) => ({ profile, addedOn: at.slice(0, 10) }));
}
