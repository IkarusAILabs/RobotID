"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { AUTONOMY_MODES, SUPERVISION_STRUCTURES, USE_CONTEXTS } from "../../../lib/profile/autonomy";
import { PROPERTY_PATTERN } from "../../../lib/profile/properties";
import { checkExternalReview } from "../../../lib/studio/external-review";
import { SLUG_PATTERN, UUID_PATTERN, parseStudioEntity, slugify } from "../../../lib/studio/parse";
import { CONFIDENCE_OPTIONS, isManualPolicyFlag, reverifyErrorMessage, studioErrorMessage } from "../../../lib/studio/vocab";
import { CLAIM_RESULTS, nextTransition } from "../../../lib/studio/workflow";
import { isWorkTaskGroup } from "../../../lib/readiness/work";
import { APPROVE_ALL_CONFIRM_FIELD } from "../../../lib/studio/bulk";
import { CAPABILITY_SLUG_PATTERN } from "../../../lib/studio/capabilities";
import { isBodyFormCode } from "../../../lib/universe/body-forms";
import { isCategoryCode } from "../../../lib/universe/categories";

/*
 * ST-03 / ST-04 / ST-13 entity workspace actions. The database is the authority: every RPC
 * checks the staff role (aal2), the four-eyes rules and the workflow. These actions only
 * validate input, call one RPC and translate its errors.
 */

const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function entityPage(id: string, done?: string): string {
  return `/studio/entities/${id}${done ? `?done=${done}${CLAIM_RESULTS.has(done) ? "#claims" : ""}` : ""}`;
}

async function supabaseOrNull() {
  const session = await getSessionContext();
  return session.kind === "signed_in" ? session.supabase : null;
}

function readEntityFields(formData: FormData, creating: boolean): { fields: Record<string, string>; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const name = text(formData, "canonical_name");
  const slug = text(formData, "slug") || slugify(name);
  if (!name) errors["entity-name"] = "Give the robot's name.";
  else if (name.length > 200) errors["entity-name"] = "Use at most 200 characters for the name.";
  if (!SLUG_PATTERN.test(slug)) errors["entity-slug"] = "Use lower-case letters, numbers and single hyphens for the web address.";

  const fields: Record<string, string> = {
    canonical_name: name,
    slug,
    model: text(formData, "model"),
    variant: text(formData, "variant"),
    deployment_status_code: text(formData, "deployment_status_code"),
    deployment_status_evidenced_on: text(formData, "deployment_status_evidenced_on"),
    maturity_label_code: text(formData, "maturity_label_code"),
    maturity_override_rationale: text(formData, "maturity_override_rationale"),
    summary: text(formData, "summary"),
    non_affiliation_name: text(formData, "non_affiliation_name"),
  };
  if (fields.deployment_status_evidenced_on && !/^\d{4}-\d{2}-\d{2}$/.test(fields.deployment_status_evidenced_on)) {
    errors["entity-evidenced-on"] = "Give the date as year-month-day.";
  }
  if (creating) fields.kind = text(formData, "kind") === "organisation" ? "organisation" : "robot";
  return { fields, errors };
}

export async function createEntity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const { fields, errors } = readEntityFields(formData, true);
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;

  const { data, error } = await supabase.rpc("studio_save_entity", { p_id: null as unknown as string, p_fields: fields });
  if (error || typeof data !== "string") return { status: "error", message: studioErrorMessage(error) };
  revalidatePath("/studio/entities");
  redirect(entityPage(data, "created"));
}

export async function saveEntity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const { fields, errors } = readEntityFields(formData, false);
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;

  const { error } = await supabase.rpc("studio_save_entity", { p_id: id, p_fields: fields });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "saved"));
}

