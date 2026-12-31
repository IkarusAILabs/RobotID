/**
 * Formatting for claim values. Kept apart from snapshot.ts, which parses with zod: client
 * components import this file, and importing snapshot.ts put zod (~25 KB) in their bundles.
 */

/** A claim's value with its unit, unless the value already includes it ("10 kg", "Pilot"). */
export function claimValueText(c: { value: string; unit: string | null }): string {
  return c.unit && !c.value.includes(c.unit) ? `${c.value} ${c.unit}` : c.value;
}

/** The label on a claim that someone contests (EVD-07). An allegation never reads as a fact. */
export const DISPUTED_LABEL = "Allegation, disputed";
