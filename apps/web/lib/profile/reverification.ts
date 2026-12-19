/**
 * The re-verification schedule (POL-14, #DL20): how many months after a claim is verified it
 * is due to be checked again. The database is the authority (`editorial.policy_parameters`
 * key `reverify_months`, applied by a trigger on content.claims); this copy is what the
 * Methods page publishes, and a unit test keeps it equal to the migration. The mapping is a
 * draft until the claim property vocabulary is decided (database_design.md §20 D14).
 */
export const REVERIFY_DEFAULT_MONTHS = 12;

export const REVERIFY_MONTHS_BY_PROPERTY: Readonly<Record<string, number>> = {
  deployment: 6,
  autonomy: 6,
  capability: 6,
  limitation: 6,
  payload_kg: 12,
  mass_kg: 12,
  height_m: 12,
  top_speed_m_s: 12,
  battery_life_h: 12,
  degrees_of_freedom: 12,
  developer: 36,
  first_shown: 36,
};

/** Properties grouped by interval, shortest first, for the Methods page. */
export function scheduleGroups(): { months: number; properties: string[] }[] {
  const byMonths = new Map<number, string[]>();
  for (const [property, months] of Object.entries(REVERIFY_MONTHS_BY_PROPERTY)) {
    byMonths.set(months, [...(byMonths.get(months) ?? []), property]);
  }
  return [...byMonths.entries()]
    .sort(([a], [b]) => a - b)
    .map(([months, properties]) => ({ months, properties }));
}

/** Today as YYYY-MM-DD in UTC (dates in snapshots are UTC days). */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** True when a re-verification date (YYYY-MM-DD) has arrived. A missing date is never due. */
export function isDueForReverification(due: string | null | undefined, today: string): boolean {
  return typeof due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(due) && due <= today;
}