export async function addClaim(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const errors: FieldErrors = {};
  const chosen = text(formData, "property");
  const property = chosen === "other" ? text(formData, "property_other") : chosen;
  if (!PROPERTY_PATTERN.test(property)) {
    errors[chosen === "other" ? "claim-property-other" : "claim-property"] =
      "Choose what the claim is about, or name it with lower-case letters, numbers and underscores.";
  }
  const value = text(formData, "value_raw_text");
  if (!value) errors["claim-value"] = "Give the value as the source states it.";
  const evidenceClass = text(formData, "evidence_class");
  if (!["IV", "MD", "RD", "PR", "UC"].includes(evidenceClass)) errors["claim-evidence"] = "Choose an evidence class.";
  const confidence = CONFIDENCE_OPTIONS.find((o) => o.code === text(formData, "confidence"));
  if (!confidence) errors["claim-confidence"] = "Choose a confidence level.";
  const capabilityStatus = text(formData, "capability_status");
  if (property === "capability" && !capabilityStatus) {
    errors["claim-capability-status"] = "Say whether the capability is demonstrated, claimed or a target.";
  }
  const taskGroup = text(formData, "task_group");
  if (taskGroup && !isWorkTaskGroup(taskGroup)) errors["claim-task-group"] = "Choose a kind of work from the list, or none.";
  if (Object.keys(errors).length > 0 || !confidence) return { status: "invalid", fieldErrors: errors };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_add_claim", {
    p_entity_id: id,
    p_fields: {
      property,
      value_raw_text: value,
      unit: text(formData, "unit"),
      evidence_class: evidenceClass,
      confidence: confidence.value,
      show_unverified_label: confidence.code === "low" || evidenceClass === "UC",
      capability_status: property === "capability" ? capabilityStatus : "",
      task_group: taskGroup,
    },
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "claim-added"));
}

export async function deleteClaim(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const claimId = text(formData, "claimId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(claimId)) {
    return { status: "error", message: "The claim could not be found. Reload the page." };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_delete_claim", { p_claim_id: claimId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "claim-deleted"));
}

export async function addReference(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const claimId = text(formData, "claimId");
  const snapshotId = text(formData, "snapshotId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(claimId)) {
    return { status: "error", message: "The claim could not be found. Reload the page." };
  }
  if (!UUID_PATTERN.test(snapshotId)) return { status: "error", message: "Choose the source you read." };
  const quote = text(formData, "quote");
  if (!quote) return { status: "error", message: "Paste the sentence from the source that supports the claim." };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_add_reference", {
    p_claim_id: claimId,
    p_snapshot_id: snapshotId,
    p_quote: quote,
    p_locator: text(formData, "locator"),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "quote-added"));
}

export async function reviewClaim(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const claimId = text(formData, "claimId");
  const decision = text(formData, "decision");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(claimId) || !["accept", "reject"].includes(decision)) {
    return { status: "error", message: "The claim could not be found. Reload the page." };
  }
  const notes = text(formData, "notes");
  if (decision === "reject" && !notes) return { status: "error", message: "Give a short reason for rejecting the claim." };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("record_review", {
    p_kind: "claim",
    p_id: claimId,
    p_stage: "claim",
    p_decision: decision,
    p_checklist: { quote_matches_source: decision === "accept" },
    p_notes: notes,
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, decision === "accept" ? "claim-approved" : "claim-rejected"));
}

/**
 * Approves every claim the reviewer was shown, after they confirm comparing each quote with its
 * source. One ordinary review per claim, recorded under the reviewer's name; the database
 * still refuses a claim they wrote or last edited. Stops at the first refusal and says how
 * many were approved before it.
 */
export async function approveAllClaims(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const claimIds = formData.getAll("claimId").filter((v): v is string => typeof v === "string");
  if (!UUID_PATTERN.test(id) || claimIds.length === 0 || !claimIds.every((c) => UUID_PATTERN.test(c))) {
    return { status: "error", message: "The claims could not be found. Reload the page." };
  }
  if (formData.get(APPROVE_ALL_CONFIRM_FIELD) !== "yes") {
    return {
      status: "invalid",
      fieldErrors: { [APPROVE_ALL_CONFIRM_FIELD]: "Confirm that you compared every quote with its source." },
    };
  }

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  let approved = 0;
  for (const claimId of claimIds) {
    const { error } = await supabase.rpc("record_review", {
      p_kind: "claim",
      p_id: claimId,
      p_stage: "claim",
      p_decision: "accept",
      p_checklist: { quote_matches_source: true },
      p_notes: "Approved with “Approve all claims” after comparing every quote with its source.",
    });
    if (error) {
      revalidatePath(entityPage(id));
      return {
        status: "error",
        message: `Approved ${approved} of ${claimIds.length} claims, then stopped: ${studioErrorMessage(error)} Reload the page to see where it stopped.`,
      };
    }
    approved += 1;
  }
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "claims-approved"));
}

