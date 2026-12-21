import { CaseDefinitionSchema, StageResponseSchema } from "@platform/case-engine";
import {
  CASE_DECISION_TYPE_VALUES,
  RUBRIC_CRITERION_NAME,
  RubricCriterionSchema,
  RubricLevelNoSchema,
  rubricLevelName,
  type CaseDecisionType,
  type RubricLevelNo,
} from "@platform/content-schema";
import { z } from "zod";

/**
 * Scored case studies (EP-23; CSE-01, CSE-03, CSE-05, CSE-06). The database sends the public part of
 * a case only; which reasons count is never in this code or in the browser. Server-side module: the
 * case player imports types from it, never values.
 */
export const CASE_SLUG = /^[a-z0-9][a-z0-9-]{2,79}$/;

export const DECISION_TYPE_TEXT: Record<CaseDecisionType, string> = {
  oversight: "Oversight",
  safety: "Safety",
  governance: "Governance",
  procurement: "Buying and choosing",
  incident_response: "Responding to an incident",
  communication: "Communication",
};

const SummarySchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  decision_type: z.enum(CASE_DECISION_TYPE_VALUES),
  minutes: z.number().int(),
  scored: z.boolean(),
});
export type CaseSummary = z.infer<typeof SummarySchema>;

export function parseCaseSummaries(raw: unknown): CaseSummary[] {
  const parsed = z.array(SummarySchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

const ScoresSchema = z.object({
  scored_at: z.string().nullable(),
  scores: z.array(z.object({ criterion: RubricCriterionSchema, stage_id: z.string(), level: RubricLevelNoSchema })).min(1),
});

/** What each rubric level says about the reasons chosen, without saying which ones count. */
export const RUBRIC_LEVEL_MEANING: Record<RubricLevelNo, string> = {
  1: "The reasons that matter most here were not among those you chose.",
  2: "You chose some reasons that matter, alongside gaps or reasons that do not support a decision.",
  3: "You chose several of the reasons that matter, with little that does not support a decision.",
  4: "You chose most or all of the reasons that matter and left out those that do not support a decision.",
};

export interface CriterionFeedback {
  key: string;
  name: string;
  decision: string;
  level: string;
  meaning: string;
}

const StudySchema = z.object({
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  learner_role: z.string(),
  decision_type: z.enum(CASE_DECISION_TYPE_VALUES),
  minutes: z.number().int(),
  content_note: z.string().nullable(),
  debrief: z.array(z.string()),
  links: z.array(z.object({ href: z.string(), label: z.string() })),
  definition: CaseDefinitionSchema,
  last_result: z.unknown(),
});
export type CaseStudy = Omit<z.infer<typeof StudySchema>, "last_result"> & { lastResult: CriterionFeedback[] | null };

/** Turns a score summary into words, in rubric order. Null when it is not a score summary. */
export function parseCaseFeedback(raw: unknown, definition: CaseStudy["definition"] | null): CriterionFeedback[] | null {
  const parsed = ScoresSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data.scores.map((s) => ({
    key: `${s.criterion}-${s.stage_id}`,
    name: RUBRIC_CRITERION_NAME[s.criterion],
    decision: definition?.stages.find((stage) => stage.id === s.stage_id)?.title ?? "",
    level: rubricLevelName(s.level),
    meaning: RUBRIC_LEVEL_MEANING[s.level],
  }));
}

export function parseCaseStudy(raw: unknown): CaseStudy | null {
  const parsed = StudySchema.safeParse(raw);
  if (!parsed.success) return null;
  const { last_result, ...study } = parsed.data;
  return { ...study, lastResult: parseCaseFeedback(last_result, study.definition) };
}

/** What the player sends: the path, as choices. The same limits as the case engine. */
export const CaseChoicesSchema = z
  .array(StageResponseSchema.pick({ stageId: true, optionId: true, selectedItemIds: true }))
  .min(1)
  .max(10);
export type CaseChoice = z.infer<typeof CaseChoicesSchema>[number];

export type ScoreCaseResult =
  | { status: "scored"; feedback: CriterionFeedback[] }
  | { status: "signed_out" | "not_configured" | "unavailable" | "changed" | "attempt_limit" | "invalid" | "error" };

/** Maps a database error from submit_case_attempt to the reader-facing outcome. */
export function submitCaseFailure(error: { message?: string } | null): ScoreCaseResult {
  const code = /^([a-z_]+):/.exec(error?.message ?? "")?.[1];
  switch (code) {
    case "not_signed_in":
      return { status: "signed_out" };
    case "case_not_found":
      return { status: "unavailable" };
    case "case_changed":
      return { status: "changed" };
    case "attempt_limit":
      return { status: "attempt_limit" };
    case "invalid_responses":
      return { status: "invalid" };
    default:
      return { status: "error" };
  }
}
