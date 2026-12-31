import type { EvidenceClass } from "@platform/ui";
import { claimValueText } from "../profile/format";
import type { ProfileSnapshot } from "../profile/snapshot";
import { BANDS, deploymentBand, type DeploymentBand } from "./bands";

/**
 * Kinds of work (decision_log.md #DL170, #DL173). Mirrors util.work_task_groups() in migration
 * 20261213000001; the database refuses any other code. A kind of work describes where a robot
 * is used, never a person or a job title.
 */
export const WORK_TASK_GROUPS = [
  { code: "warehousing_logistics", name: "Warehousing and logistics", examples: "picking, packing, moving goods, sorting parcels" },
  { code: "delivery_driving", name: "Delivery and driving", examples: "taxis, lorries, last-mile delivery" },
  { code: "manufacturing", name: "Manufacturing", examples: "assembly, machine tending, welding, quality checks" },
  { code: "inspection_maintenance", name: "Inspection and maintenance", examples: "industrial sites, energy, pipes, infrastructure" },
  { code: "cleaning_facilities", name: "Cleaning and facilities", examples: "floor cleaning, building services" },
  { code: "retail_hospitality", name: "Retail and hospitality", examples: "shelf scanning, serving, food preparation" },
  { code: "agriculture_food", name: "Agriculture and food", examples: "harvesting, weeding, milking, food processing" },
  { code: "healthcare_care", name: "Healthcare and care", examples: "surgery support, hospital logistics, care tasks" },
  { code: "construction", name: "Construction", examples: "surveying, bricklaying, site monitoring" },
  { code: "security_patrol", name: "Security and patrol", examples: "patrols, monitoring premises" },
  { code: "home_domestic", name: "Home and domestic", examples: "household chores, home help" },
  { code: "research_education", name: "Research and education", examples: "labs, teaching platforms" },
] as const;

export type WorkTaskGroup = (typeof WORK_TASK_GROUPS)[number]["code"];

const CODES = new Set<string>(WORK_TASK_GROUPS.map((g) => g.code));

export function isWorkTaskGroup(code: unknown): code is WorkTaskGroup {
  return typeof code === "string" && CODES.has(code);
}

export function workTaskGroupName(code: string): string {
  return WORK_TASK_GROUPS.find((g) => g.code === code)?.name ?? code;
}

export interface WorkEvidence {
  slug: string;
  robot: string;
  band: DeploymentBand;
  claimId: string;
  property: string;
  value: string;
  evidenceClass: EvidenceClass;
  quote: string;
  sourceTitle: string | null;
  sourcePublisher: string | null;
  sourceUrl: string | null;
}

export interface WorkGroupSummary {
  code: WorkTaskGroup;
  name: string;
  examples: string;
  /** How far the most advanced robot in this kind of work has got; null when nothing is published. */
  furthest: DeploymentBand | null;
  counts: Record<DeploymentBand, number>;
  evidence: WorkEvidence[];
}

/**
 * For each kind of work: the published robots with a claim tagged with it, their band, and
 * the tagged claims with quotes. Counts are robots, not claims; nothing is scored. A disputed
 * allegation is left out: it is shown only on the profile, beside what the other side says.
 */
export function summariseWork(profiles: readonly ProfileSnapshot[]): WorkGroupSummary[] {
  return WORK_TASK_GROUPS.map((group) => {
    const counts: Record<DeploymentBand, number> = { deployed: 0, piloted: 0, demonstrated: 0 };
    const evidence: WorkEvidence[] = [];
    for (const p of profiles) {
      const band = deploymentBand(p.deploymentStatusCode);
      if (!band || p.maturity === "speculative") continue;
      const tagged = p.claims.filter((c) => c.taskGroup === group.code && !c.disputed);
      if (tagged.length === 0) continue;
      counts[band] += 1;
      for (const c of tagged) {
        const ref = c.references[0];
        evidence.push({
          slug: p.slug,
          robot: p.name,
          band,
          claimId: c.id,
          property: c.property,
          value: claimValueText(c),
          evidenceClass: c.evidenceClass,
          quote: ref?.quote ?? "",
          sourceTitle: ref?.title ?? null,
          sourcePublisher: ref?.publisher ?? null,
          sourceUrl: ref?.url ?? null,
        });
      }
    }
    evidence.sort((a, b) => BANDS.indexOf(a.band) - BANDS.indexOf(b.band) || a.robot.localeCompare(b.robot, "en-GB"));
    const furthest = BANDS.find((b) => counts[b] > 0) ?? null;
    return { code: group.code, name: group.name, examples: group.examples, furthest, counts, evidence };
  });
}
