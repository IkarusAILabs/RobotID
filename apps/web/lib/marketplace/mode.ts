/**
 * The marketplace switch (supabase/migrations/20270129000002_marketplace_foundation.sql, ADR-018), and
 * the decision that opening the preview needs (20270201000002_marketplace_safeguards.sql, ADR-023).
 * The database enforces both; this file only lets the admin page explain them.
 */
export const MARKETPLACE_MODES = ["off", "preview", "on"] as const;
export type MarketplaceMode = (typeof MARKETPLACE_MODES)[number];

/** The modes an admin can choose. The database refuses "on" until the marketplace is ready to open. */
export const CHOOSABLE_MODES = ["off", "preview"] as const;
export type ChoosableMode = (typeof CHOOSABLE_MODES)[number];

export const MODE_LABELS: Record<MarketplaceMode, string> = {
  off: "Off: nobody can use it",
  preview: "Preview: only people you have invited",
  on: "On: open to everyone",
};

/** Who the preview is for. The database refuses "pilot" until everything in ASSESSMENTS is confirmed. */
export const PREVIEW_SCOPES = ["team", "pilot"] as const;
export type PreviewScope = (typeof PREVIEW_SCOPES)[number];

export const SCOPE_LABELS: Record<PreviewScope, string> = {
  team: "Our team: only people with a staff role can be invited",
  pilot: "Pilot companies: people outside the team can be invited",
};

/** What ADR-018 wants done before anyone outside the team comes in. The codes are those of the database. */
export const ASSESSMENTS: Record<string, string> = {
  scope_record: "A new decision record says what the service is now, in place of the scope in ADR-011",
  legal_review: "A lawyer has reviewed the plan",
  illegal_content: "The illegal-content risk assessment is done (Online Safety Act)",
  children_access: "The children's access assessment is done (Online Safety Act)",
  children_risk: "The children's risk assessment is done, or a record says why it is not needed",
  other_rules: "The rules for under-16s and the EU Digital Services Act have been checked",
  impact: "The data protection impact assessment and the children's assessment cover the marketplace and are signed",
  age_assurance: "It is decided whether a stronger age check is needed (ADR-015)",
  notices: "The privacy notice, the terms and the rules for companies cover the marketplace and are published",
};

export const REFERENCE_MIN = 10;
export const REFERENCE_MAX = 500;

export interface MarketplaceAdmin {
  mode: MarketplaceMode;
  reason: string;
  changedAt: string | null;
  /** The last decision to open the preview, if there was one. */
  decision: { scope: PreviewScope; at: string; reference: string } | null;
  /** What is there so far, against what opening needs. Null before the migration. */
  opening: OpeningStep[] | null;
}

export interface OpeningStep {
  label: string;
  has: string;
  needs: string;
  done: boolean;
}

/**
 * What can be counted of what opening needs (ADR-029). The rest of that list, such as legal advice, a
 * person has to confirm. The numbers of listings and companies are our proposal, not yet a decision.
 */
const NEEDED = [
  ["listings", "Published listings", 10],
  ["companies", "Companies with a published listing", 5],
  ["admins", "Admins", 2],
  ["moderators", "People with the right “Marketplace moderation”", 2],
  ["reviewers", "People with the right “Evidence review”", 2],
] as const;

export function parseOpening(data: unknown): OpeningStep[] | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  const steps: OpeningStep[] = [];
  for (const [key, label, least] of NEEDED) {
    const has = d[key];
    if (typeof has !== "number") return null;
    steps.push({ label, has: String(has), needs: String(least), done: has >= least });
  }
  const approved = d.retention_approved === true;
  steps.push({ label: "Retention periods approved", has: approved ? "yes" : "no", needs: "yes", done: approved });
  return steps;
}

function parseDecision(data: unknown): MarketplaceAdmin["decision"] {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const scope = PREVIEW_SCOPES.find((s) => s === d.scope);
  if (!scope) return null;
  return { scope, at: typeof d.at === "string" ? d.at : "", reference: typeof d.reference === "string" ? d.reference : "" };
}

/** The payload of admin_marketplace(), or null when it is not what we expect. */
export function parseMarketplaceAdmin(data: unknown): MarketplaceAdmin | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const mode = MARKETPLACE_MODES.find((m) => m === d.mode);
  if (!mode) return null;
  return {
    mode,
    reason: typeof d.reason === "string" ? d.reason : "",
    changedAt: typeof d.changed_at === "string" ? d.changed_at : null,
    decision: parseDecision(d.decision),
    opening: parseOpening(d.opening),
  };
}

export const REASON_MIN = 10;
export const REASON_MAX = 500;

type ModeErrors = { mode?: string; scope?: string; confirmed?: string; reference?: string; reason?: string };

export type ModeInput =
  | { ok: true; mode: ChoosableMode; reason: string; scope: PreviewScope | null; confirmed: string[]; reference: string }
  | { ok: false; fieldErrors: ModeErrors };

/** What goes with the preview is asked for, and sent, only when the preview is chosen. */
export function parseModeInput(input: {
  mode: unknown;
  reason: unknown;
  scope?: unknown;
  confirmed?: readonly unknown[];
  reference?: unknown;
}): ModeInput {
  const mode = CHOOSABLE_MODES.find((m) => m === input.mode);
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const preview = mode === "preview";
  const scope = preview ? (PREVIEW_SCOPES.find((s) => s === input.scope) ?? null) : null;
  const pilot = scope === "pilot";
  const confirmed = pilot ? Object.keys(ASSESSMENTS).filter((code) => (input.confirmed ?? []).includes(code)) : [];
  const reference = pilot && typeof input.reference === "string" ? input.reference.replace(/\s+/g, " ").trim() : "";
  const fieldErrors: ModeErrors = {};
  if (preview && !scope) fieldErrors.scope = "Say who the preview is for";
  if (pilot && confirmed.length < Object.keys(ASSESSMENTS).length)
    fieldErrors.confirmed = "Everything in the list has to be done before people outside the team are invited";
  if (pilot && (reference.length < REFERENCE_MIN || reference.length > REFERENCE_MAX))
    fieldErrors.reference = `Say who decided, when, and where the documents are, in ${REFERENCE_MIN} to ${REFERENCE_MAX} characters`;
  if (!mode) fieldErrors.mode = "Choose off or preview";
  if (reason.length < REASON_MIN || reason.length > REASON_MAX)
    fieldErrors.reason = `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters`;
  if (!mode || Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, mode, reason, scope, confirmed, reference };
}

/** Maps the exceptions of the switch functions to plain messages. */
export function modeErrorMessage(error: unknown): string {
  const text =
    error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : "";
  if (text.startsWith("mfa_required")) return "Verify with your authenticator app again, then retry.";
  if (text.startsWith("not_authorised")) return "Only admins can change this.";
  if (text.startsWith("not_ready")) return "The marketplace cannot be opened to everyone yet.";
  if (text.startsWith("decision_required")) return "Say who the preview is for.";
  if (text.startsWith("assessments_missing"))
    return "Everything ADR-018 lists has to be done before people outside the team are invited.";
  if (text.startsWith("reference_required")) return "Say who decided, and where the documents are.";
  if (text.startsWith("outsiders_present"))
    return "People who are not staff belong to a company or are invited, so this is not a preview for the team only. Leave it off, or open it for pilot companies.";
  if (text.startsWith("reason_required")) return `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters.`;
  return "The change was not saved. Please try again.";
}