/** Submit for review (runs the automated checks), approve, send onward, or return to draft. */
export async function moveEntity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const to = text(formData, "to");
  const allowed = ["automated_checks", "policy_review", "second_approval", "approved", "draft"];
  if (!UUID_PATTERN.test(id) || !allowed.includes(to)) {
    return { status: "error", message: "That step is not available. Reload the page." };
  }
  const note = text(formData, "note");
  if (to === "draft" && !note) return { status: "error", message: "Say why the profile goes back to draft." };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { data, error } = await supabase.rpc("transition_status", { p_kind: "entity", p_id: id, p_to: to, p_note: note });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  const status = data && typeof data === "object" && !Array.isArray(data) ? (data as { status?: unknown }).status : null;
  if (to === "automated_checks") redirect(entityPage(id, status === "editorial_review" ? "submitted" : "checks-failed"));
  redirect(entityPage(id, to === "draft" ? "returned" : "moved"));
}

/**
 * Editorial, policy, uplift-test or second-approval review of the current version. An accepted
 * review that completes its stage also moves the profile on. The database checks both calls; if
 * the move is refused the review still stands, and the page offers the move on its own.
 */
export async function reviewEntity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const stage = text(formData, "stage");
  const decision = text(formData, "decision");
  const stages: Record<string, string[]> = {
    editorial: ["accept", "changes_requested", "reject"],
    policy: ["pass", "fail", "unsure"],
    uplift_test: ["pass", "fail", "unsure"],
    second_approval: ["accept", "reject"],
  };
  if (!UUID_PATTERN.test(id) || !stages[stage]) return { status: "error", message: "That review is not available. Reload the page." };
  if (!stages[stage]?.includes(decision)) {
    return { status: "invalid", fieldErrors: { [`review-${stage}-decision`]: "Choose a decision." } };
  }
  const notes = text(formData, "notes");
  if (!["accept", "pass"].includes(decision) && !notes) {
    return { status: "invalid", fieldErrors: { [`review-${stage}-notes`]: "Give a short reason for this decision." } };
  }
  const checklist: Record<string, boolean> = {};
  for (const key of formData.getAll("checklist")) if (typeof key === "string" && /^[a-z_]{1,40}$/.test(key)) checklist[key] = true;

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("record_review", {
    p_kind: "entity",
    p_id: id,
    p_stage: stage,
    p_decision: decision,
    p_checklist: checklist,
    p_notes: notes,
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };

  const result = ["accept", "pass"].includes(decision) ? await moveOn(supabase, id) : "review-returned";
  revalidatePath(entityPage(id));
  redirect(entityPage(id, result));
}

/** After a passing review: moves the profile to its next step when nothing else is missing. */
async function moveOn(supabase: NonNullable<Awaited<ReturnType<typeof supabaseOrNull>>>, id: string): Promise<string> {
  const { data } = await supabase.rpc("studio_entity", { p_id: id });
  const current = parseStudioEntity(data);
  const to = current ? nextTransition(current) : null;
  if (!to) return "reviewed";
  const moved = await supabase.rpc("transition_status", { p_kind: "entity", p_id: id, p_to: to });
  if (moved.error) return "reviewed";
  return to === "approved" ? "review-approved" : "review-moved";
}

