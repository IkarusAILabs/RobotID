/**
 * Studio wording for database codes. The database stays the authority on what is allowed;
 * this only turns its codes into sentences an editor can act on.
 */

/** content.deployment_statuses (migration 20261210000006), in display order. */
export const DEPLOYMENT_STATUSES = [
  { code: "announced", name: "Announced" },
  { code: "concept", name: "Concept" },
  { code: "research", name: "Research" },
  { code: "research_concluded", name: "Research concluded" },
  { code: "prototype", name: "Prototype" },
  { code: "testing", name: "Testing" },
  { code: "pilot", name: "Pilot" },
  { code: "commercially_available", name: "Commercially available" },
  { code: "operational", name: "Operational" },
  { code: "discontinued", name: "Discontinued" },
  { code: "status_unclear", name: "Status unclear" },
] as const;

export const MATURITY_OPTIONS = [
  { code: "existing", name: "Existing" },
  { code: "emerging", name: "Emerging" },
  { code: "speculative", name: "Speculative" },
] as const;

export const ENTITY_KINDS = [
  { code: "robot", name: "Robot" },
  { code: "organisation", name: "Organisation" },
] as const;

export const EVIDENCE_CLASS_OPTIONS = [
  { code: "IV", name: "IV · Independently verified" },
  { code: "MD", name: "MD · Manufacturer documented" },
  { code: "RD", name: "RD · Research demonstrated" },
  { code: "PR", name: "PR · Publicly reported" },
  { code: "UC", name: "UC · Unverified claim" },
] as const;

/** Confidence is stored as a number; the Studio offers the three published bands. */
export const CONFIDENCE_OPTIONS = [
  { code: "high", value: 0.85, name: "High" },
  { code: "medium", value: 0.6, name: "Medium" },
  { code: "low", value: 0.4, name: "Low (shown with the Unverified label)" },
] as const;

export const CAPABILITY_STATUS_OPTIONS = [
  { code: "demonstrated", name: "Demonstrated" },
  { code: "claimed", name: "Claimed" },
  { code: "target", name: "Target" },
] as const;

export const SOURCE_TIERS = [
  { code: "T1", name: "T1 · Regulator, government, certifier, standards body or peer-reviewed paper" },
  { code: "T2", name: "T2 · Maker's technical document (datasheet, spec page, manual)" },
  { code: "T3", name: "T3 · Maker or customer press release, blog, earnings call; preprint" },
  { code: "T4", name: "T4 · Reputable trade or general press" },
  { code: "T5", name: "T5 · Aggregator, reseller, wiki, forum or social repost" },
] as const;

export const FETCH_MODES = [
  { code: "full", name: "I read the full page" },
  { code: "snippet_only", name: "I saw only a search summary" },
] as const;

const FULL_REVIEW = "Needs a policy review, an uplift test and a second approval.";

/**
 * Content-policy flags of a profile (STU-11), and what each one does. Editors set those marked
 * "manual"; the database refuses any other (public.studio_set_policy_flag).
 */
export const POLICY_FLAGS = [
  { code: "sensitive_system_no_3d", name: "Sensitive system: 2D only", effect: `${FULL_REVIEW} No 3D model can be attached, and its page offers no 3D view.`, manual: true },
  { code: "policy_level_only", name: "Policy level only", effect: `${FULL_REVIEW} Keep the text at policy level, with no operational detail.`, manual: true },
  { code: "defence_variant", name: "Has a defence variant", effect: FULL_REVIEW, manual: true },
  { code: "second_approval_required", name: "Second approval required", effect: FULL_REVIEW, manual: true },
  { code: "content_note", name: "Distressing content", effect: "Needs a policy review and an uplift test. Its page opens with the note you write for readers.", manual: true },
  { code: "external_review_required", name: "External review required", effect: "Needs a signed review by someone outside the team.", manual: false },
  { code: "info_hazard_reviewed", name: "Information hazards reviewed", effect: "Recorded when a flagged version was published after its policy review.", manual: false },
] as const;

export const isManualPolicyFlag = (code: string): boolean => POLICY_FLAGS.some((f) => f.manual && f.code === code);

export const WORKFLOW_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  automated_checks: "Automated checks",
  editorial_review: "Editorial review",
  policy_review: "Policy review",
  second_approval: "Second approval",
  external_review: "External review",
  approved: "Approved",
  published: "Published",
  due_for_review: "Due for review",
  withdrawn: "Withdrawn",
  rejected: "Rejected",
  superseded: "Superseded",
};

