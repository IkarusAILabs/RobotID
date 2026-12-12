// Pure, I/O-free case state machine (ADR-009): next(definition, state, action) → state.
// No clock, no randomness, no scoring. The browser may run it for navigation; the server replays
// the submitted responses with the same code and rejects impossible transitions before scoring.
import type { CaseDefinition, CaseStage, CaseSubmission, StageResponse } from "./schema.ts";
import { FREE_TEXT_MAX_LENGTH } from "./schema.ts";
import { assertValidCaseDefinition } from "./validate.ts";

export type CaseStatus = "in_progress" | "paused" | "completed";

/** One step-log entry (accessibility step log; persisted as case_study_responses). */
export interface StepLogEntry {
  readonly seq: number;
  readonly stageNo: number;
  readonly response: StageResponse;
}

export interface CaseState {
  readonly caseId: string;
  readonly version: number;
  readonly currentStageId: string | null;
  readonly status: CaseStatus;
  readonly log: readonly StepLogEntry[];
}

export type EngineAction =
  | { readonly type: "respond"; readonly response: StageResponse }
  | { readonly type: "pause" }
  | { readonly type: "resume" };

export type EngineErrorCode =
  | "wrong_case"
  | "not_in_progress"
  | "not_paused"
  | "wrong_stage"
  | "option_required"
  | "option_not_allowed"
  | "unknown_option"
  | "unknown_item"
  | "duplicate_item"
  | "invalid_tier_assignment"
  | "invalid_ranking"
  | "invalid_confidence"
  | "free_text_too_long";

export interface EngineError {
  readonly code: EngineErrorCode;
  readonly message: string;
}

export type EngineResult = { readonly ok: true; readonly state: CaseState } | { readonly ok: false; readonly error: EngineError };

function fail(code: EngineErrorCode, message: string): EngineResult {
  return { ok: false, error: { code, message } };
}

/** Starts an attempt. Throws CaseDefinitionError if the definition is invalid. */
export function createInitialState(def: CaseDefinition): CaseState {
  assertValidCaseDefinition(def);
  return { caseId: def.caseId, version: def.version, currentStageId: def.startStageId, status: "in_progress", log: [] };
}

function findStage(def: CaseDefinition, id: string): CaseStage | undefined {
  return def.stages.find((s) => s.id === id);
}

function checkResponse(stage: CaseStage, r: StageResponse): EngineError | null {
  const itemIds = new Set(stage.items.map((i) => i.id));
  if (stage.isDecisionPoint) {
    if (r.optionId === null) return { code: "option_required", message: `stage ${stage.id} needs an option` };
    if (!stage.options.some((o) => o.id === r.optionId)) {
      return { code: "unknown_option", message: `option ${r.optionId} does not belong to stage ${stage.id}` };
    }
  } else if (r.optionId !== null) {
    return { code: "option_not_allowed", message: `stage ${stage.id} has no options` };
  }

  const seen = new Set<string>();
  for (const id of r.selectedItemIds) {
    if (!itemIds.has(id)) return { code: "unknown_item", message: `item ${id} does not belong to stage ${stage.id}` };
    if (seen.has(id)) return { code: "duplicate_item", message: `item ${id} selected twice` };
    seen.add(id);
  }

  if (r.tierAssignments !== null) {
    const sortable = new Set(stage.items.filter((i) => i.kind === "tier_sort_element").map((i) => i.id));
    for (const id of Object.keys(r.tierAssignments)) {
      if (!sortable.has(id)) {
        return { code: "invalid_tier_assignment", message: `item ${id} is not a tier-sort element of stage ${stage.id}` };
      }
    }
  }

  if (r.ranking !== null) {
    if (new Set(r.ranking).size !== r.ranking.length || r.ranking.some((id) => !itemIds.has(id))) {
      return { code: "invalid_ranking", message: "ranking must list distinct items of this stage" };
    }
  }

  if (r.confidenceRating !== null && (!Number.isInteger(r.confidenceRating) || r.confidenceRating < 1 || r.confidenceRating > 5)) {
    return { code: "invalid_confidence", message: "confidence rating must be an integer 1–5" };
  }

  if (r.freeText !== null && r.freeText.length > FREE_TEXT_MAX_LENGTH) {
    return { code: "free_text_too_long", message: `free text exceeds ${FREE_TEXT_MAX_LENGTH} characters` };
  }
  return null;
}

