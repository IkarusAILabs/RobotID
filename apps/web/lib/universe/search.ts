import type { ProfileSnapshot } from "../profile/snapshot";
import { bodyFormByCode } from "./body-forms";
import { categoriesForProfile } from "./categories";

/**
 * CAT-01 robot search. One matcher for the search box on every page and for the list on /universe,
 * so both find the same robots. Results are ordered by how well the text matches, then by name:
 * never by popularity, danger or quality. Pure and free of zod, because it runs in the browser.
 */
export interface SearchRobot {
  slug: string;
  name: string;
  maker: string | null;
  model: string | null;
  /** Category names, body form and everyday words for them: "Four-legged robot", "robot dog". */
  kinds: string[];
  /** Deployment status, shown beside the result. */
  status: string | null;
}

/** Everyday words people type for a body form, where its name does not already say it. */
const EVERYDAY_WORDS: Record<string, string> = {
  humanoid: "android",
  quadruped: "dog quadruped",
  robot_arm: "cobot manipulator",
  wheeled_field: "tractor weeder",
  multirotor: "uav quadcopter",
  floor_cleaner: "vacuum hoover mop",
  underwater_vehicle: "submarine rov auv",
  planetary_rover: "mars",
  capsule: "pill swallow",
  personal_transporter: "wheelchair",
};

export function toSearchRobot(p: ProfileSnapshot): SearchRobot {
  const form = p.bodyForm && p.bodyForm !== "other" ? bodyFormByCode(p.bodyForm) : null;
  const everyday = p.bodyForm ? EVERYDAY_WORDS[p.bodyForm] : undefined;
  return {
    slug: p.slug,
    name: p.name,
    maker: p.nonAffiliationName,
    model: p.modelLine,
    kinds: [...categoriesForProfile(p).map((c) => c.name), ...(form ? [form.name] : []), ...(everyday ? [everyday] : [])],
    status: p.deploymentStatus,
  };
}

/** Lower case, no accents, and punctuation as spaces: "UR-20" and "ur 20" read the same. */
function words(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Every profile is a robot, so these words narrow nothing. */
const FILLER = new Set(["robot", "robots", "the", "a", "an", "by", "from"]);

/** True when the words differ by one slip: a letter missing, added, changed or swapped with its neighbour. */
export function oneSlipApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  if (restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1)) return true;
  return restA.length > 1 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
}

const MIN_FUZZY = 4;

/** 0 is the best match; null means the term is nowhere in the robot. */
function termScore(term: string, name: string[], squashedName: string, maker: string[], kinds: string[]): number | null {
  if (name.some((w) => w.startsWith(term))) return 0;
  if (squashedName.includes(term)) return 1;
  if (maker.some((w) => w.startsWith(term))) return 2;
  if (kinds.some((w) => w.startsWith(term))) return 3;
  if (term.length >= MIN_FUZZY && [...name, ...maker].some((w) => w.length >= MIN_FUZZY && oneSlipApart(term, w))) return 4;
  return null;
}

/** How well a robot matches the text (0 is best), or null when some word matches nothing. */
export function searchScore(robot: SearchRobot, query: string): number | null {
  const typed = words(query);
  const meaningful = typed.filter((w) => !FILLER.has(w));
  const terms = meaningful.length > 0 ? meaningful : typed;
  // Nothing typed matches everything; punctuation alone matches nothing.
  if (terms.length === 0) return query.trim() === "" ? 0 : null;

  const name = words(robot.name);
  const squashedName = name.join("");
  // "walkers2" and "ur-20": the whole query against the name without its spaces.
  if (squashedName.startsWith(terms.join(""))) return -1;

  const maker = words([robot.maker ?? "", robot.model ?? ""].join(" "));
  const kinds = words(robot.kinds.join(" "));
  let total = 0;
  for (const term of terms) {
    const score = termScore(term, name, squashedName, maker, kinds);
    if (score === null) {
      // "Robot" can be part of a name, so a query of filler words alone still finds everything.
      if (FILLER.has(term)) continue;
      return null;
    }
    total += score;
  }
  return total;
}

export function searchRobots(robots: readonly SearchRobot[], query: string): SearchRobot[] {
  if (!query.trim()) return [];
  return robots
    .flatMap((robot) => {
      const score = searchScore(robot, query);
      return score === null ? [] : [{ robot, score }];
    })
    .sort((a, b) => a.score - b.score || a.robot.name.localeCompare(b.robot.name, "en-GB"))
    .map((r) => r.robot);
}

const isText = (v: unknown): v is string => typeof v === "string";
const textOrNull = (v: unknown) => (isText(v) ? v : null);

/** Reads /universe/search-index in the browser. Null when the list could not be loaded. */
export function parseSearchIndex(body: unknown): SearchRobot[] | null {
  const robots = body && typeof body === "object" ? (body as { robots?: unknown }).robots : null;
  if (!Array.isArray(robots)) return null;
  return robots.flatMap((raw: unknown) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    if (!isText(r.slug) || !isText(r.name)) return [];
    const kinds = Array.isArray(r.kinds) ? r.kinds.filter(isText) : [];
    return [{ slug: r.slug, name: r.name, maker: textOrNull(r.maker), model: textOrNull(r.model), kinds, status: textOrNull(r.status) }];
  });
}
