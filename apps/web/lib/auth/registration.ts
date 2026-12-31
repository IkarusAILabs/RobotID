import type { createSupabaseServerClient } from "../supabase/server";

/**
 * Who can open an account (supabase/migrations/20270126000001_registration_mode.sql). The database
 * enforces the mode for every new account, however it is requested. This file only lets the pages
 * explain it, so anything unexpected reads as "restricted".
 */
export const REGISTRATION_MODES = ["disabled", "restricted", "public"] as const;
export type RegistrationMode = (typeof REGISTRATION_MODES)[number];

export const MODE_LABELS: Record<RegistrationMode, string> = {
  disabled: "Closed: nobody can open an account",
  restricted: "By invitation: only addresses you have invited",
  public: "Open: any adult can open an account",
};

export const REGISTRATION_CLOSED_MESSAGE =
  "New accounts are closed at the moment. If you already have an account, you can still sign in.";

export function isRegistrationMode(value: unknown): value is RegistrationMode {
  return typeof value === "string" && (REGISTRATION_MODES as readonly string[]).includes(value);
}

export function parseRegistrationMode(value: unknown): RegistrationMode {
  return isRegistrationMode(value) ? value : "restricted";
}

type Client = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

export async function loadRegistrationMode(supabase: Client): Promise<RegistrationMode> {
  try {
    const { data, error } = await supabase.rpc("registration_mode");
    return error ? "restricted" : parseRegistrationMode(data);
  } catch {
    return "restricted";
  }
}

export interface RegistrationInvite {
  id: string;
  email: string;
  expiresAt: string;
  expired: boolean;
}

export interface RegistrationAdmin {
  mode: RegistrationMode;
  reason: string;
  changedAt: string | null;
  invites: RegistrationInvite[];
}

/** The payload of admin_registration(), or null when it is not what we expect. */
export function parseRegistrationAdmin(data: unknown): RegistrationAdmin | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (!isRegistrationMode(d.mode) || !Array.isArray(d.invites)) return null;
  const invites: RegistrationInvite[] = [];
  for (const row of d.invites as unknown[]) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    if (typeof r.id !== "string" || typeof r.email !== "string" || typeof r.expires_at !== "string") continue;
    invites.push({ id: r.id, email: r.email, expiresAt: r.expires_at, expired: r.expired === true });
  }
  return {
    mode: d.mode,
    reason: typeof d.reason === "string" ? d.reason : "",
    changedAt: typeof d.changed_at === "string" ? d.changed_at : null,
    invites,
  };
}

export const REASON_MIN = 10;
export const REASON_MAX = 500;

export type ModeInput =
  | { ok: true; mode: RegistrationMode; reason: string }
  | { ok: false; fieldErrors: { mode?: string; reason?: string } };

export function parseModeInput(input: { mode: unknown; reason: unknown }): ModeInput {
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const fieldErrors: { mode?: string; reason?: string } = {};
  if (!isRegistrationMode(input.mode)) fieldErrors.mode = "Choose who can open an account";
  if (reason.length < REASON_MIN || reason.length > REASON_MAX)
    fieldErrors.reason = `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters`;
  if (!isRegistrationMode(input.mode) || fieldErrors.reason) return { ok: false, fieldErrors };
  return { ok: true, mode: input.mode, reason };
}

/** Maps the exceptions of the registration functions to plain messages. */
export function registrationErrorMessage(error: unknown): string {
  const text =
    error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : "";
  if (text.startsWith("mfa_required")) return "Verify with your authenticator app again, then retry.";
  if (text.startsWith("not_authorised")) return "Only admins can change registration.";
  if (text.startsWith("account_exists")) return "That address already has an account, so it needs no invitation.";
  if (text.startsWith("invalid_email")) return "Enter one email address, like name@example.com.";
  if (text.startsWith("reason_required")) return `Give a reason of ${REASON_MIN} to ${REASON_MAX} characters.`;
  return "The change was not saved. Please try again.";
}
