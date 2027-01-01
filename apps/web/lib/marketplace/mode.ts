/**
 * The marketplace switch (supabase/migrations/20270129000002_marketplace_foundation.sql, ADR-018).
 * The database enforces it; this file only lets the admin page explain it.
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

export interface MarketplaceAdmin {
  mode: MarketplaceMode;
  reason: string;
  changedAt: string | null;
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
  };
}

export const REASON_MIN = 10;
export const REASON_MAX = 500;

export type ModeInput =
  | { ok: true; mode: ChoosableMode; reason: string }
  | { ok: false; fieldErrors: { mode?: string; reason?: string } };

export function parseModeInput(input: { mode: unknown; reason: unknown }): ModeInput {
  const mode = CHOOSABLE_MODES.find((m) => m === input.mode);
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const fieldErrors: { mode?: string; reason?: string } = {};
  if (!mode) fieldErrors.mode = "Choose off or preview";
  if (reason.length < REASON_MIN || reason.length > REASON_MAX)
    fieldErrors.reason = `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters`;
  if (!mode || fieldErrors.reason) return { ok: false, fieldErrors };
  return { ok: true, mode, reason };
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
  if (text.startsWith("reason_required")) return `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters.`;
  return "The change was not saved. Please try again.";
}
