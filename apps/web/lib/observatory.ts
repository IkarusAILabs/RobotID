import type { EvidenceClass } from "@platform/ui";
import { z } from "zod";
import type { CorrectionEntry } from "./corrections";
import { findConflicts } from "./profile/conflicts";
import { evidenceMix, type ProfileSnapshot } from "./profile/snapshot";
import { CATEGORIES, categoriesForProfile } from "./universe/categories";

/**
 * Observatory figures (EP-26, screen_map.md S-23). Everything is counted from published
 * versions, always with a denominator. Nothing here measures the world, only our coverage of it.
 */

/** One published version of a live profile, compared with the version before it. */
const changeSchema = z.object({
  slug: z.string(),
  name: z.string(),
  version_no: z.number(),
  published_at: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
  claims_total: z.number(),
  claims_added: z.number(),
  claims_rechecked: z.number(),
  claims_retired: z.number(),
  status_from: z.string().nullish(),
  status_to: z.string().nullish(),
});
export type PublishedChange = z.infer<typeof changeSchema>;

export function parseChanges(raw: unknown): PublishedChange[] | null {
  const parsed = z.array(changeSchema).safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export interface MonthOfChanges {
  /** "2026-12" */
  month: string;
  newProfiles: PublishedChange[];
  updates: PublishedChange[];
  /** Deployment status changes in either direction, discontinued included (OBV-02). */
  statusChanges: { slug: string; name: string; from: string; to: string }[];
  rechecked: number;
  added: number;
  retired: number;
  corrections: number;
  withdrawals: number;
}

const MAX_MONTHS = 6;

/** The current month (even when empty), then earlier months in which something changed. */
export function changesByMonth(
  changes: readonly PublishedChange[],
  log: readonly CorrectionEntry[],
  today: string,
): MonthOfChanges[] {
  const current = today.slice(0, 7);
  const months = new Set([
    current,
    ...changes.map((c) => c.published_at.slice(0, 7)),
    ...log.flatMap((c) => (c.loggedOn ? [c.loggedOn.slice(0, 7)] : [])),
  ]);
  return [...months]
    .sort()
    .reverse()
    .slice(0, MAX_MONTHS)
    .map((month) => {
      const inMonth = changes.filter((c) => c.published_at.startsWith(month));
      const logged = log.filter((c) => c.loggedOn?.startsWith(month));
      const updates = inMonth.filter((c) => c.version_no > 1);
      const sum = (key: "claims_added" | "claims_rechecked" | "claims_retired") =>
        updates.reduce((n, c) => n + c[key], 0);
      return {
        month,
        newProfiles: inMonth.filter((c) => c.version_no === 1),
        updates,
        statusChanges: updates.flatMap((c) =>
          c.status_from && c.status_to && c.status_from !== c.status_to
            ? [{ slug: c.slug, name: c.name, from: c.status_from, to: c.status_to }]
            : [],
        ),
        rechecked: sum("claims_rechecked"),
        added: sum("claims_added"),
        retired: sum("claims_retired"),
        corrections: logged.filter((c) => c.kind === "correction").length,
        withdrawals: logged.filter((c) => c.kind === "withdrawal").length,
      };
    });
}

export function monthName(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** Status columns, as content.deployment_statuses.observatory_column maps them. */
const COLUMNS = [
  { key: "research", name: "Research", codes: ["research", "research_concluded"] },
  { key: "experimental", name: "Experimental", codes: ["prototype", "testing", "pilot"] },
  { key: "commercial", name: "Commercial", codes: ["commercially_available"] },
  { key: "operational", name: "Operational", codes: ["operational"] },
] as const;

export interface StatusColumn {
  key: string;
  name: string;
  profiles: ProfileSnapshot[];
}

/** The four columns, always shown, then "Other" for announced, concept, discontinued and unclear. */
export function statusBoard(profiles: readonly ProfileSnapshot[]): StatusColumn[] {
  const byName = [...profiles].sort((a, b) => a.name.localeCompare(b.name));
  const columns: StatusColumn[] = COLUMNS.map(({ key, name, codes }) => ({
    key,
    name,
    profiles: byName.filter((p) => (codes as readonly string[]).includes(p.deploymentStatusCode ?? "")),
  }));
  const placed = new Set(columns.flatMap((c) => c.profiles));
  const other = byName.filter((p) => !placed.has(p));
  return other.length > 0 ? [...columns, { key: "other", name: "Other or unclear", profiles: other }] : columns;
}

export interface Coverage {
  profiles: number;
  claims: number;
  categories: { code: string; name: string; count: number }[];
  emptyCategories: number;
  /** Profiles in no category: a gap in our own filing. */
  unplaced: { slug: string; name: string }[];
  evidence: { evidenceClass: EvidenceClass; count: number }[];
  /** Claims whose re-check date has passed, out of the claims that have one (OBV-04). */
  overdue: number;
  dated: number;
  /** Measurements for which a profile publishes different values (CAT-05). */
  conflicts: { slug: string; name: string; property: string; label: string }[];
}

export function coverage(profiles: readonly ProfileSnapshot[], today: string): Coverage {
  const placed = profiles.map((p) => categoriesForProfile(p).map((c) => c.code));
  const claims = profiles.flatMap((p) => p.claims);
  const due = claims.flatMap((c) => (c.reverifyDue ? [c.reverifyDue] : []));
  const categories = CATEGORIES.map((c) => ({
    code: c.code,
    name: c.name,
    count: placed.filter((codes) => codes.includes(c.code)).length,
  }));
  return {
    profiles: profiles.length,
    claims: claims.length,
    categories,
    emptyCategories: categories.filter((c) => c.count === 0).length,
    unplaced: profiles.filter((_, i) => placed[i]?.length === 0).map(({ slug, name }) => ({ slug, name })),
    evidence: evidenceMix(claims),
    overdue: due.filter((d) => d < today).length,
    dated: due.length,
    conflicts: profiles.flatMap(({ slug, name, claims: own }) =>
      findConflicts(own).map(({ property, label }) => ({ slug, name, property, label })),
    ),
  };
}

export interface UpkeepEntry {
  key: string;
  /** "2026-12-20" */
  day: string;
  /** Null when there is no public page to link to, as after a withdrawal. */
  slug: string | null;
  name: string;
  text: string;
}

const claimCount = (n: number) => `${n} ${n === 1 ? "claim" : "claims"}`;

function updateText(c: PublishedChange): string {
  const parts = [
    c.claims_rechecked > 0 ? `${claimCount(c.claims_rechecked)} checked again` : "",
    c.claims_added > 0 ? `${claimCount(c.claims_added)} added` : "",
    c.claims_retired > 0 ? `${claimCount(c.claims_retired)} retired` : "",
    c.status_from && c.status_to && c.status_from !== c.status_to ? `status moved from ${c.status_from} to ${c.status_to}` : "",
  ].filter(Boolean);
  return `Updated to version ${c.version_no}${parts.length > 0 ? `: ${parts.join(", ")}` : ""}.`;
}

/**
 * The latest updates, corrections and withdrawals, newest first (HOME-03). New profiles are left
 * out: this shows upkeep, not growth. An update that corrected something is listed once, as the
 * correction.
 */
export function recentUpkeep(
  changes: readonly PublishedChange[],
  log: readonly CorrectionEntry[],
  limit: number,
): UpkeepEntry[] {
  const corrected = new Set(log.flatMap((c) => (c.kind === "correction" ? [`${c.slug}@${c.newVersionNo}`] : [])));
  const updates = changes
    .filter((c) => c.version_no > 1 && !corrected.has(`${c.slug}@${c.version_no}`))
    .map((c) => ({
      key: `${c.slug}@${c.version_no}`,
      day: c.published_at.slice(0, 10),
      slug: c.slug,
      name: c.name,
      text: updateText(c),
    }));
  const logged = log.flatMap((c) =>
    c.loggedOn
      ? [
          {
            key: c.id,
            day: c.loggedOn,
            slug: c.kind === "correction" ? c.slug : null,
            name: c.name,
            text: `${c.kind === "correction" ? "Corrected" : "Withdrawn"}: ${c.summary}`,
          },
        ]
      : [],
  );
  return [...updates, ...logged].sort((a, b) => b.day.localeCompare(a.day) || a.name.localeCompare(b.name)).slice(0, limit);
}
