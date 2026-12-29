/**
 * What GET /journey/next returns, for the home page's "Continue learning" card (HOME-02).
 * Used in the browser, so this file has no zod and no server imports.
 */
export interface LearningStep {
  title: string;
  text: string;
  href: string;
  action: string;
}

export interface ContinueAnswer {
  signedIn: boolean;
  /** Null when nothing is waiting, or when the record could not be read. */
  step: LearningStep | null;
}

function parseStep(raw: unknown): LearningStep | null {
  if (!raw || typeof raw !== "object") return null;
  const { title, text, href, action } = raw as Record<string, unknown>;
  if (typeof title !== "string" || typeof text !== "string" || typeof action !== "string") return null;
  // Only pages of this site.
  if (typeof href !== "string" || !/^\/(?![/\\])/.test(href)) return null;
  return { title, text, href, action };
}

export function parseContinueAnswer(raw: unknown): ContinueAnswer | null {
  if (!raw || typeof raw !== "object") return null;
  const { signedIn, step } = raw as Record<string, unknown>;
  if (typeof signedIn !== "boolean") return null;
  return { signedIn, step: signedIn ? parseStep(step) : null };
}
