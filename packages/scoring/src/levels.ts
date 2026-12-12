// Level attainment and D&N six-to-five dimension roll-up (CPF; DL80; database_design.md §10.3).
import {
  CHALLENGE_DIMENSION_ROLLUP,
  CHALLENGE_DIMENSION_VALUES,
  COMPETENCY_VALUES,
  type ChallengeDimension,
  type Competency,
  type CompetencyLevelNo,
  type ConfirmedLevelNo,
  type EvidenceSourceKind,
  type EvidenceStatus,
} from "@platform/content-schema";

export type LevelProfile = Readonly<Record<Competency, ConfirmedLevelNo>>;
export type ChallengeDimensionLevels = Readonly<Partial<Record<ChallengeDimension, ConfirmedLevelNo>>>;

export function emptyLevelProfile(): Record<Competency, ConfirmedLevelNo> {
  return {
    scientific_understanding: 0,
    evidence_assessment: 0,
    critical_thinking: 0,
    safety_awareness: 0,
    responsible_decision_making: 0,
  };
}

function maxLevel(a: ConfirmedLevelNo, b: ConfirmedLevelNo): ConfirmedLevelNo {
  return a >= b ? a : b;
}

function minLevel(a: ConfirmedLevelNo, b: ConfirmedLevelNo): ConfirmedLevelNo {
  return a <= b ? a : b;
}

/**
 * Rolls the six D&N challenge dimensions up into the five competencies.
 * - 1:1 dimensions pass their level through.
 * - Dimensions sharing a roll-up group (risk awareness + human safety → safety awareness) are
 *   non-compensatory: the competency counts only at the level that EVERY member meets, i.e. the
 *   minimum; a missing member means 0.
 * Competencies with no contributing dimension are omitted from the result.
 */
export function rollUpChallengeDimensions(
  levels: ChallengeDimensionLevels,
): Partial<Record<Competency, ConfirmedLevelNo>> {
  const out: Partial<Record<Competency, ConfirmedLevelNo>> = {};
  interface Group {
    competency: Competency;
    level: ConfirmedLevelNo;
    anyPresent: boolean;
  }
  const groups = new Map<string, Group>();
  for (const dim of CHALLENGE_DIMENSION_VALUES) {
    const rule = CHALLENGE_DIMENSION_ROLLUP[dim];
    const level = levels[dim];
    if (rule.rollupGroup === null) {
      if (level !== undefined) out[rule.rollsUpTo] = maxLevel(out[rule.rollsUpTo] ?? 0, level);
      continue;
    }
    const initial: Group = { competency: rule.rollsUpTo, level: 4, anyPresent: false };
    const g = groups.get(rule.rollupGroup) ?? initial;
    g.level = minLevel(g.level, level ?? 0);
    g.anyPresent = g.anyPresent || level !== undefined;
    groups.set(rule.rollupGroup, g);
  }
  for (const g of groups.values()) {
    if (g.anyPresent) out[g.competency] = maxLevel(out[g.competency] ?? 0, g.level);
  }
  return out;
}

/** One learning.competency_evidence row, as needed for level attainment. */
export interface EvidenceRow {
  readonly competency: Competency;
  readonly levelNo: CompetencyLevelNo;
  /** D&N challenge dimension, when the row came from a D&N challenge. */
  readonly challengeDimension?: ChallengeDimension | null | undefined;
  readonly sourceKind: EvidenceSourceKind;
  readonly isHeldOut: boolean;
  readonly status: EvidenceStatus;
}

/**
 * True when the row may confirm a level: status confirmed (spaced re-check passed),
 * held-out or rubric/artefact sourced (practice never confirms, CPF rule 3), and Contribute
 * (level 4) only through a human-reviewed contribute artefact (CPF rule 6).
 */
export function evidenceCountsTowardLevel(row: EvidenceRow): boolean {
  if (row.status !== "confirmed") return false;
  if (!(row.isHeldOut || row.sourceKind === "rubric_score" || row.sourceKind === "contribute_artefact")) return false;
  if (row.levelNo === 4 && row.sourceKind !== "contribute_artefact") return false;
  return true;
}

/**
 * Highest confirmed level per competency from evidence rows.
 * D&N rows tagged with a challenge dimension are first grouped per dimension and rolled up,
 * so Safety awareness from D&N evidence counts at a level only when both Risk awareness and
 * Human safety meet it. Rows without a challenge dimension count directly.
 */
export function confirmedLevelsFromEvidence(rows: readonly EvidenceRow[]): LevelProfile {
  const direct = emptyLevelProfile();
  const dims: Partial<Record<ChallengeDimension, ConfirmedLevelNo>> = {};
  for (const row of rows) {
    if (!evidenceCountsTowardLevel(row)) continue;
    const dim = row.challengeDimension ?? null;
    if (dim === null) {
      direct[row.competency] = maxLevel(direct[row.competency], row.levelNo);
    } else {
      if (CHALLENGE_DIMENSION_ROLLUP[dim].rollsUpTo !== row.competency) {
        throw new RangeError(`evidence row dimension ${dim} does not roll up into ${row.competency}`);
      }
      dims[dim] = maxLevel(dims[dim] ?? 0, row.levelNo);
    }
  }
  const rolled = rollUpChallengeDimensions(dims);
  const out = emptyLevelProfile();
  for (const c of COMPETENCY_VALUES) out[c] = maxLevel(direct[c], rolled[c] ?? 0);
  return out;
}

/** Confirmed levels never decrease (CPF rule 7): per-competency maximum of previous and computed. */
export function mergeLevelsMonotonic(previous: LevelProfile, computed: LevelProfile): LevelProfile {
  const out = emptyLevelProfile();
  for (const c of COMPETENCY_VALUES) out[c] = maxLevel(previous[c], computed[c]);
  return out;
}
