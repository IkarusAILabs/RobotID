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

const AchievementBadgeSchema = BadgeSchema.extend({
  met: z.boolean(),
  earned_at: z.string().nullable(),
  evidence_count: z.number().int().min(0),
  competencies: z.array(AchievementCompetencySchema),
});

const AchievementsSchema = z.object({
  badges: z.array(AchievementBadgeSchema),
  lenses: z.array(LensSchema.extend({ unlocked_at: z.string() })),
});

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
