import {
  COMPETENCY_NAME,
  COMPETENCY_VALUES,
  RANK_DISCLAIMER,
  RANK_VALUES,
  rankDisplayName,
  type Rank,
} from "@platform/content-schema";

/**
 * The public rank catalogue (design_system.md §5.21 "rankCatalogue"). Ranks and competencies
 * come from @platform/content-schema, the same table packages/scoring uses. The criteria text
 * paraphrases PLACEHOLDER_RANK_THRESHOLDS, which are pending calibration; nothing here awards
 * anything. Awards happen only server-side (ADR-010).
 */
export const RANK_CRITERIA: Record<Rank, string> = {
  robotics_explorer: "Create an account and start the orientation path.",
  robotics_analyst: "Show at least Recognise in all five competencies.",
  safety_specialist:
    "Show at least Apply in all five competencies and complete a rubric-scored case study.",
  systems_strategist:
    "Reach Decide in three competencies, including responsible decision-making, and meet the rubric standard on case studies across three themes.",
  responsible_ai_leader:
    "Reach Decide in every competency, and Contribute in one, through work reviewed by a person.",
};

export const RANKS = RANK_VALUES.map((rank) => ({
  rank,
  name: rankDisplayName(rank),
  criteria: RANK_CRITERIA[rank],
}));

export const COMPETENCIES = COMPETENCY_VALUES.map((c) => ({ code: c, name: COMPETENCY_NAME[c] }));

export { RANK_DISCLAIMER };

/**
 * Shown wherever levels, ranks or badges appear until the item banks (EP-21) are written and
 * pass marks, rank thresholds and badge criteria are calibrated (architecture_overview.md §0.1,
 * risk 2). Remove only with the calibration sign-off.
 */
export const AWARDS_PROVISIONAL =
  "Provisional: pass marks, rank thresholds and badge criteria are still being calibrated, so a level, rank or badge awarded today is a practice milestone, not a measure of competence.";
