// Public (render) part of a case definition and the learner's responses (ADR-009).
// The render part is cacheable and is sent to the browser, so it must never carry scoring data:
// every object schema is strict, and a definition with e.g. `scoringKey`, `isCorrect` or
// `acceptableItemIds` fails to parse. Scoring keys live server-side (@platform/scoring).
import {
  CaseItemKindSchema,
  CaseTemplateSchema,
  ClassificationTierSchema,
  RubricCriterionSchema,
  StageTypeSchema,
} from "@platform/content-schema";
import { z } from "zod";

const IdSchema = z.string().min(1).max(200);

/** Max length of formative free text (DB CHECK on case_study_responses.free_text). */
export const FREE_TEXT_MAX_LENGTH = 4000;

export const CaseOptionSchema = z.strictObject({
  id: IdSchema,
  text: z.string().min(1),
  /** Required non-empty at publish ("an option without a consequence" blocks publish). */
  consequenceText: z.string().nullable(),
  tradeOffRevealed: z.string().nullable(),
  /** Stage this option leads to; null ends the case. */
  nextStageId: IdSchema.nullable(),
  isGatherOrEscalate: z.boolean(),
  /** Rubric criteria the option's route evidences (never a correctness value). */
  criteria: z.array(RubricCriterionSchema),
});
export type CaseOption = z.infer<typeof CaseOptionSchema>;

export const CaseItemSchema = z.strictObject({
  id: IdSchema,
  kind: CaseItemKindSchema,
  label: z.string().min(1),
});
export type CaseItem = z.infer<typeof CaseItemSchema>;

export const CaseStageSchema = z.strictObject({
  id: IdSchema,
  stageNo: z.number().int().min(1).max(10),
  stageType: StageTypeSchema,
  isDecisionPoint: z.boolean(),
  title: z.string().min(1),
  /** Said before this stage is shown, so a reader can skip it (CSE-08). */
  contentNote: z.string().min(1).optional(),
  /** What has happened, in paragraphs. */
  situation: z.array(z.string().min(1)).optional(),
  infoAvailable: z.array(z.string().min(1)).optional(),
  infoUnknown: z.array(z.string().min(1)).optional(),
  /** The question that introduces `items`. */
  itemPrompt: z.string().min(1).optional(),
  /** Decision stages branch through options; other stages have none. */
  options: z.array(CaseOptionSchema),
  /** Structured items the learner can select, sort or rank. */
  items: z.array(CaseItemSchema),
  /** Rubric criteria this stage is mapped to (case_study_stage_criteria). */
  criteria: z.array(RubricCriterionSchema),
  /** Successor of a non-decision stage; null ends the case. Must be null on decision stages. */
  nextStageId: IdSchema.nullable(),
});
export type CaseStage = z.infer<typeof CaseStageSchema>;

export const CaseDefinitionSchema = z.strictObject({
  caseId: IdSchema,
  /** Pinned published version; attempts replay against exactly this version. */
  version: z.number().int().min(1),
  template: CaseTemplateSchema,
  startStageId: IdSchema,
  stages: z.array(CaseStageSchema).min(1),
});
export type CaseDefinition = z.infer<typeof CaseDefinitionSchema>;

/** One stage response (case_study_responses). Free text is formative and never scored. */
export const StageResponseSchema = z.strictObject({
  stageId: IdSchema,
  optionId: IdSchema.nullable(),
  selectedItemIds: z.array(IdSchema),
  tierAssignments: z.record(IdSchema, ClassificationTierSchema).nullable(),
  ranking: z.array(IdSchema).nullable(),
  confidenceRating: z.number().int().min(1).max(5).nullable(),
  freeText: z.string().max(FREE_TEXT_MAX_LENGTH).nullable(),
});
export type StageResponse = z.infer<typeof StageResponseSchema>;

/** What the client submits for server-side replay and scoring. Contains no scores. */
export const CaseSubmissionSchema = z.strictObject({
  caseId: IdSchema,
  version: z.number().int().min(1),
  responses: z.array(StageResponseSchema).max(10),
});
export type CaseSubmission = z.infer<typeof CaseSubmissionSchema>;
