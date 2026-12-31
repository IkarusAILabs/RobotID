import type { EvidenceClass } from "@platform/ui";
import { claimValueText } from "../profile/format";
import type { ProfileSnapshot } from "../profile/snapshot";

/**
 * Readiness bands (decision_log.md #DL173): how far a robot has got into real use, read from
 * the deployment status an editor evidenced and a second editor reviewed. A band describes
 * the robot, never a person or a job, and is never summed into a score.
 */
export type DeploymentBand = "deployed" | "piloted" | "demonstrated";

const BAND_BY_STATUS: Record<string, DeploymentBand> = {
  commercially_available: "deployed",
  operational: "deployed",
  pilot: "piloted",
  testing: "piloted",
  prototype: "demonstrated",
  research: "demonstrated",
  research_concluded: "demonstrated",
  announced: "demonstrated",
  concept: "demonstrated",
};

/** Discontinued and unclear statuses have no band: they are not a fair question. */
export function deploymentBand(statusCode: string | null | undefined): DeploymentBand | null {
  if (!statusCode) return null;
  return BAND_BY_STATUS[statusCode] ?? null;
}

export const BANDS: readonly DeploymentBand[] = ["deployed", "piloted", "demonstrated"];

export const BAND_TEXT: Record<DeploymentBand, { name: string; choice: string; meaning: string }> = {
  deployed: {
    name: "Deployed",
    choice: "Deployed: sold or in real, everyday use",
    meaning: "Sold or in regular use by customers, in real work, outside the maker's own demonstrations.",
  },
  piloted: {
    name: "Piloted",
    choice: "Piloted: in trials with real customers or users",
    meaning: "Being tried in real settings with real customers or users, but not yet in regular use.",
  },
  demonstrated: {
    name: "Only demonstrated",
    choice: "Only demonstrated: prototype, research or announcement",
    meaning: "Shown in demonstrations, research or announcements. Nothing yet shows it in real use.",
  },
};

/** Claim properties that tell a reader how a robot is used, in the order they are shown. */
const USE_PROPERTIES = ["deployment", "autonomy", "capability", "limitation"];

export interface ExerciseEvidence {
  id: string;
  property: string;
  value: string;
  evidenceClass: EvidenceClass;
  quote: string;
  sourceTitle: string | null;
  sourcePublisher: string | null;
  sourceUrl: string | null;
}

export interface ExerciseItem {
  slug: string;
  name: string;
  modelLine: string | null;
  band: DeploymentBand;
  statusName: string | null;
  evidencedOn: string | null;
  evidence: ExerciseEvidence[];
}

/**
 * Published robots with a clear band, by name, each with up to three use-related claims. A robot whose
 * page opens with a content note is left out: the question would show its quotes without the note.
 * So is a disputed allegation, which readers see only beside what the other side says.
 */
export function buildExerciseItems(profiles: readonly ProfileSnapshot[]): ExerciseItem[] {
  const items: ExerciseItem[] = [];
  for (const p of profiles) {
    const band = deploymentBand(p.deploymentStatusCode);
    if (!band || p.maturity === "speculative" || p.contentNote) continue;
    const evidence = p.claims
      .filter((c) => USE_PROPERTIES.includes(c.property) && !c.disputed)
      .sort((a, b) => USE_PROPERTIES.indexOf(a.property) - USE_PROPERTIES.indexOf(b.property))
      .slice(0, 3)
      .map((c): ExerciseEvidence => {
        const ref = c.references[0];
        return {
          id: c.id,
          property: c.property,
          value: claimValueText(c),
          evidenceClass: c.evidenceClass,
          quote: ref?.quote ?? "",
          sourceTitle: ref?.title ?? null,
          sourcePublisher: ref?.publisher ?? null,
          sourceUrl: ref?.url ?? null,
        };
      });
    items.push({
      slug: p.slug,
      name: p.name,
      modelLine: p.modelLine,
      band,
      statusName: p.deploymentStatus,
      evidencedOn: p.deploymentEvidencedOn,
      evidence,
    });
  }
  return items.sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

/** How many published robots sit in each band: a count of robots, never a score. */
export function bandCounts(profiles: readonly ProfileSnapshot[]): Record<DeploymentBand, number> {
  const counts: Record<DeploymentBand, number> = { deployed: 0, piloted: 0, demonstrated: 0 };
  for (const p of profiles) {
    const band = deploymentBand(p.deploymentStatusCode);
    if (band && p.maturity !== "speculative") counts[band] += 1;
  }
  return counts;
}

/**
 * One robot a day for the home page (HOME-01): the same for every reader, changing at midnight UTC.
 * Robots with a quoted claim about their use come first; without any, every robot with a band counts.
 */
export function itemOfTheDay(items: readonly ExerciseItem[], today: string): ExerciseItem | null {
  const quoted = items.filter((i) => i.evidence.some((e) => e.quote !== ""));
  const usable = quoted.length > 0 ? quoted : items;
  const day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  if (usable.length === 0 || Number.isNaN(day)) return null;
  return usable[day % usable.length] ?? null;
}