/** STU-14: an outside reviewer must sign off this profile, or (senior editors) no longer must. */
export async function requireExternalReview(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const required = text(formData, "required") === "yes";
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const reason = text(formData, "reason");
  if (reason.length < 10 || reason.length > 1000) {
    return { status: "invalid", fieldErrors: { "external-reason": "Say why, in 10 to 1,000 characters." } };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_require_external_review", { p_id: id, p_reason: reason, p_required: required });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, required ? "external-required" : "external-dropped"));
}

/** STU-11: sets a content-policy flag, or (senior editors, on a draft) clears one. */
export async function setPolicyFlag(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const set = text(formData, "set") === "yes";
  const changingNote = set && text(formData, "change") === "note";
  const key = changingNote ? "flag-note" : set ? "flag-add" : "flag-clear";
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const flag = text(formData, "flag");
  const reason = text(formData, "reason");
  const note = text(formData, "note");
  const withNote = set && flag === "content_note";
  const errors: FieldErrors = {};
  if (!isManualPolicyFlag(flag)) errors[key] = "Choose a flag from the list.";
  if (reason.length < 10 || reason.length > 1000) errors[`${key}-reason`] = "Say why, in 10 to 1,000 characters.";
  if (withNote && (note.length < 20 || note.length > 500)) {
    errors[`${key}-reader`] = "Say what the page mentions, in 20 to 500 characters.";
  }
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_set_policy_flag", {
    p_flag: flag,
    p_id: id,
    p_reason: reason,
    p_set: set,
    ...(withNote ? { p_reader_note: note } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  if (flag === "sensitive_system_no_3d") {
    // Readers see this one at once: cards and the profile page stop or start offering 3D.
    refreshPublicPages();
    const slug = text(formData, "slug");
    if (SLUG_PATTERN.test(slug)) revalidatePath(`/universe/${slug}`);
  }
  revalidatePath(entityPage(id));
  redirect(entityPage(id, changingNote ? "flag-note-changed" : set ? "flag-added" : "flag-cleared"));
}

/** STU-14: records a signed review by someone outside the team, for the current version. */
export async function recordExternalReview(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const { fields, errors } = checkExternalReview((name) => text(formData, name));
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_record_external_review", { p_id: id, p_fields: fields });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  const result = fields.decision === "pass" ? await moveOn(supabase, id) : "review-returned";
  revalidatePath(entityPage(id));
  redirect(entityPage(id, result));
}

/** Refreshes every public page that lists published profiles, so a change shows now, not on a later visit. */
function refreshPublicPages() {
  for (const path of [
    "/",
    "/universe",
    "/universe/connections",
    "/universe/compare",
    "/ready",
    "/ready/demo-or-deployment",
    "/ready/work",
    "/corrections",
    "/observatory",
    "/sitemap.xml",
  ]) {
    revalidatePath(path);
  }
  revalidatePath("/universe/category/[code]", "page");
}

export async function publishEntity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const summary = text(formData, "change_summary");
  if (!summary) return { status: "invalid", fieldErrors: { "publish-summary": "Say what this version contains or changes." } };
  if (summary.length > 2000) return { status: "invalid", fieldErrors: { "publish-summary": "Use at most 2,000 characters." } };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("publish_entity", { p_kind: "entity", p_id: id, p_change_summary: summary });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  const slug = text(formData, "slug");
  refreshPublicPages();
  if (SLUG_PATTERN.test(slug)) {
    revalidatePath(`/universe/${slug}`);
    revalidatePath(`/universe/${slug}/card`);
  }
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "published"));
}

/** Drops an unfinished draft model, so the profile can be published without it. */
export async function dropDraftModel(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const modelId = text(formData, "modelId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(modelId)) {
    return { status: "error", message: "The model could not be found. Reload the page." };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_archive_model", { p_id: modelId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  revalidatePath("/studio/models");
  redirect(entityPage(id, "model-dropped"));
}

const CORRECTION_MAX = 1000;

/** Reopens a published profile as a draft for its next version; optionally logs a correction. */
export async function reopenEntity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const note = text(formData, "note");
  const correction = text(formData, "correction");
  const errors: FieldErrors = {};
  if (!note) errors["reopen-note"] = "Say what this update is for.";
  if (correction && correction.length < 10) errors["reopen-correction"] = "Say publicly what was wrong, in a full sentence.";
  if (correction.length > CORRECTION_MAX) errors["reopen-correction"] = "Use at most 1,000 characters.";
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_reopen_entity", {
    p_id: id,
    p_note: note,
    ...(correction ? { p_correction: correction } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "reopened"));
}

