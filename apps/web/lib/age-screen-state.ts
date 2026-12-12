import type { DobFieldName } from "./age-screen";

/**
 * State returned by the age-screen server action to the form. It never contains the date of
 * birth or the computed age: only what the visitor needs to see next.
 *
 * - idle            initial render
 * - invalid         input needs correcting (inline validation, not a refusal)
 * - not_available   neutral refusal; identical copy for anyone the service cannot serve
 * - not_configured  adult outcome but no backend configured in this environment
 * - recorded        passed outcome recorded; its id is in the HttpOnly sign-up cookie (step 2 next)
 * - error           the record could not be written; try later
 */
export type AgeScreenStatus =
  | "idle"
  | "invalid"
  | "not_available"
  | "not_configured"
  | "recorded"
  | "error";

export interface AgeScreenState {
  status: AgeScreenStatus;
  fieldErrors?: Partial<Record<DobFieldName, string>>;
  formError?: string;
}

export const initialAgeScreenState: AgeScreenState = { status: "idle" };

/** Short-lived, identifier-free cookie that discourages immediate retry (ADR-015, #DL163). */
export const AGE_SCREEN_HOLD_COOKIE = "age_screen_hold";
export const AGE_SCREEN_HOLD_SECONDS = 60 * 60 * 24;

/** Versions recorded with the outcome (database_design.md `record_age_screen`). */
export const AGE_SCREEN_VERSION = "2026-12-10.1";
export const TERMS_VERSION = "draft-2026-12-10";
