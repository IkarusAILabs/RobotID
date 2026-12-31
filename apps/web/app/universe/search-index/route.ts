import { loadPublishedProfiles } from "../../../lib/published-profiles";
import { toSearchRobot } from "../../../lib/universe/search";

/**
 * GET /universe/search-index: name, maker, kind and status of every published robot, for the
 * search box (RobotSearch). Loaded only when a reader opens or focuses the search. The matching
 * itself happens in the browser. `robots` is null when the profiles could not be loaded.
 */
export const dynamic = "force-static";
export const revalidate = 300;

export async function GET(): Promise<Response> {
  const loaded = await loadPublishedProfiles();
  if (loaded.kind === "error") return Response.json({ robots: null });
  const robots = loaded.kind === "ok" ? loaded.profiles.map(toSearchRobot) : [];
  return Response.json({ robots: robots.sort((a, b) => a.name.localeCompare(b.name, "en-GB")) });
}