/** Logs a correction against the live version (public when the next version is published). */
export async function logCorrection(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const summary = text(formData, "summary");
  if (summary.length < 10) return { status: "invalid", fieldErrors: { "correction-summary": "Say publicly what was wrong, in a full sentence." } };
  if (summary.length > CORRECTION_MAX) return { status: "invalid", fieldErrors: { "correction-summary": "Use at most 1,000 characters." } };
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_log_correction", { p_id: id, p_summary: summary });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "correction-logged"));
}

/** Withdraws a published profile from the public site (senior editor or admin). */
export async function withdrawEntity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const reason = text(formData, "reason");
  if (reason.length < 10) return { status: "invalid", fieldErrors: { "withdraw-reason": "Give the public reason, in a full sentence." } };
  if (reason.length > 2000) return { status: "invalid", fieldErrors: { "withdraw-reason": "Use at most 2,000 characters." } };
  if (text(formData, "confirm") !== "yes") {
    return { status: "error", message: "Tick the box to confirm that the profile should leave the public site." };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_withdraw_entity", { p_id: id, p_reason: reason });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  const slug = text(formData, "slug");
  refreshPublicPages();
  if (SLUG_PATTERN.test(slug)) {
    revalidatePath(`/universe/${slug}`);
    revalidatePath(`/universe/${slug}/card`);
  }
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "withdrawn"));
}

/** Retires a published claim from the next version, or keeps it after all. */
export async function setClaimRetired(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const claimId = text(formData, "claimId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(claimId)) {
    return { status: "error", message: "The claim could not be found. Reload the page." };
  }
  const retire = text(formData, "retire") === "yes";
  const reason = text(formData, "reason");
  if (retire && reason.length < 5) {
    return { status: "invalid", fieldErrors: { [`retire-reason-${claimId}`]: "Say why the claim leaves the next version." } };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_set_claim_retired", {
    p_claim_id: claimId,
    p_retired: retire,
    ...(retire ? { p_reason: reason } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, retire ? "claim-retired" : "claim-kept"));
}

/** Marks a claim as a disputed allegation with the other side's answer, or removes the mark (EVD-07). */
export async function setClaimDisputed(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const claimId = text(formData, "claimId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(claimId)) {
    return { status: "error", message: "The claim could not be found. Reload the page." };
  }
  const disputed = text(formData, "disputed") === "yes";
  const note = text(formData, "note");
  if (disputed && (note.length < 20 || note.length > 500)) {
    return {
      status: "invalid",
      fieldErrors: { [`dispute-note-${claimId}`]: "Say who disputes it and what they say, in 20 to 500 characters." },
    };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_set_claim_disputed", {
    p_claim_id: claimId,
    p_disputed: disputed,
    ...(disputed ? { p_note: note } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, disputed ? "claim-disputed" : "claim-undisputed"));
}

/** Records that a published claim was re-checked against its source (profile reopened). */
export async function reverifyClaim(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const claimId = text(formData, "claimId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(claimId)) {
    return { status: "error", message: "The claim could not be found. Reload the page." };
  }
  const note = text(formData, "note");
  if (note.length < 5) {
    return { status: "invalid", fieldErrors: { [`reverify-note-${claimId}`]: "Say what you checked, e.g. which source and what it still says." } };
  }
  if (note.length > 2000) {
    return { status: "invalid", fieldErrors: { [`reverify-note-${claimId}`]: "Use at most 2,000 characters." } };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_reverify_claim", { p_claim_id: claimId, p_note: note });
  if (error) return { status: "error", message: reverifyErrorMessage(error) };
  revalidatePath(entityPage(id));
  revalidatePath("/studio");
  redirect(entityPage(id, "claim-reverified"));
}

export async function linkCapability(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const entityId = text(formData, "entityId");
  const claimId = text(formData, "claimId");
  if (!UUID_PATTERN.test(entityId) || !UUID_PATTERN.test(claimId)) {
    return { status: "error", message: "The claim could not be found. Reload the page." };
  }
  const slug = text(formData, "capabilityClass");
  if (slug && !CAPABILITY_SLUG_PATTERN.test(slug)) {
    return { status: "invalid", fieldErrors: { [`capability-class-${claimId}`]: "Choose a class from the list, or none." } };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_link_capability", { p_claim_id: claimId, p_node_slug: slug });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(entityId));
  redirect(entityPage(entityId, "capability-linked"));
}

/** Where the profile appears in the Robotics Universe, and its body plan (reviewed with the profile). */
export async function savePlacement(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The profile could not be found. Reload the page." };
  const categories = formData.getAll("category").filter((v): v is string => typeof v === "string");
  const bodyForm = text(formData, "body_form");
  const errors: FieldErrors = {};
  if (!categories.every(isCategoryCode)) errors["placement-categories"] = "Choose categories from the list.";
  if (bodyForm && !isBodyFormCode(bodyForm)) errors["placement-body-form"] = "Choose a body form from the list, or none.";
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_set_entity_placement", {
    p_id: id,
    p_category_codes: categories,
    p_body_form: bodyForm,
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "placement-saved"));
}

