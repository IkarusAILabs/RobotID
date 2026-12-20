import type { ProfileFile } from "./profile-import";

/*
 * Batch helpers for the Studio: import several prepared profiles at once, and approve every
 * claim on a profile that the reviewer may approve. Neither skips a rule. Each profile is
 * imported in its own transaction with every quote checked word for word, and each claim
 * approval is an ordinary review recorded under the reviewer's name. The database still
 * refuses claims the reviewer wrote or last edited.
 */

export const BULK_PROFILES_FIELD = "bulk-profiles";
export const BULK_CONFIRM_FIELD = "bulk-confirm";
export const BULK_CHECKED_ON_FIELD = "bulk-checked-on";
export const APPROVE_ALL_CONFIRM_FIELD = "approve-all-confirm";

/** Prepared profiles whose web address is not yet used by a profile in the Studio. */
export function notYetImported(
  prepared: readonly ProfileFile[],
  existingSlugs: Iterable<string>,
): ProfileFile[] {
  const taken = new Set(existingSlugs);
  return prepared.filter((p) => !taken.has(p.entity.slug));
}

export type BulkOutcome =
  | { name: string; ok: true }
  | { name: string; ok: false; reason: string };

/** The message shown when some profiles could not be imported. */
export function bulkImportMessage(outcomes: readonly BulkOutcome[]): string {
  const done = outcomes.filter((o) => o.ok).map((o) => o.name);
  const failed = outcomes.filter((o): o is Extract<BulkOutcome, { ok: false }> => !o.ok);
  const parts: string[] = [];
  parts.push(
    done.length > 0
      ? `Imported ${done.length} of ${outcomes.length} as drafts: ${done.join(", ")}.`
      : "Nothing was imported.",
  );
  if (failed.length > 0) {
    parts.push(`Not imported: ${failed.map((f) => `${f.name} (${f.reason})`).join("; ")}.`);
    parts.push("Open each one that failed under Prepared profiles to import it on its own.");
  }
  return parts.join(" ");
}

interface ReviewableClaim {
  id: string;
  status: string;
  written_by_me?: boolean | null | undefined;
}

/** Claims waiting for review that this reviewer did not write or last edit. */
export function approvableClaimIds(claims: readonly ReviewableClaim[]): string[] {
  return claims.filter((c) => c.status === "proposed" && c.written_by_me !== true).map((c) => c.id);
}