export const CLAIM_STATUS_LABELS: Record<string, string> = {
  proposed: "Waiting for review",
  in_review: "In review",
  approved: "Approved",
  rejected: "Rejected",
  published: "Published",
  superseded: "Superseded",
};

export const REVIEW_STAGE_LABELS: Record<string, string> = {
  automated_checks: "Automated checks",
  editorial: "Editorial review",
  policy: "Policy review",
  uplift_test: "Uplift test",
  second_approval: "Second approval",
  external: "External review",
  claim: "Claim review",
};

export const REVIEW_DECISION_LABELS: Record<string, string> = {
  accept: "Accepted",
  pass: "Passed",
  changes_requested: "Changes requested",
  reject: "Rejected",
  fail: "Failed",
  unsure: "Unsure",
};

/** Automated-check and publish-block codes from the database, as instructions. */
export const CHECK_FAILURE_MESSAGES: Record<string, string> = {
  entity_archived: "The profile is archived.",
  maturity_label_missing:
    "This profile has no maturity label. If the sources don't show how far the robot has got, keep \"Status unclear\", choose a label under \"Maturity label override\" and give your reason. Otherwise set the deployment status the sources show.",
  non_affiliation_name_missing: "Add the name used in the non-affiliation notice (usually the maker).",
  claims_pending_review: "Every claim must be reviewed by another editor first: some are still waiting.",
  no_approved_claims: "Add at least one claim and have another editor approve it.",
  claim_without_verified_quote: "Every approved claim needs a verified quote from a source.",
  claim_missing_last_verified_at: "An approved claim has no verification date. Ask for it to be reviewed again.",
  low_confidence_claim_unlabelled: "A low-confidence claim must carry the Unverified label.",
  autonomy_without_evidence:
    "An autonomy assessment has no approved claim of at least medium confidence behind it. Choose one, or set the mode to Not established.",
  inference_without_reviewer: "An editorial inference needs a named reviewer.",
  status_not_approved: "The profile must be approved before it is published.",
  editorial_approval_missing: "Another editor must accept the current version in editorial review.",
  policy_review_missing: "A policy reviewer must pass both the policy review and the uplift test.",
  policy_review_required: "This profile is flagged as sensitive: send it to policy review instead.",
  policy_review_not_required: "This profile needs no policy review: approve it directly.",
  second_approval_required: "This profile needs a second approval by another senior editor.",
  second_approval_not_required: "This profile needs no second approval: approve it directly.",
  second_approval_missing: "An independent senior editor must give the second approval.",
  external_review_missing:
    "This profile needs a signed external review of its current version. A senior editor records it on this page.",
  uplift_test_missing: "A policy reviewer must record the uplift test.",
  publisher_must_be_senior_editor: "Only a senior editor can publish a profile that needed a second approval.",
  second_approver_not_senior_editor: "The second approver must be a senior editor.",
  second_approver_is_author: "The author cannot give the second approval.",
  second_approver_is_first_approver: "The editorial reviewer cannot also give the second approval.",
  second_approver_is_policy_reviewer: "The policy reviewer cannot also give the second approval.",
  sensitive_system_has_3d_asset: "This robot is shown in 2D only by policy, but a 3D model is attached to it. Open 3D models in the Studio and take the model off.",
  asset_licence_incomplete:
    "The licence record of its 3D model has not been reviewed. Reload this page: it shows who must review it, or how to publish without the model.",
  asset_checks_not_passed:
    "Its 3D model has not passed its checks. Reload this page: it shows who must do them, or how to publish without the model.",
};

export function checkFailureMessage(code: string): string {
  return CHECK_FAILURE_MESSAGES[code] ?? `Check failed: ${code.replace(/_/g, " ")}.`;
}

function errorText(error: unknown): string {
  return error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
    ? (error as { message: string }).message
    : "";
}

/** Codes listed after "publish_blocked:" / "transition_blocked:" in a database error. */
export function blockedCodes(error: unknown): string[] {
  const m = /^(?:publish_blocked|transition_blocked):\s*(.+)$/.exec(errorText(error));
  return m?.[1] ? m[1].split(",").map((c) => c.trim()).filter(Boolean) : [];
}

/** Error sentences for re-verifying a claim, where the general ones would mislead. */
export function reverifyErrorMessage(error: unknown): string {
  const text = errorText(error);
  if (/^self_review/.test(text)) return "You wrote this claim, so another editor must re-verify it.";
  if (/^note_required/.test(text)) return "Say what you checked, e.g. which source and what it still says.";
  if (/^claim_not_published/.test(text)) return "Only published claims kept in the next version can be re-verified.";
  return studioErrorMessage(error);
}