/** Adds or replaces one autonomy assessment of a draft (EVD-05; reviewed with the profile). */
export async function saveAutonomy(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const assessmentId = text(formData, "assessmentId");
  if (!UUID_PATTERN.test(id) || (assessmentId && !UUID_PATTERN.test(assessmentId))) {
    return { status: "error", message: "The assessment could not be found. Reload the page." };
  }
  const key = assessmentId || "new";
  const has = (list: readonly { code: string }[], code: string) => list.some((x) => x.code === code);
  const mode = text(formData, "mode");
  const context = text(formData, "deployment_context");
  const label = text(formData, "context_label");
  const domain = text(formData, "odd_qualifier");
  const supervision = text(formData, "supervision_structure");
  const rationale = text(formData, "rationale");
  const claimIds = formData.getAll("claimIds").filter((v): v is string => typeof v === "string");
  const errors: FieldErrors = {};
  if (!has(USE_CONTEXTS, context)) errors[`autonomy-context-${key}`] = "Choose where it is used.";
  if (label && (label.length < 2 || label.length > 80)) errors[`autonomy-label-${key}`] = "Use 2 to 80 characters.";
  if (!has(AUTONOMY_MODES, mode)) errors[`autonomy-mode-${key}`] = "Choose a mode from the list.";
  else if (context === "defence_policy_level" && mode !== "not_established") {
    errors[`autonomy-mode-${key}`] = "For defence, leave the mode as Not established.";
  }
  if (domain ? domain.length < 2 || domain.length > 200 : mode === "high_autonomy_defined_domain") {
    errors[`autonomy-domain-${key}`] = "Say which limits it works within, in 2 to 200 characters.";
  }
  if (!has(SUPERVISION_STRUCTURES, supervision)) errors[`autonomy-supervision-${key}`] = "Choose from the list.";
  if (rationale.length < 10 || rationale.length > 500) errors[`autonomy-rationale-${key}`] = "Explain it in 10 to 500 characters.";
  if (!claimIds.every((c) => UUID_PATTERN.test(c))) errors[`autonomy-claims-${key}`] = "Choose claims from the list.";
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_save_autonomy", {
    p_entity_id: id,
    p_fields: {
      mode,
      deployment_context: context,
      context_label: label,
      odd_qualifier: domain,
      supervision_structure: supervision,
      teleoperation_disclosed: text(formData, "teleoperation_disclosed") === "yes",
      is_demonstration_only: text(formData, "is_demonstration_only") === "yes",
      rationale,
      claim_ids: claimIds,
    },
    ...(assessmentId ? { p_id: assessmentId } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "autonomy-saved"));
}

export async function deleteAutonomy(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "entityId");
  const assessmentId = text(formData, "assessmentId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(assessmentId)) {
    return { status: "error", message: "The assessment could not be found. Reload the page." };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_delete_autonomy", { p_id: assessmentId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(entityPage(id));
  redirect(entityPage(id, "autonomy-deleted"));
}
