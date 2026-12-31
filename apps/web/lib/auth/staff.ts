/**
 * Staff roles (database_design.md §4; AUTH-04). Results of `public.my_staff_roles()` and
 * `public.staff_directory` are parsed defensively: the exact return shapes are owned by the
 * supabase/ migrations, so unknown shapes yield "no roles" (deny) rather than a crash.
 */
export const STAFF_ROLES = ["editor", "senior_editor", "admin"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const STAFF_CAPABILITIES = [
  "creation_approval",
  "policy_review",
  "asset_review",
  "learning_design",
  "artefact_review",
  "marketplace_moderation",
  "evidence_review",
] as const;
export type StaffCapability = (typeof STAFF_CAPABILITIES)[number];

export const ROLE_LABELS: Record<StaffRole, string> = {
  editor: "Editor",
  senior_editor: "Senior editor",
  admin: "Admin",
};

export const CAPABILITY_LABELS: Record<StaffCapability, string> = {
  creation_approval: "Creation approval (editorial lead)",
  policy_review: "Policy review",
  asset_review: "Asset review",
  learning_design: "Learning design",
  artefact_review: "Artefact review",
  marketplace_moderation: "Marketplace moderation",
  evidence_review: "Supplier evidence review",
};

export interface StaffGrant {
  role: StaffRole;
  capabilities: StaffCapability[];
}

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

export function isStaffCapability(value: unknown): value is StaffCapability {
  return typeof value === "string" && (STAFF_CAPABILITIES as readonly string[]).includes(value);
}

function parseCapabilities(raw: unknown): StaffCapability[] {
  if (Array.isArray(raw)) return raw.filter(isStaffCapability);
  // Postgres array literal, if the column arrives as text: {policy_review,asset_review}
  if (typeof raw === "string" && raw.startsWith("{") && raw.endsWith("}")) {
    return raw.slice(1, -1).split(",").map((s) => s.trim()).filter(isStaffCapability);
  }
  return [];
}

function parseGrant(raw: unknown): StaffGrant | null {
  if (isStaffRole(raw)) return { role: raw, capabilities: [] };
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const role = row.role ?? row.staff_role;
  if (!isStaffRole(role)) return null;
  return { role, capabilities: parseCapabilities(row.capabilities) };
}

/** Rows from `my_staff_roles()`: an array of rows, a single row, or null (learners). */
export function parseStaffRoles(data: unknown): StaffGrant[] {
  const rows = Array.isArray(data) ? data : data == null ? [] : [data];
  const out: StaffGrant[] = [];
  for (const raw of rows) {
    const grant = parseGrant(raw);
    if (grant) out.push(grant);
  }
  return out;
}

const RANK: Record<StaffRole, number> = { editor: 1, senior_editor: 2, admin: 3 };

export function highestRole(grants: readonly StaffGrant[]): StaffRole | null {
  let best: StaffRole | null = null;
  for (const g of grants) {
    if (!best || RANK[g.role] > RANK[best]) best = g.role;
  }
  return best;
}

export function isStaff(grants: readonly StaffGrant[]): boolean {
  return grants.length > 0;
}

export function isAdmin(grants: readonly StaffGrant[]): boolean {
  return grants.some((g) => g.role === "admin");
}

export interface StaffDirectoryEntry {
  userId: string;
  email: string | null;
  role: StaffRole;
  capabilities: StaffCapability[];
  grantedAt: string | null;
  /** Whether the person has a verified MFA factor (null if the directory does not say). */
  mfaEnrolled: boolean | null;
}

/** Rows from the admin-only `public.staff_directory()` function. */
export function parseStaffDirectory(data: unknown): StaffDirectoryEntry[] {
  if (!Array.isArray(data)) return [];
  const out: StaffDirectoryEntry[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const userId = row.user_id ?? row.id;
    const role = row.role;
    if (typeof userId !== "string" || !isStaffRole(role)) continue;
    // Rows for revoked roles, if the view includes them, are not current staff.
    if (typeof row.revoked_at === "string" && row.revoked_at.length > 0) continue;
    out.push({
      userId,
      email: typeof row.email === "string" ? row.email : null,
      role,
      capabilities: parseCapabilities(row.capabilities),
      grantedAt: typeof row.granted_at === "string" ? row.granted_at : null,
      mfaEnrolled: typeof row.mfa_enrolled === "boolean" ? row.mfa_enrolled : null,
    });
  }
  return out;
}

export type GrantInput =
  | { ok: true; email: string; role: StaffRole; capabilities: StaffCapability[] }
  | { ok: false; fieldErrors: Partial<Record<"email" | "role", string>> };

/** The grant form: email of an existing account, a role, and any capability flags. */
export function parseGrantInput(input: {
  email: unknown;
  role: unknown;
  capabilities: unknown[];
}): GrantInput {
  const fieldErrors: Partial<Record<"email" | "role", string>> = {};
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    fieldErrors.email = "Enter the email address of an existing account";
  }
  if (!isStaffRole(input.role)) fieldErrors.role = "Choose a role";
  if (fieldErrors.email || fieldErrors.role || !isStaffRole(input.role)) {
    return { ok: false, fieldErrors };
  }
  const capabilities = Array.from(new Set(input.capabilities.filter(isStaffCapability)));
  return { ok: true, email, role: input.role, capabilities };
}

/**
 * Maps role-administration errors (Postgres exception text from supabase/migrations
 * …20261211000003) to plain messages. Unknown errors get a generic message.
 */
export function staffAdminErrorMessage(error: unknown): string {
  const text =
    error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
      ? (error as { message: string }).message
      : "";
  if (text.startsWith("mfa_required")) return "Verify with your authenticator app again, then retry.";
  if (text.startsWith("not_authorised")) return "Only admins can change staff roles.";
  if (text.startsWith("self_grant_not_allowed")) return "You cannot change your own role. Ask another admin.";
  if (text.startsWith("self_revoke_not_allowed")) return "You cannot revoke your own role. Ask another admin.";
  if (text.startsWith("account_not_found")) return "No account uses that email address.";
  if (text.startsWith("account_not_active")) return "That account is not active.";
  if (text.startsWith("anonymous_account")) return "Staff need a permanent account with an email address.";
  if (text.includes("last_admin") || text.includes("keep_one_admin") || text.includes("at least one"))
    return "There must always be at least one admin.";
  return "The change was not saved. Please try again.";
}