/** One sentence for any Studio database error. */
export function studioErrorMessage(error: unknown): string {
  const text = errorText(error);
  const codes = blockedCodes(error);
  if (codes.length > 0) return codes.map(checkFailureMessage).join(" ");
  const rules: [RegExp, string][] = [
    [/^invalid_quiz_import/, "The lesson checks could not be published: a question on the site is not valid. Tell the developers."],
    [/^invalid_profile_import/, "The profile file is missing parts: it needs a profile, 1 to 10 sources and 1 to 60 claims."],
    [/^invalid_case_import/, "The case file was not accepted: a title, text, decision type or scoring key is not valid."],
    [/^invalid_import/, "The import file does not match the expected format. Use the file from the private content repository."],
    [/^not_authorised: only a senior editor can change capability classes/, "Only a senior editor can change capability classes."],
    [/^not_authorised: only a senior editor can record an external review/, "Only a senior editor can record an external review."],
    [/^not_authorised: only a senior editor can drop an external review/, "Only a senior editor can drop the external review."],
    [/^not_authorised: only a senior editor can clear a policy flag/, "Only a senior editor can clear a content-policy flag."],
    [/^not_authorised: only a senior editor can remove the disputed mark/, "Only a senior editor can remove the disputed mark."],
    [/^self_review: the author cannot remove the disputed mark/, "You wrote this claim, so another senior editor must decide this."],
    [/^self_review: the author cannot (clear|drop)/, "You wrote this profile, so another senior editor must decide this."],
    [/^not_authorised: only the editorial lead/, "Only the editorial lead can decide on a concept. An admin gives that capability under Staff roles."],
    [/^self_review: a proposer/, "You proposed or changed this, so another editorial lead must decide."],
    [/^self_review: the second approver/, "You already reviewed this version, so another senior editor must give the second approval."],
    [/^self_review: someone who wrote/, "You wrote or submitted a part of this concept, so someone else must review it."],
    [/^not_authorised: policy reviews need/, "This needs the policy review capability. Ask an admin to grant it."],
    [/^not_authorised: second approval needs/, "Only a senior editor can give the second approval."],
    [/^image_record_incomplete/, "Part of the image's record is missing or wrong. Check who made it, how, when and under which terms."],
    [/^image_exists/, "This concept already has this image. Remove that one first if its record is wrong."],
    [/^image_not_found/, "The image could not be found. Reload the page."],
    [/^image_reviewed/, "Someone already recorded a review of this image. Reload the page."],
    [/^image_checks_required/, "Answer every check."],
    [/^image_notes_required/, "Say what is wrong, in 10 to 2,000 characters."],
    [/^not_authorised: only a senior editor can (publish|withdraw) a concept/, "Only a senior editor can publish or withdraw a concept."],
    [/^concept_not_approved/, "It is not approved. Reload the page to see where it is."],
    [/^concept_not_published/, "It is not on the site. Reload the page."],
    [/^concept_summary_required/, "Say what changed since the last version, in 5 to 500 characters."],
    [/^concept_publish_blocked/, "A review of this version is missing. Take the concept back to draft and send it through its reviews again."],
    [/^concept_evidence_open/, "The evidence behind it changed. Check each change on the review page first."],
    [/^concept_evidence_settled/, "This change has already been checked. Reload the page."],
    [/^concept_own_evidence/, "You wrote a part of this concept, so someone else must check the change."],
    [/^concept_incomplete/, "Some parts are still missing. Finish them, then submit it."],
    [/^concept_moved_on/, "The concept has moved on since you opened it. Reload the page."],
    [/^concept_read_required/, "Confirm that you read every part."],
    [/^concept_review_notes_required/, "Say why, in 10 to 2,000 characters."],
    [/^uplift_answers_required/, "Answer every question of the uplift test."],
    [/^concept_name_mismatch/, "The file is for another concept. Choose the file with this concept’s code name."],
    [/^concept_not_empty/, "This concept already has work in it. An import never overwrites it."],
    [/^concept_import_empty/, "The file has no elements."],
    [/^import_unknown_key/, "It names a source or element that the file does not have."],
    [/^concept_not_draft/, "A concept can be changed only while it is a draft. Reload the page."],
    [/^invalid_perspective/, "One of the texts does not belong to this perspective. Reload the page and try again."],
    [/^perspective_too_long/, "One of the texts is too long. Shorten it and try again."],
    [/^safeguard_not_found/, "The safeguard could not be found. Reload the page."],
    [/^safeguard_reference_required/, "Name the real law, standard or guidance."],
    [/^invalid_safeguard/, "Check what the safeguard does, its kind and who acts, then try again."],
    [/^element_not_found/, "The element could not be found. Reload the page."],
    [/^element_cited/, "A science panel cites this element. Change that panel first."],
    [/^panel_not_found/, "The panel could not be found. Reload the page."],
    [/^panel_citation_required/, "Tick the elements this panel rests on."],
    [/^invalid_citation/, "A panel can cite only elements of its own concept. Reload the page."],
    [/^invalid_panel/, "Check the topic, the explanation (at most 200 words) and what would have to be true."],
    [/^element_in_use/, "A hypothetical element is projected from this one. Change that element first."],
    [/^invalid_basis/, "A hypothetical element is projected only from research-demonstrated or emerging elements."],
    [/^invalid_tier/, "Choose how real the element is."],
    [/^invalid_target/, "Only an emerging development can be a maker’s target."],
    [/^invalid_element/, "Check the element’s text and what it is, then try again."],
    [/^fictional_no_source/, "A fictional element has no source. Clear the source and the quote, or choose another tier."],
    [/^source_and_quote/, "Give both the source and its quote, or neither."],
    [/^concept_exists/, "A concept with that code name already exists."],
    [/^concept_not_found/, "The proposal could not be found. Reload the page."],
    [/^concept_decided/, "This proposal has already been decided. Reload the page."],
    [/^concept_changed/, "It changed since you opened it. Reload the page and read it again."],
    [/^concept_reason_required/, "Say why, in 10 to 1,000 characters."],
    [/^invalid_concept_/, "Check the code name, the premise and the reason, then try again."],
    [/^flag_reason_required/, "Say why, in 10 to 1,000 characters."],
    [/^reader_note_required/, "Say what the page mentions, in 20 to 500 characters."],
    [/^note_needs_draft/, "Return the profile to draft first. The note is part of the version, so it needs its reviews again."],
    [/^flag_needs_draft/, "A flag can be cleared only while the profile is a draft."],
    [/^flag_not_set/, "That flag is no longer set. Reload the page."],
    [/^invalid_policy_flag/, "Choose a flag from the list."],
    [/^dispute_note_required/, "Say who disputes it and what they say, in 20 to 500 characters."],
    [/^dispute_needs_draft/, "Return the profile to draft first. The mark is part of the version, so it needs its reviews again."],
    [/^claim_not_disputed/, "This claim is not marked as disputed. Reload the page."],
    [/^claim_retired/, "This claim is not in the next version, so it cannot be marked. Reload the page."],
    [/^external_reason_required/, "Say why, in 10 to 1,000 characters."],
    [/^external_review_not_required/, "This profile does not need an external review. Reload the page."],
    [/^invalid_external_review/, "Give the reviewer, their role, what they reviewed, a date that is not in the future, where the signed review is kept and its result."],
    [/^not_authorised: this needs the asset review capability/, "This needs the asset review capability. Ask an admin to grant it."],
    [/^four_eyes/, "You wrote or uploaded this, so another asset reviewer must review it."],
    [/^licence_locked/, "A complete licence record cannot be changed. Record a new one if something was wrong."],
    [/^licence_incomplete/, "Fill in the licence, its file, the pinned source, the attribution and the statement of changes first."],
    [/^licence_hash_mismatch/, "The licence text does not match the recorded hash. Choose the licence file from the pinned version again."],
    [/^logos_not_cleared/, "Confirm that logos and decals are removed or absent before marking the licence complete."],
    [/^licence_not_complete/, "The licence record must be reviewed and complete before the model is published."],
    [/^licence_not_found/, "The licence record could not be found. Reload the page."],
    [/^spdx_not_allowed/, "Choose a licence from the list."],
    [/^invalid_sha256/, "Give the 64-character SHA-256 of the licence file."],
    [/^case_not_found/, "This case is not published. Reload the page."],
    [/^model_not_found/, "The model could not be found. Reload the page."],
    [/^model_locked/, "Only a draft model can change. Take it off the profile and upload it again to change it."],
    [/^over_budget/, "The model is over the device budget, so the budget check cannot pass. Reduce it and upload it again."],
    [/^checks_not_passed/, "The device budget and content checks must both pass first."],
    [/^fallback_missing/, "Add the 2D image first."],
    [/^profile_not_published/, "Publish the profile before its model."],
    [/^invalid_fidelity_label/, "Choose where the model comes from."],
    [/^invalid_storage_path/, "The file could not be stored. Upload it again."],
    [/^sensitive_system_no_3d: archive/, "Take its 3D model off first, under 3D models. Then add this flag."],
    [/^sensitive_system_no_3d/, "This robot is shown in 2D only by policy, so it cannot have a 3D model."],
    [/^not_authorised/, "You do not have the Studio role this needs. Verify with your authenticator app, then retry."],
    [/^mfa_required/, "Verify with your authenticator app again, then retry."],
    [/^self_review/, "You wrote or submitted this, so another editor must review it."],
    [/^note_required/, "Give a short reason for this decision."],
    [/^quote_not_found/, "That quote is not word-for-word in the source text. Copy it exactly from the source."],
    [/^quote_required/, "Paste the sentence from the source that supports the claim."],
    [/^quote_too_long/, "Quote at most 2,000 characters: the shortest passage that supports the claim."],
    [/^claim_quote_not_verified/, "Add a verified quote from a source before approving the claim."],
    [/^claim_locked/, "Published claims cannot be changed."],
    [/^profile_locked/, "This profile is published. Use “Update this profile” to reopen it as a draft first."],
    [/^profile_withdrawn/, "This profile was withdrawn and cannot be changed."],
    [/^not_published/, "Only a published profile can be corrected or withdrawn."],
    [/^correction_summary_required/, "Say publicly what was wrong, in a full sentence."],
    [/^withdrawal_reason_required/, "Give the public reason for withdrawing the profile, in a full sentence."],
    [/^retire_reason_required/, "Say why the claim leaves the next version."],
    [/^claim_not_published/, "Only published claims are retired. Delete a draft claim instead."],
    [/^claim_not_reviewable/, "This claim has already been reviewed."],
    [/^claim_not_deletable/, "Published claims cannot be deleted."],
    [/^illegal_transition/, "That step is not available for the profile's current status. Reload the page."],
    [/^wrong_stage/, "The profile has moved on since you opened it. Reload the page."],
    [/^autonomy_claim_invalid/, "Choose claims of this profile that are not retired."],
    [/^autonomy_not_found/, "That assessment could not be found. Reload the page."],
    [/uq_autonomy_assessments__context/, "This profile already has an assessment with that mode for that use."],
    [/ck_autonomy_assessments__domain_stated/, "Say which limits it works within: high autonomy needs them."],
    [/ck_autonomy_assessments__defence_policy_level/, "For defence, leave the mode as Not established."],
    [/^invalid_source_kind/, "Choose the kind of source from the list."],
    [/^source_not_found/, "That source could not be found. Reload the page."],
    [/^invalid_url/, "Give the source's full address, starting with https://."],
    [/^text_too_short/, "Paste the passage you read from the source (at least 20 characters)."],
    [/^text_too_long/, "Paste at most 200,000 characters of source text."],
    [/^value_required/, "Give the claim's value as the source states it."],
    [/^report_not_found/, "That report could not be found. Reload the page."],
    [/^invalid_report_status/, "Choose what to do with the report."],
    [/^not_a_capability_claim/, "Only capability claims of robots can have a capability class."],
    [/^unknown_capability_class/, "That capability class does not exist. Choose one from the list."],
    [/^invalid_task_group/, "Choose a kind of work from the list, or none."],
    [/^invalid_category/, "Choose categories from the list."],
    [/^invalid_body_form/, "Choose a body form from the list, or none."],
    [/^change_summary_required/, "Say what changed in this version."],
    [/uq_entities__slug|duplicate key.*slug/, "Another profile already uses that web address (slug)."],
    [/uq_entities__resolution_key/, "Another robot already has the same maker, model and variant."],
    [/ck_entities__maturity_override_has_rationale/, "Give a reason for the maturity label: one is needed when it differs from the deployment status, or when the status is unclear."],
    [/entities_slug_check|slug/, "The web address may use only lower-case letters, numbers and single hyphens."],
    [/ck_claims__capability_has_status/, "Capability claims need a status: demonstrated, claimed or target."],
    [/claims_property_check|property/, "Property names use lower-case letters, numbers and underscores."],
  ];
  for (const [pattern, message] of rules) if (pattern.test(text)) return message;
  return "The change was not saved. Please try again.";
}