/**
 * Applies one action. Returns a new state (inputs are never mutated) or an error; never throws for
 * learner input. Pausing is an engine feature; there are no timers.
 */
export function next(def: CaseDefinition, state: CaseState, action: EngineAction): EngineResult {
  if (state.caseId !== def.caseId || state.version !== def.version) {
    return fail("wrong_case", "state belongs to a different case or version");
  }
  switch (action.type) {
    case "pause":
      if (state.status !== "in_progress") return fail("not_in_progress", "only an in-progress attempt can be paused");
      return { ok: true, state: { ...state, status: "paused" } };
    case "resume":
      if (state.status !== "paused") return fail("not_paused", "only a paused attempt can be resumed");
      return { ok: true, state: { ...state, status: "in_progress" } };
    case "respond": {
      if (state.status !== "in_progress" || state.currentStageId === null) {
        return fail("not_in_progress", "the attempt is not accepting responses");
      }
      const r = action.response;
      if (r.stageId !== state.currentStageId) {
        return fail("wrong_stage", `expected a response for stage ${state.currentStageId}, got ${r.stageId}`);
      }
      const stage = findStage(def, r.stageId);
      if (stage === undefined) return fail("wrong_stage", `stage ${r.stageId} does not exist`);
      const err = checkResponse(stage, r);
      if (err !== null) return { ok: false, error: err };

      const nextStageId = stage.isDecisionPoint
        ? (stage.options.find((o) => o.id === r.optionId)?.nextStageId ?? null)
        : stage.nextStageId;
      const entry: StepLogEntry = { seq: state.log.length + 1, stageNo: stage.stageNo, response: r };
      return {
        ok: true,
        state: {
          ...state,
          currentStageId: nextStageId,
          status: nextStageId === null ? "completed" : "in_progress",
          log: [...state.log, entry],
        },
      };
    }
  }
}

export type ReplayResult =
  | { readonly ok: true; readonly state: CaseState }
  | { readonly ok: false; readonly index: number; readonly error: EngineError };

/** Replays responses from a fresh attempt (server-side path verification before scoring). */
export function replay(def: CaseDefinition, responses: readonly StageResponse[]): ReplayResult {
  let state = createInitialState(def);
  for (let i = 0; i < responses.length; i += 1) {
    const response = responses[i] as StageResponse;
    const result = next(def, state, { type: "respond", response });
    if (!result.ok) return { ok: false, index: i, error: result.error };
    state = result.state;
  }
  return { ok: true, state };
}

/**
 * Verifies a submission against its pinned definition: same case and version, a legal path, and a
 * completed attempt. The server then scores the returned responses with @platform/scoring.
 */
export function verifySubmission(def: CaseDefinition, submission: CaseSubmission): ReplayResult {
  if (submission.caseId !== def.caseId || submission.version !== def.version) {
    return { ok: false, index: -1, error: { code: "wrong_case", message: "submission is for a different case or version" } };
  }
  const result = replay(def, submission.responses);
  if (result.ok && result.state.status !== "completed") {
    return {
      ok: false,
      index: submission.responses.length,
      error: { code: "not_in_progress", message: "the submitted path does not reach the end of the case" },
    };
  }
  return result;
}

/** Builds the client submission from a state. It contains responses only, never scores. */
export function toSubmission(state: CaseState): CaseSubmission {
  return { caseId: state.caseId, version: state.version, responses: state.log.map((e) => e.response) };
}

/** Ordered stage ids visited so far (case_study_attempts.path_stage_ids). */
export function pathStageIds(state: CaseState): string[] {
  return state.log.map((e) => e.response.stageId);
}
