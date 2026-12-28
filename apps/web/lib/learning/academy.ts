import {
  COMPETENCY_VALUES,
  competencyLevelName,
  type CompetencyLevelNo,
} from "@platform/content-schema";
import { z } from "zod";

/**
 * The Academy framework and the reader's own awards (ACA-06, ACA-12). The catalogue is public
 * reference data: five competencies, four levels, five ranks and eight core badges. A signed-in
 * reader's badges and unlocked lenses come from my_achievements; neither is ever written here.
 */

const CompetencySchema = z.object({
  code: z.enum(COMPETENCY_VALUES),
  name: z.string(),
  short_code: z.string(),
  weight_percent: z.number(),
  display_order: z.number().int(),
});

const LevelSchema = z.object({
  level_no: z.number().int().min(1).max(4),
  name: z.string(),
});

const RankSchema = z.object({
  code: z.string(),
  level_no: z.number().int().min(1).max(5),
  name: z.string(),
});

const LensSchema = z.object({
  code: z.string(),
  name: z.string(),
});

const BadgeCompetencySchema = z.object({
  code: z.enum(COMPETENCY_VALUES),
  name: z.string(),
  min_level_no: z.number().int().min(1).max(4),
});

const BadgeSchema = z.object({
  code: z.string(),
  name: z.string(),
  level_no: z.number().int().min(1).max(4),
  criteria_narrative: z.string(),
  lens: LensSchema.nullable(),
  competencies: z.array(BadgeCompetencySchema),
});

const CatalogueSchema = z.object({
  competencies: z.array(CompetencySchema),
  levels: z.array(LevelSchema),
  ranks: z.array(RankSchema),
  lenses: z.array(LensSchema),
  badges: z.array(BadgeSchema),
});

export type Catalogue = z.infer<typeof CatalogueSchema>;
export type Badge = z.infer<typeof BadgeSchema>;
export type Lens = z.infer<typeof LensSchema>;

export function parseCatalogue(raw: unknown): Catalogue | null {
  const parsed = CatalogueSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const AchievementCompetencySchema = BadgeCompetencySchema.extend({
  confirmed_level_no: z.number().int().min(0).max(4),
  met: z.boolean(),
});

/** One confirmed result an award rests on. The questions and answers are never included. */
const BadgeEvidenceSchema = z.object({
  competency_name: z.string(),
  level_no: z.number().int().min(1).max(4),
  source_kind: z.string(),
  check_title: z.string().nullable(),
  check_slug: z.string().nullable(),
  passed_at: z.string(),
  confirmed_at: z.string().nullable(),
});

/** my_achievements() does not repeat the criteria text: that comes from the catalogue. */
const AchievementBadgeSchema = BadgeSchema.omit({ criteria_narrative: true }).extend({
  met: z.boolean(),
  earned_at: z.string().nullable(),
  evidence_count: z.number().int().min(0),
  // Missing until migration 20270106000001 is applied.
  evidence: z.array(BadgeEvidenceSchema).default([]),
  competencies: z.array(AchievementCompetencySchema),
});

const AchievementsSchema = z.object({
  badges: z.array(AchievementBadgeSchema),
  lenses: z.array(LensSchema.extend({ unlocked_at: z.string() })),
});

export type BadgeEvidence = z.infer<typeof BadgeEvidenceSchema>;
export type AchievementBadge = z.infer<typeof AchievementBadgeSchema>;
export type Achievements = z.infer<typeof AchievementsSchema>;

export function parseAchievements(raw: unknown): Achievements | null {
  const parsed = AchievementsSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function achievementByCode(achievements: Achievements | null): Map<string, AchievementBadge> {
  return new Map((achievements?.badges ?? []).map((b) => [b.code, b]));
}

/** "Apply" for 2; "" for a number outside 1-4. */
export function badgeStage(levelNo: number): string {
  return levelNo >= 1 && levelNo <= 4 ? competencyLevelName(levelNo as CompetencyLevelNo) : "";
}

const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/London",
});

/** "9 December 2026", or "" when there is no valid date. */
export function formatDay(iso: string | null): string {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? DAY.format(d) : "";
}

/** "Evidence assessment, Apply: passed 1 December 2026, confirmed by a re-check on 9 December 2026." */
export function evidenceSentence(e: BadgeEvidence): string {
  const passed = formatDay(e.passed_at);
  const confirmed = formatDay(e.confirmed_at);
  const when = [
    passed ? `passed ${passed}` : "",
    confirmed ? `${e.source_kind === "quiz_answer" ? "confirmed by a re-check on" : "confirmed on"} ${confirmed}` : "",
  ].filter(Boolean);
  return `${e.competency_name}, ${badgeStage(e.level_no)}${when.length > 0 ? `: ${when.join(", ")}` : ""}.`;
}

/** The competencies a badge still needs, with where the reader stands now. */
export function unmetCompetencies(badge: AchievementBadge): string[] {
  return badge.competencies
    .filter((c) => !c.met)
    .map((c) =>
      c.confirmed_level_no > 0
        ? `${c.name}: needs ${badgeStage(c.min_level_no)}, you are at ${badgeStage(c.confirmed_level_no)}`
        : `${c.name}: needs ${badgeStage(c.min_level_no)}, no confirmed level yet`,
    );
}

/** One line on a badge's state for the reader, or null when the catalogue is all there is. */
export function badgeStateSentence(badge: AchievementBadge): string {
  if (badge.met) {
    return "Earned. It is part of your record and stays.";
  }
  const unmet = unmetCompetencies(badge);
  return unmet.length > 0 ? `Not yet. ${unmet.join("; ")}.` : "Criteria met. It is written on your next scored check.";
}
