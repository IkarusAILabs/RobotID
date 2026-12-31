import { propertyLabel } from "./properties";
import type { ProfileClaim } from "./snapshot";

/**
 * CAT-05 / DS-10: published claims about one measurement that do not give the same value. They
 * are shown side by side with their sources and dates, never averaged and never ranked.
 *
 * Only measurements are compared. A robot has many capabilities, uses and limitations, so two
 * of those are not a disagreement. When it is not certain that two values agree, they are
 * shown as different: a conflict must never be hidden.
 *
 * Client components import this file, so it must not import zod (types only from snapshot.ts).
 */
export interface ClaimConflict {
  property: string;
  label: string;
  claims: ProfileClaim[];
}

/** The unit a curated measurement is in when its text names none. */
const MEASUREMENTS = new Map<string, string>([
  ["payload_kg", "kg"],
  ["mass_kg", "kg"],
  ["height_m", "m"],
  ["top_speed_m_s", "m/s"],
  ["battery_life_h", "h"],
  ["degrees_of_freedom", ""],
]);

/** Statements in words: several can be true of one robot, whatever numbers they mention. */
const STATEMENTS = new Set([
  "capability",
  "deployment",
  "autonomy",
  "limitation",
  "developer",
  "first_shown",
  "software",
  "safety_standard",
]);

type Kind = "mass" | "length" | "speed" | "time";

/** Accepted spellings, each with what it measures and its size in kg, m, m/s or hours. */
const SPELLINGS: readonly (readonly [string, Kind, number])[] = [
  ["kg kilogram kilograms", "mass", 1],
  ["g gram grams", "mass", 0.001],
  ["t tonne tonnes", "mass", 1000],
  ["lb lbs pound pounds", "mass", 0.45359237],
  ["m metre metres meter meters", "length", 1],
  ["cm", "length", 0.01],
  ["mm", "length", 0.001],
  ["ft feet foot", "length", 0.3048],
  ["in inch inches", "length", 0.0254],
  ["m/s mps", "speed", 1],
  ["km/h kph kmh", "speed", 1 / 3.6],
  ["mph", "speed", 0.44704],
  ["h hr hrs hour hours", "time", 1],
  ["min mins minute minutes", "time", 1 / 60],
];

interface Unit {
  kind: Kind;
  size: number;
}

const UNITS = new Map<string, Unit>();
for (const [names, kind, size] of SPELLINGS) {
  // One object per unit, so two spellings of the same unit compare as identical.
  const unit: Unit = { kind, size };
  for (const name of names.split(" ")) UNITS.set(name, unit);
}

interface Quantity {
  amount: number;
  unit: string;
}

const QUANTITY = /(\d[\d,]*(?:\.\d+)?)\s*(km\/h|m\/s|[a-z]+)?/g;

/** Every number in the text with its unit; in "2 to 4 h" the 2 takes the unit that follows. */
function quantities(c: ProfileClaim): Quantity[] {
  // A count has no unit: in "23 in total" the "in" is not inches.
  const isCount = MEASUREMENTS.get(c.property) === "";
  const found = [...c.value.toLowerCase().matchAll(QUANTITY)].map((m) => ({
    amount: Number((m[1] ?? "").replace(/,/g, "")),
    unit: !isCount && m[2] && UNITS.has(m[2]) ? m[2] : null,
  }));
  let next = isCount ? "" : c.unit?.toLowerCase() ?? MEASUREMENTS.get(c.property) ?? "";
  const out: Quantity[] = [];
  for (const q of found.reverse()) {
    if (q.unit) next = q.unit;
    out.unshift({ amount: q.amount, unit: q.unit ?? next });
  }
  return out;
}

/** Same unit: the same number. Different units: within 2%, as makers round conversions. */
function same(a: Quantity, b: Quantity): boolean {
  const ua = UNITS.get(a.unit);
  const ub = UNITS.get(b.unit);
  if (a.unit === b.unit || (ua && ua === ub)) return a.amount === b.amount;
  if (!ua || !ub || ua.kind !== ub.kind) return false;
  const x = a.amount * ua.size;
  const y = b.amount * ub.size;
  return Math.abs(x - y) <= 0.02 * Math.max(x, y);
}

/** "12 kg (26 lb)" states one quantity twice; keep the first. */
function distinct(list: Quantity[]): Quantity[] {
  return list.filter((q, i) => !list.slice(0, i).some((p) => p.unit !== q.unit && same(p, q)));
}

function agree(a: ProfileClaim, b: ProfileClaim): boolean {
  const words = (c: ProfileClaim) => c.value.toLowerCase().replace(/\s+/g, " ").trim();
  if (words(a) === words(b) && (a.unit ?? "") === (b.unit ?? "")) return true;
  const qa = distinct(quantities(a));
  const qb = distinct(quantities(b));
  return qa.length > 0 && qa.length === qb.length && qa.every((q, i) => same(q, qb[i] as Quantity));
}

function isMeasurement(c: ProfileClaim): boolean {
  if (STATEMENTS.has(c.property)) return false;
  return MEASUREMENTS.has(c.property) || UNITS.has(c.unit?.toLowerCase() ?? "");
}

/** The measurements whose claims disagree, in the order the profile first mentions them. */
export function findConflicts(claims: readonly ProfileClaim[]): ClaimConflict[] {
  const byProperty = new Map<string, ProfileClaim[]>();
  for (const c of claims) {
    if (isMeasurement(c)) byProperty.set(c.property, [...(byProperty.get(c.property) ?? []), c]);
  }
  return [...byProperty]
    .filter(([, group]) => group.some((a, i) => group.slice(i + 1).some((b) => !agree(a, b))))
    .map(([property, group]) => ({ property, label: propertyLabel(property), claims: group }));
}
