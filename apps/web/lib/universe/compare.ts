import { autonomyText } from "../profile/autonomy";
import { findConflicts } from "../profile/conflicts";
import { DISPUTED_LABEL, claimValueText } from "../profile/format";
import type { ProfileClaim, ProfileSnapshot } from "../profile/snapshot";
import { propertyLabel, PROPERTY_OPTIONS } from "../profile/properties";
import { isSafetyStandardClaim } from "../profile/safety-standards";

/**
 * CAT-06 / S-05 Compare: two or three published robots, attribute by attribute. Facts only:
 * no totals, no winner, no ordering of robots by any attribute (design_system.md §5.14).
 * Columns keep the order the reader chose. Speculative profiles cannot be compared.
 */
export const MAX_COMPARE = 3;
export const MIN_COMPARE = 2;

export function canCompare(p: ProfileSnapshot): boolean {
  return p.maturity !== "speculative";
}

/** `?ids=a,b,c` → up to three distinct, well-formed slugs in the order given. */
export function parseIds(raw: string | null): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const s of raw.split(",")) {
    const slug = s.trim().toLowerCase();
    if (/^[a-z0-9][a-z0-9-]{0,80}$/.test(slug) && !out.includes(slug)) out.push(slug);
    if (out.length === MAX_COMPARE) break;
  }
  return out;
}

/** Slugs from `?ids=a,b` or, from the no-JavaScript picker form, `?a=&b=&c=`. */
export function idsFromParams(params: URLSearchParams): string[] {
  const ids = params.get("ids");
  if (ids) return parseIds(ids);
  return parseIds(
    ["a", "b", "c"]
      .map((k) => params.get(k) ?? "")
      .filter(Boolean)
      .join(","),
  );
}

export function compareHref(slugs: readonly string[]): string {
  return slugs.length ? `/universe/compare?ids=${slugs.join(",")}` : "/universe/compare";
}

export type Column =
  | { kind: "profile"; slug: string; profile: ProfileSnapshot }
  | { kind: "missing"; slug: string; reason: "not_found" | "speculative" };

export function resolveColumns(
  profiles: readonly ProfileSnapshot[],
  slugs: readonly string[],
): Column[] {
  return slugs.map((slug) => {
    const profile = profiles.find((p) => p.slug === slug);
    if (!profile) return { kind: "missing", slug, reason: "not_found" };
    if (!canCompare(profile)) return { kind: "missing", slug, reason: "speculative" };
    return { kind: "profile", slug, profile };
  });
}

export interface Cell {
  /** Plain text used to detect differences. */
  text: string;
  claims: ProfileClaim[];
  /** The claims give different values for one measurement (CAT-05). */
  conflict?: boolean;
}

export interface Row {
  key: string;
  label: string;
  cells: (Cell | null)[];
  /** Limitations and autonomy never hide under "differences only" (S-05). */
  alwaysShow: boolean;
}

const ALWAYS = new Set(["limitation", "autonomy"]);
const ORDER = new Map<string, number>(PROPERTY_OPTIONS.map((o, i) => [o.value, i]));

export function buildRows(columns: readonly Column[]): Row[] {
  const profiles = columns.map((c) => (c.kind === "profile" ? c.profile : null));
  const fact = (key: string, label: string, get: (p: ProfileSnapshot) => string | null): Row => ({
    key,
    label,
    alwaysShow: false,
    cells: profiles.map((p) => {
      if (!p) return null;
      const v = get(p);
      return { text: v ?? "", claims: [] };
    }),
  });
  const rows: Row[] = [
    fact("maker", "Maker", (p) => p.nonAffiliationName),
    fact("model", "Model line", (p) => p.modelLine),
    fact("status", "Deployment status", (p) => p.deploymentStatus),
  ];
  if (profiles.some((p) => p && p.autonomy.length > 0)) {
    rows.push({
      ...fact("autonomy", "Autonomy by use", (p) => p.autonomy.map(autonomyText).join(". ") || null),
      alwaysShow: true,
    });
  }
  const props = new Set<string>();
  for (const p of profiles) {
    for (const c of p?.claims ?? []) {
      // Side by side, a gap in our record would read as a robot falling short of a standard.
      if (!isSafetyStandardClaim(c)) props.add(c.property);
    }
  }
  const sorted = [...props].sort(
    (a, b) => (ORDER.get(a) ?? 99) - (ORDER.get(b) ?? 99) || a.localeCompare(b),
  );
  for (const prop of sorted) {
    rows.push({
      key: `claim:${prop}`,
      label: propertyLabel(prop),
      alwaysShow: ALWAYS.has(prop),
      cells: profiles.map((p) => {
        if (!p) return null;
        const claims = p.claims.filter((c) => c.property === prop);
        // The evidence class is part of the value: "10 kg, demonstrated" and "10 kg, claimed"
        // are different facts and must not hide under "differences only".
        return {
          text: claims
            .map((c) => `${c.disputed ? `${DISPUTED_LABEL}: ` : ""}${claimValueText(c)} [${c.evidenceClass}]`)
            .sort()
            .join(" | "),
          claims,
          conflict: findConflicts(claims).length > 0,
        };
      }),
    });
  }
  return rows;
}

/** True when the robots' values differ (an empty cell counts as a value). */
export function differs(row: Row): boolean {
  const texts = row.cells.filter((c): c is Cell => c !== null).map((c) => c.text);
  return new Set(texts).size > 1;
}
